import { test } from 'node:test';
import assert from 'node:assert/strict';
import vercelApp, { createApp } from '../app.js';

const ENV = {
  HEVY_CLIENT_ID: 'client-id',
  HEVY_CLIENT_SECRET: 'client-secret',
  SESSION_SECRET: 'x'.repeat(32),
  APP_URL: 'http://localhost:3000',
};
const ORIGIN = { Origin: ENV.APP_URL };
const HOUR = 3600_000;

const tokens = (n = 1) => Response.json({ access_token: `access-${n}`, refresh_token: `refresh-${n}`, token_type: 'bearer', expires_in: 3600, email: 'a@b.c' });
const status = code => new Response(null, { status: code });

// A fake Hevy: `reply` is swapped per test, `calls` records what reached it.
function setup(env = ENV) {
  const hevy = { calls: [], reply: () => tokens(), time: 1_000_000 };
  const app = createApp({
    env,
    now: () => hevy.time,
    fetch: async (address, init) => {
      hevy.calls.push({ address, ...init });
      return hevy.reply(address, init);
    },
  });
  return { app, hevy };
}

// "name=value" of the first non-empty cookie whose name ends with `name`.
const jar = (res, name) => res.headers.getSetCookie().map(line => line.split(';')[0])
  .find(pair => pair.split('=')[0].endsWith(name) && !pair.endsWith('='));
const setCookieLine = (res, name) => res.headers.getSetCookie().find(line => line.split('=')[0].endsWith(name));

async function start(app) {
  const res = await app.request('/login');
  const to = new URL(res.headers.get('location'));
  return { res, to, state: to.searchParams.get('state'), cookie: jar(res, 'state') };
}
async function login(app) {
  const { state, cookie } = await start(app);
  const res = await app.request(`/oauth/callback?code=the-code&state=${state}`, { headers: { Cookie: cookie } });
  return { res, cookie: jar(res, 'session') };
}
const session = (app, cookie) => app.request('/api/session', { method: 'POST', headers: { ...ORIGIN, Cookie: cookie ?? '' } });
const get = (app, path, cookie) => app.request(path, { headers: { Cookie: cookie ?? '' } });

async function answer(res, code, body) {
  assert.equal(res.status, code);
  assert.deepEqual(await res.json(), body);
  assert.equal(res.headers.get('cache-control'), 'no-store');
}

test('happy login: authorize, exact token request, no secret in redirects', async () => {
  const { app, hevy } = setup();
  const { res, to, state, cookie } = await start(app);
  assert.equal(res.status, 302);
  assert.equal(to.origin + to.pathname, 'https://hevy.com/oauth/authorize');
  assert.deepEqual([...to.searchParams.keys()], ['client_id', 'redirect_uri', 'state']);
  assert.equal(to.searchParams.get('redirect_uri'), 'http://localhost:3000/oauth/callback');
  assert.match(setCookieLine(res, 'state'), /Max-Age=600/);
  assert.match(setCookieLine(res, 'state'), /HttpOnly/);
  assert.match(setCookieLine(res, 'state'), /SameSite=Lax/);

  const back = await app.request(`/oauth/callback?code=the-code&state=${state}`, { headers: { Cookie: cookie } });
  assert.equal(back.status, 302);
  assert.equal(back.headers.get('location'), '/?connected');
  assert.equal(back.headers.get('cache-control'), 'no-store');
  assert.match(setCookieLine(back, 'state'), /Max-Age=0/);

  const [call] = hevy.calls;
  assert.equal(call.address, 'https://hevy.com/api/token');
  assert.equal(call.method, 'POST');
  assert.ok(call.signal instanceof AbortSignal);
  assert.deepEqual(Object.fromEntries(call.body), {
    grant_type: 'authorization_code', code: 'the-code', client_id: 'client-id', client_secret: 'client-secret',
  });
  for (const r of [res, back]) assert.doesNotMatch(r.headers.get('location'), /client-secret|access-1|refresh-1/);
});

test('denied, wrong state, missing state, missing code, failed exchange', async () => {
  const { app, hevy } = setup();
  const { state, cookie } = await start(app);
  const go = async (query, headers = { Cookie: cookie }) => {
    const res = await app.request(`/oauth/callback?${query}`, { headers });
    assert.equal(res.status, 302);
    assert.match(setCookieLine(res, 'state'), /Max-Age=0/);
    assert.equal(jar(res, 'session'), undefined);
    return res.headers.get('location');
  };
  assert.equal(await go(`error=access_denied&state=${state}`), '/?error=denied');
  assert.equal(await go('error=access_denied&state=other'), '/?error=login');
  assert.equal(await go(`code=c&state=${'a'.repeat(state.length)}`), '/?error=login');
  assert.equal(await go('code=c'), '/?error=login');
  assert.equal(await go(`code=c&state=${state}`, {}), '/?error=login');
  assert.equal(await go(`state=${state}`), '/?error=login');
  assert.equal(hevy.calls.length, 0);
  for (const reply of [() => status(400), () => status(500), () => Response.json({}), () => { throw new TypeError(); }]) {
    hevy.reply = reply;
    assert.equal(await go(`code=c&state=${state}`), '/?error=login');
  }
});

test('a session too big for a cookie is a failed login', async () => {
  const { app, hevy } = setup();
  hevy.reply = () => Response.json({ access_token: 'a'.repeat(4000), refresh_token: 'r', expires_in: 3600 });
  const { res, cookie } = await login(app);
  assert.equal(res.headers.get('location'), '/?error=login');
  assert.equal(cookie, undefined);
});

test('cookie is encrypted and has the right flags over http and https', async () => {
  for (const [APP_URL, name] of [['http://localhost:3000', 'session'], ['https://bulk.example', '__Host-session']]) {
    const { app } = setup({ ...ENV, APP_URL });
    const { res, cookie } = await login(app);
    const line = setCookieLine(res, 'session');
    assert.equal(cookie.split('=')[0], name);
    const value = cookie.slice(name.length + 1);
    assert.doesNotMatch(value + Buffer.from(value, 'base64url').toString('latin1'), /access-1|refresh-1|a@b\.c/);
    for (const flag of [/HttpOnly/, /SameSite=Lax/, /Path=\//, /Max-Age=2592000/]) assert.match(line, flag);
    assert.equal(/Secure/.test(line), APP_URL.startsWith('https'));
  }
});

test('tampered, garbage and old-key cookies are no session', async () => {
  const { app } = setup();
  const { cookie } = await login(app);
  const at = 'session='.length + 20;
  const tampered = cookie.slice(0, at) + (cookie[at] === 'A' ? 'B' : 'A') + cookie.slice(at + 1);
  const other = await login(setup({ ...ENV, SESSION_SECRET: 'y'.repeat(32) }).app);
  for (const bad of [tampered, 'session=garbage', other.cookie, '']) {
    await answer(await session(app, bad), 401, { error: 'session' });
    await answer(await get(app, '/api/workouts?page=1', bad), 401, { error: 'session' });
  }
});

test('no refresh while 10 minutes are left, then one refresh and the new cookie works', async () => {
  const { app, hevy } = setup();
  const { cookie } = await login(app);
  hevy.time += 50 * 60_000;
  const fresh = await session(app, cookie);
  await answer(fresh, 200, { ok: true });
  assert.equal(jar(fresh, 'session'), undefined);
  assert.equal(hevy.calls.length, 1);

  hevy.time += 1;
  hevy.reply = () => tokens(2);
  const old = await session(app, cookie);
  await answer(old, 200, { ok: true });
  assert.deepEqual(Object.fromEntries(hevy.calls[1].body), {
    grant_type: 'refresh_token', refresh_token: 'refresh-1', client_id: 'client-id', client_secret: 'client-secret',
  });

  hevy.reply = () => Response.json({ page: 1, page_count: 1, workouts: [] });
  await answer(await get(app, '/api/workouts?page=1', jar(old, 'session')), 200, { page: 1, page_count: 1, workouts: [] });
  assert.equal(hevy.calls[2].headers.Authorization, 'Bearer access-2');
});

test('simultaneous and slightly later refreshes call Hevy once, for about 30 s', async () => {
  const { app, hevy } = setup();
  const { cookie } = await login(app);
  hevy.time += HOUR;
  hevy.reply = async () => tokens(2);
  const both = await Promise.all([session(app, cookie), session(app, cookie)]);
  hevy.time += 29_000;
  for (const res of [...both, await session(app, cookie)]) {
    assert.equal(res.status, 200);
    assert.ok(jar(res, 'session'));
  }
  assert.equal(hevy.calls.length, 2);
  hevy.time += 2_000;
  hevy.reply = () => status(400);
  await answer(await session(app, cookie), 401, { error: 'session' });
  assert.equal(hevy.calls.length, 3);
});

test('refresh failures', async () => {
  const cases = [
    [() => status(400), 401, 'session', true],
    [() => status(401), 401, 'session', true],
    [() => status(429), 429, 'limit', false],
    [() => status(503), 502, 'hevy', false],
    [() => new Response('<html>'), 502, 'hevy', false],
    [() => { throw new DOMException('', 'TimeoutError'); }, 502, 'hevy', false],
    [() => { throw new TypeError('fetch failed'); }, 502, 'hevy', false],
  ];
  for (const [reply, code, error, deleted] of cases) {
    const { app, hevy } = setup();
    const { cookie } = await login(app);
    hevy.time += HOUR;
    hevy.reply = reply;
    const res = await session(app, cookie);
    await answer(res, code, { error });
    assert.equal(/Max-Age=0/.test(setCookieLine(res, 'session') ?? ''), deleted);
    assert.equal(hevy.calls.length, 2, 'never retries by itself');
    // A passing failure is not remembered.
    if (!deleted) {
      hevy.reply = () => tokens(2);
      await answer(await session(app, cookie), 200, { ok: true });
    }
  }
});

test('reads: page validation', async () => {
  const { app, hevy } = setup();
  const { cookie } = await login(app);
  for (const path of ['/api/workouts', '/api/exercise_templates']) {
    for (const page of ['', '0', '-1', '1.5', '01', '1e3', '10001', 'a']) {
      await answer(await get(app, `${path}?page=${page}`, cookie), 400, { error: 'page' });
    }
  }
  assert.equal(hevy.calls.length, 1);
  hevy.reply = () => Response.json({ page: 10000, page_count: 10000, workouts: [] });
  assert.equal((await get(app, '/api/workouts?page=10000', cookie)).status, 200);
});

test('reads: only the listed fields leave the server', async () => {
  const { app, hevy } = setup();
  const { cookie } = await login(app);
  const set = { type: 'normal', weight_kg: 100, reps: 5, rpe: null, custom_metric: 'leak' };
  hevy.reply = () => Response.json({
    page: 1, page_count: 2, extra: 'leak',
    workouts: [{
      id: 'leak', title: 'My secret title', description: 'private description', start_time: 's', end_time: 'e', media: ['leak'],
      exercises: [
        { title: 'Bench', exercise_template_id: 'T1', superset_id: 0, notes: 'private notes', sets: [set] },
        { title: 'Row', exercise_template_id: 'T2', supersets_id: 1, sets: [{}] },
        { title: 'Curl', sets: [] },
      ],
    }],
  });
  const res = await get(app, '/api/workouts?page=1', cookie);
  const text = await res.clone().text();
  assert.doesNotMatch(text, /secret title|private|leak/);
  await answer(res, 200, {
    page: 1, page_count: 2,
    workouts: [{
      start_time: 's', end_time: 'e',
      exercises: [
        { title: 'Bench', exercise_template_id: 'T1', superset_id: 0, sets: [{ type: 'normal', weight_kg: 100, reps: 5, rpe: null }] },
        { title: 'Row', exercise_template_id: 'T2', superset_id: 1, sets: [{ type: null, weight_kg: null, reps: null, rpe: null }] },
        { title: 'Curl', exercise_template_id: null, superset_id: null, sets: [] },
      ],
    }],
  });
  assert.equal(hevy.calls[1].address, 'https://api.hevyapp.com/v1/workouts?page=1&pageSize=10');
  assert.equal(hevy.calls[1].headers.Authorization, 'Bearer access-1');

  const template = { id: 'T1', title: 'Bench', type: 'weight_reps', primary_muscle_group: 'chest', equipment: 'barbell' };
  hevy.reply = () => Response.json({ page: 1, page_count: 1, exercise_templates: [{ ...template, is_custom: true }] });
  await answer(await get(app, '/api/exercise_templates?page=1', cookie), 200, { page: 1, page_count: 1, exercise_templates: [template] });
  assert.equal(hevy.calls[2].address, 'https://api.hevyapp.com/v1/exercise_templates?page=1&pageSize=100');
});

test('reads: errors, and no refresh', async () => {
  const { app, hevy } = setup();
  const { cookie } = await login(app);
  const cases = [
    [() => status(401), 401, 'session'],
    [() => status(403), 401, 'session'],
    [() => status(429), 429, 'limit'],
    [() => status(500), 502, 'hevy'],
    [() => status(404), 502, 'hevy'],
    [() => new Response('nope'), 502, 'hevy'],
    [() => Response.json(null), 502, 'hevy'],
    [() => Response.json({ page: 1, page_count: 1 }), 502, 'hevy'],
    [() => Response.json({ page: 1, page_count: 1, workouts: [{}] }), 502, 'hevy'],
    [() => Response.json({ page: 1, page_count: 1, workouts: [{ exercises: [null] }] }), 502, 'hevy'],
    [() => { throw new DOMException('', 'TimeoutError'); }, 502, 'hevy'],
  ];
  for (const [reply, code, error] of cases) {
    hevy.reply = reply;
    await answer(await get(app, '/api/workouts?page=1', cookie), code, { error });
  }
  hevy.time += HOUR;
  const before = hevy.calls.length;
  await answer(await get(app, '/api/workouts?page=1', cookie), 401, { error: 'session' });
  assert.equal(hevy.calls.length, before);
});

test('logout deletes the cookie', async () => {
  for (const APP_URL of ['http://localhost:3000', 'https://bulk.example']) {
    const { app } = setup({ ...ENV, APP_URL });
    const res = await app.request('/api/logout', { method: 'POST', headers: { Origin: APP_URL } });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.match(setCookieLine(res, 'session'), /Max-Age=0/);
  }
});

test('cross-site POSTs are refused', async () => {
  const { app, hevy } = setup();
  const { cookie } = await login(app);
  hevy.time += HOUR;
  for (const path of ['/api/session', '/api/logout']) {
    for (const headers of [{ Origin: 'https://evil.example' }, { Origin: 'null' }, {}, { Origin: 'https://evil.example', 'Content-Type': 'application/json' }]) {
      const res = await app.request(path, { method: 'POST', headers: { ...headers, Cookie: cookie } });
      await answer(res, 403, { error: 'origin' });
      assert.deepEqual(res.headers.getSetCookie(), []);
    }
  }
  assert.equal(hevy.calls.length, 1);
  // In development the request's own origin also counts; in production only APP_URL's.
  const own = { method: 'POST', headers: { Origin: 'http://localhost' } };
  assert.equal((await app.request('/api/logout', own)).status, 204);
  assert.equal((await setup({ ...ENV, NODE_ENV: 'production' }).app.request('/api/logout', own)).status, 403);
});

test('unset variables: the site still works, login says setup, only names are logged', async t => {
  const warn = t.mock.method(console, 'warn', () => {});
  for (const env of [{}, { ...ENV, SESSION_SECRET: 'short-secret' }, { ...ENV, APP_URL: 'nonsense' }]) {
    const { app, hevy } = setup(env);
    const res = await app.request('/login');
    assert.equal(res.headers.get('location'), '/?error=setup');
    assert.deepEqual(res.headers.getSetCookie(), []);
    await answer(await session(setup(env).app, 'session=x'), env.APP_URL === ENV.APP_URL ? 401 : 403, { error: env.APP_URL === ENV.APP_URL ? 'session' : 'origin' });
    assert.equal((await app.request('/')).status, 200);
    assert.equal(hevy.calls.length, 0);
  }
  const log = warn.mock.calls.map(call => call.arguments.join(' ')).join('\n');
  assert.match(log, /HEVY_CLIENT_ID, HEVY_CLIENT_SECRET, SESSION_SECRET/);
  assert.doesNotMatch(log, /short-secret|client-secret|nonsense/);
});

test('an unexpected error answers 500 and logs only its name and route', async t => {
  const error = t.mock.method(console, 'error', () => {});
  const app = createApp({ env: ENV });
  app.get('/boom', () => { throw new RangeError('token-in-message'); });
  // The static handler is registered first, but passes on a path with no file.
  const res = await app.request('/boom');
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'server' });
  assert.deepEqual(error.mock.calls[0].arguments, ['RangeError', '/boom']);
});

test('browsers check every file again, and get it only if it changed', async () => {
  const { app } = setup();
  for (const path of ['/', '/app/screens.js', '/css/scenes.css', '/preview/stage.js']) {
    const first = await app.request(path);
    assert.equal(first.status, 200, path);
    assert.equal(first.headers.get('Cache-Control'), 'no-cache', path);
    const again = await app.request(path, { headers: { 'If-None-Match': first.headers.get('ETag') } });
    assert.equal(again.status, 304, path);
    assert.equal(again.headers.get('Cache-Control'), 'no-cache', path);
  }
});

test('static index at /, preview only outside production', async () => {
  const dev = setup({}).app;
  const production = setup({ NODE_ENV: 'production' }).app;
  const vercel = setup({ VERCEL: '1' }).app;
  for (const app of [dev, production, vercel]) {
    const res = await app.request('/');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
  }
  for (const path of ['/preview', '/preview/stage']) {
    assert.equal((await dev.request(path)).status, 200);
    assert.equal((await production.request(path)).status, 404);
    assert.equal((await vercel.request(path)).status, 404);
  }
});

test('the app that Vercel imports serves the privacy page in both languages', async () => {
  const res = await vercelApp.request('/privacy');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  const page = await res.text();
  assert.match(page, /<article lang="en">/);
  assert.match(page, /<article lang="es" id="es">/);
  assert.equal(page.match(/href="mailto:ospiann\.dev@gmail\.com"/g).length, 2);
});
