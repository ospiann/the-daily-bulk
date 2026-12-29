import assert from 'node:assert/strict';
import { test } from 'node:test';
import { disconnect, expire, loadHistory, readHevy, saveHistory } from '../public/app/hevy.js';

const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });
const wait = ms => new Promise(r => setTimeout(r, ms));

// `pages` per list; `answer(path)` replaces a reply.
function server({ pages = { workouts: 9, exercise_templates: 4 }, answer = () => null } = {}) {
  const log = { calls: [], busy: 0, peak: 0 };
  log.fetch = async (path, init) => {
    log.calls.push(`${init?.method ?? 'GET'} ${path}`);
    log.peak = Math.max(log.peak, ++log.busy);
    const [, name, page] = path.match(/^\/api\/(\w+)(?:\?page=(\d+))?/);
    await wait(name === 'session' ? 1 : (20 - page) % 7); // later pages may arrive first
    log.busy--;
    const own = answer(path);
    if (own) return own;
    if (name === 'session') return reply(200, { ok: true });
    const items = pages[name] ? [name === 'workouts' ? { start_time: `w${page}` } : { id: `t${page}` }] : [];
    return reply(200, { page: +page, page_count: pages[name], [name]: items });
  };
  return log;
}

const storage = (items = {}) => ({
  items,
  getItem: key => items[key] ?? null,
  setItem: (key, value) => { items[key] = String(value); },
  removeItem: key => { delete items[key]; }
});
const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };

test('reads every page in order, 4 at a time, session first and once', async () => {
  const hevy = server();
  const steps = [];
  const { workouts, templates } = await readHevy({ fetch: hevy.fetch, locks: null, onProgress: (a, b) => steps.push([a, b]) });
  assert.deepEqual(workouts.map(w => w.start_time), Array.from({ length: 9 }, (_, i) => `w${i + 1}`));
  assert.deepEqual(templates.map(t => t.id), ['t1', 't2', 't3', 't4']);
  assert.equal(hevy.calls[0], 'POST /api/session');
  assert.equal(hevy.calls.filter(c => c.includes('session')).length, 1);
  assert.equal(hevy.calls.length, 14);
  assert.equal(hevy.peak, 4);
  assert.deepEqual(steps.at(-1), [13, 13]);
});

test('the session is renewed inside a lock shared by the tabs', async () => {
  const names = [];
  const locks = { request: (name, run) => { names.push(name); return run(); } };
  await readHevy({ fetch: server().fetch, locks });
  assert.deepEqual(names, ['hevy-session']);
});

test('one failed page: no history, its code, and no more requests', async () => {
  const hevy = server({ pages: { workouts: 30, exercise_templates: 1 }, answer: path => path === '/api/workouts?page=3' && reply(429, { error: 'limit' }) });
  await assert.rejects(readHevy({ fetch: hevy.fetch, locks: null }), { code: 'limit' });
  const made = hevy.calls.length;
  await wait(30);
  assert.equal(hevy.calls.length, made);
  assert.ok(made < 15, `${made} requests`);
});

test('each error has its code, and the unknown ones are hevy', async () => {
  const cases = [
    [401, { error: 'session' }, 'session'], [429, { error: 'limit' }, 'limit'], [502, { error: 'hevy' }, 'hevy'],
    [500, { error: 'server' }, 'hevy'], [200, null, 'hevy']
  ];
  for (const [status, body, code] of cases) {
    const hevy = server({ answer: path => path.startsWith('/api/workouts') && reply(status, body) });
    await assert.rejects(readHevy({ fetch: hevy.fetch, locks: null }), { code });
  }
  const refused = server({ answer: path => path === '/api/session' && reply(401, { error: 'session' }) });
  await assert.rejects(readHevy({ fetch: refused.fetch, locks: null }), { code: 'session' });
  assert.equal(refused.calls.length, 1);
  const html = async () => ({ ok: false, json: async () => { throw new SyntaxError('html'); } });
  await assert.rejects(readHevy({ fetch: html, locks: null }), { code: 'hevy' });
  await assert.rejects(readHevy({ fetch: async () => { throw new TypeError('offline'); }, locks: null }), { code: 'hevy' });
});

test('a workout repeated by shifted pages counts once', async () => {
  const hevy = server({ pages: { workouts: 2, exercise_templates: 1 }, answer: path => path === '/api/workouts?page=2' && reply(200, { page: 2, page_count: 2, workouts: [{ start_time: 'w1' }, { start_time: 'w2' }] }) });
  const { workouts } = await readHevy({ fetch: hevy.fetch, locks: null });
  assert.deepEqual(workouts.map(w => w.start_time), ['w1', 'w2']);
});

test('an empty account reads as empty', async () => {
  const steps = [];
  const hevy = server({ pages: { workouts: 0, exercise_templates: 0 } });
  assert.deepEqual(await readHevy({ fetch: hevy.fetch, locks: null, onProgress: (a, b) => steps.push([a, b]) }), { workouts: [], templates: [] });
  assert.deepEqual(steps, [[2, 2]]);
});

const history = { workouts: [{ start_time: 'a' }], templates: [{ id: 'b' }] };
const now = new Date(2026, 4, 6, 9);

test('the history lasts the local day in the tab', () => {
  const session = storage();
  saveHistory(history, { session, now });
  assert.deepEqual(loadHistory({ session, now: new Date(2026, 4, 6, 23, 59) }), history);
  assert.equal(loadHistory({ session, now: new Date(2026, 4, 7, 0, 1) }), null);
});

test('damaged, blocked or too big storage counts as no history', () => {
  for (const damaged of ['{', 'null', '{"day":1}', JSON.stringify({ day: now.toDateString(), workouts: {} })]) {
    assert.equal(loadHistory({ session: storage({ history: damaged }), now }), null);
  }
  assert.equal(loadHistory({ session: blocked, now }), null);
  saveHistory(history, { session: blocked, now });
  const full = storage({ history: 'old' });
  full.setItem = () => { throw new Error('quota'); };
  saveHistory(history, { session: full, now });
  assert.deepEqual(full.items, {});
});

const kept = () => ({ session: storage({ history: 'h' }), local: storage({ connected: '1', firstWeek: '2026-05-04', lang: 'es' }) });

test('disconnecting forgets everything but the language', async () => {
  const stores = kept();
  const calls = [];
  assert.equal(await disconnect({ ...stores, fetch: async (path, init) => { calls.push(`${init.method} ${path}`); return reply(204); } }), true);
  assert.deepEqual(calls, ['POST /api/logout']);
  assert.deepEqual(stores.session.items, {});
  assert.deepEqual(stores.local.items, { lang: 'es' });
});

test('a failed logout forgets nothing', async () => {
  for (const fetch of [async () => reply(500), async () => { throw new TypeError('offline'); }]) {
    const stores = kept();
    assert.equal(await disconnect({ ...stores, fetch }), false);
    assert.equal(stores.session.items.history, 'h');
    assert.equal(stores.local.items.connected, '1');
    assert.equal(stores.local.items.firstWeek, '2026-05-04');
  }
});

test('an expired session keeps the first week', () => {
  const stores = kept();
  expire(stores);
  assert.deepEqual(stores.session.items, {});
  assert.deepEqual(stores.local.items, { firstWeek: '2026-05-04', lang: 'es' });
});
