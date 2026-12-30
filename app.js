import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { etag } from 'hono/etag';
import { routePath } from 'hono/route';
import { open, seal } from './session.js';

const AUTHORIZE = 'https://hevy.com/oauth/authorize';
const TOKEN = 'https://hevy.com/api/token';
const API = 'https://api.hevyapp.com';

// What the browser gets for an error: { error } with this status.
const STATUS = { session: 401, page: 400, limit: 429, hevy: 502, origin: 403, server: 500 };
const fail = (c, error) => c.json({ error }, STATUS[error]);

const only = (source, keys) => Object.fromEntries(keys.map(key => [key, source[key] ?? null]));
const list = value => {
  if (!Array.isArray(value) || value.some(item => !item || typeof item !== 'object')) throw new TypeError('shape');
  return value;
};

// Everything not named here (titles, descriptions, notes, photos of workouts) stays on the server.
const READS = {
  workouts: {
    pageSize: 10,
    pick: workout => ({
      ...only(workout, ['start_time', 'end_time']),
      exercises: list(workout.exercises).map(exercise => ({
        ...only(exercise, ['title', 'exercise_template_id']),
        superset_id: exercise.superset_id ?? exercise.supersets_id ?? null,
        sets: list(exercise.sets).map(set => only(set, ['type', 'weight_kg', 'reps', 'rpe'])),
      })),
    }),
  },
  exercise_templates: {
    pageSize: 100,
    pick: template => only(template, ['id', 'title', 'type', 'primary_muscle_group', 'equipment']),
  },
};

export function createApp({ env = process.env, fetch = globalThis.fetch, now = Date.now } = {}) {
  const app = new Hono();
  const production = env.NODE_ENV === 'production' || Boolean(env.VERCEL);
  const url = URL.canParse(env.APP_URL) ? new URL(env.APP_URL) : null;
  const secret = env.SESSION_SECRET?.length >= 32 ? env.SESSION_SECRET : null;
  const missing = [
    !env.HEVY_CLIENT_ID && 'HEVY_CLIENT_ID',
    !env.HEVY_CLIENT_SECRET && 'HEVY_CLIENT_SECRET',
    !secret && 'SESSION_SECRET (32+ characters)',
    !url && 'APP_URL',
  ].filter(Boolean);
  const redirectUri = url && `${env.APP_URL.replace(/\/+$/, '')}/oauth/callback`;

  const secure = url?.protocol === 'https:';
  const prefix = secure ? '__Host-' : '';
  const SESSION = `${prefix}session`;
  const STATE = `${prefix}state`;
  const cookie = { httpOnly: true, sameSite: 'Lax', path: '/', secure };

  const hevy = (address, init) => fetch(address, { ...init, signal: AbortSignal.timeout(15_000) });

  // Answers { session } or { error }: 'session' when Hevy refuses the grant, 'limit' or 'hevy' when it may work later.
  async function token(grant) {
    try {
      const res = await hevy(TOKEN, {
        method: 'POST',
        body: new URLSearchParams({ ...grant, client_id: env.HEVY_CLIENT_ID, client_secret: env.HEVY_CLIENT_SECRET }),
      });
      if (res.status === 429) return { error: 'limit' };
      if (res.status >= 400 && res.status < 500) return { error: 'session' };
      if (!res.ok) return { error: 'hevy' };
      const { access_token: access, refresh_token: refresh, expires_in: seconds } = await res.json();
      if (typeof access !== 'string' || typeof refresh !== 'string' || !(seconds > 0)) return { error: 'hevy' };
      return { session: { access, refresh, expires: now() + seconds * 1000 } };
    } catch {
      return { error: 'hevy' };
    }
  }

  // One refresh per token inside this process. Vercel can run several: there, the lock in public/app/hevy.js keeps the tabs of a browser apart.
  const refreshes = new Map();
  function refreshOnce(refresh) {
    for (const [key, entry] of refreshes) if (entry.until <= now()) refreshes.delete(key);
    let entry = refreshes.get(refresh);
    if (!entry) {
      entry = { until: Infinity };
      refreshes.set(refresh, entry);
      entry.result = token({ grant_type: 'refresh_token', refresh_token: refresh }).then(result => {
        // A passing failure is not kept, so the next call can try again.
        if (result.error && result.error !== 'session') refreshes.delete(refresh);
        else entry.until = now() + 30_000;
        return result;
      });
    }
    return entry.result;
  }

  const readSession = c => {
    const value = getCookie(c, SESSION);
    return value && secret ? open(value, secret) : null;
  };
  // False when the browser would drop the cookie for its size.
  const writeSession = (c, session) => {
    const value = seal(session, secret);
    if (value.length > 4000) return false;
    setCookie(c, SESSION, value, { ...cookie, maxAge: 30 * 24 * 60 * 60 });
    return true;
  };
  const dropSession = c => deleteCookie(c, SESSION, cookie);

  app.onError((error, c) => {
    console.error(error.name, routePath(c));
    return fail(c, 'server');
  });

  for (const path of ['/login', '/oauth/callback', '/api/*']) {
    app.use(path, async (c, next) => {
      await next();
      c.header('Cache-Control', 'no-store');
    });
  }
  // Every POST must come from our own page. hono/csrf lets JSON through, so check the Origin here.
  app.use('/api/*', async (c, next) => {
    if (c.req.method === 'POST') {
      const origin = c.req.header('origin');
      const own = !production && origin === new URL(c.req.url).origin;
      if (!origin || (origin !== url?.origin && !own)) return fail(c, 'origin');
    }
    await next();
  });

  app.get('/login', c => {
    if (missing.length) {
      console.warn(`Hevy login is not set up, missing: ${missing.join(', ')}`);
      return c.redirect('/?error=setup');
    }
    const state = randomBytes(32).toString('base64url');
    setCookie(c, STATE, state, { ...cookie, maxAge: 600 });
    return c.redirect(`${AUTHORIZE}?${new URLSearchParams({ client_id: env.HEVY_CLIENT_ID, redirect_uri: redirectUri, state })}`);
  });

  app.get('/oauth/callback', async c => {
    const expected = Buffer.from(getCookie(c, STATE) ?? '');
    deleteCookie(c, STATE, cookie);
    if (missing.length) return c.redirect('/?error=setup');
    const { state = '', code, error } = c.req.query();
    const given = Buffer.from(state);
    if (!expected.length || expected.length !== given.length || !timingSafeEqual(expected, given)) return c.redirect('/?error=login');
    if (error === 'access_denied') return c.redirect('/?error=denied');
    if (error || !code) return c.redirect('/?error=login');
    const { session } = await token({ grant_type: 'authorization_code', code });
    return c.redirect(session && writeSession(c, session) ? '/?connected' : '/?error=login');
  });

  app.post('/api/session', async c => {
    const current = readSession(c);
    if (!current || missing.length) return fail(c, 'session');
    if (current.expires - now() >= 10 * 60 * 1000) return c.json({ ok: true });
    const { session, error } = await refreshOnce(current.refresh);
    if (session && writeSession(c, session)) return c.json({ ok: true });
    if (error && error !== 'session') return fail(c, error);
    dropSession(c);
    return fail(c, 'session');
  });

  for (const [name, { pageSize, pick }] of Object.entries(READS)) {
    app.get(`/api/${name}`, async c => {
      const page = c.req.query('page') ?? '';
      if (!/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10_000) return fail(c, 'page');
      const session = readSession(c);
      if (!session || !(session.expires > now())) return fail(c, 'session');
      try {
        const res = await hevy(`${API}/v1/${name}?page=${page}&pageSize=${pageSize}`, { headers: { Authorization: `Bearer ${session.access}` } });
        if (res.status === 401 || res.status === 403) return fail(c, 'session');
        if (res.status === 429) return fail(c, 'limit');
        if (!res.ok) return fail(c, 'hevy');
        const data = await res.json();
        if (!Number.isInteger(data.page) || !Number.isInteger(data.page_count)) return fail(c, 'hevy');
        return c.json({ page: data.page, page_count: data.page_count, [name]: list(data[name]).map(pick) });
      } catch {
        return fail(c, 'hevy');
      }
    });
  }

  app.post('/api/logout', c => {
    dropSession(c);
    return c.body(null, 204);
  });

  // Without this, browsers guess how long to keep each file and mix old scenes with new ones.
  app.use(etag(), async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-cache');
  });

  // Local gallery of every screen; it must not exist in production.
  if (!production) {
    const root = fileURLToPath(new URL('./preview', import.meta.url));
    app.get('/preview', serveStatic({ root, path: 'index.html' }));
    app.get('/preview/stage', async c => {
      const page = await readFile(new URL('./public/index.html', import.meta.url), 'utf8');
      return c.html(page.replace('/app/main.js', '/preview/stage.js'));
    });
    app.use('/preview/*', serveStatic({ root, rewriteRequestPath: path => path.slice('/preview'.length) }));
  }
  app.get('/vendor/gsap.min.js', async c =>
    c.body(await readFile(new URL('./node_modules/gsap/dist/gsap.min.js', import.meta.url)), 200, { 'Content-Type': 'text/javascript; charset=utf-8' }));
  app.use('/*', serveStatic({ root: fileURLToPath(new URL('./public', import.meta.url)) }));

  return app;
}

// Vercel runs this one; server.js serves it locally.
export default createApp();
