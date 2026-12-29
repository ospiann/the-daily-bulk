// Reads the whole Hevy history through our server and keeps it for this tab. No DOM.
const HISTORY = 'history'; // sessionStorage
export const FIRST_WEEK = 'firstWeek'; // localStorage, like HINT
export const HINT = 'connected';

const PARALLEL = 4;
const CODES = ['session', 'limit', 'hevy'];
const fail = code => Object.assign(new Error(code), { code });

export async function readHevy({ fetch = globalThis.fetch, locks = globalThis.navigator?.locks, onProgress = () => {} } = {}) {
  const call = async (path, init) => {
    let res, body;
    try {
      res = await fetch(path, init);
      body = await res.json();
    } catch {
      throw fail('hevy');
    }
    if (!res.ok) throw fail(CODES.includes(body?.error) ? body.error : 'hevy');
    return body;
  };
  const get = async (name, page) => {
    const body = await call(`/api/${name}?page=${page}`);
    if (!Number.isInteger(body?.page_count) || !Array.isArray(body[name])) throw fail('hevy');
    return body;
  };

  // Two tabs must not refresh the session at once.
  const session = () => call('/api/session', { method: 'POST' });
  await (locks ? locks.request('hevy-session', session) : session());

  const names = ['workouts', 'exercise_templates'];
  const firsts = await Promise.all(names.map(name => get(name, 1)));
  const pages = Object.fromEntries(names.map((name, i) => [name, [firsts[i][name]]]));
  const queue = names.flatMap((name, i) => Array.from({ length: Math.max(0, firsts[i].page_count - 1) }, (_, k) => [name, k + 2]));
  const total = names.length + queue.length;
  let done = names.length, failure;
  onProgress(done, total);

  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (!failure && queue.length) {
      const [name, page] = queue.shift();
      try {
        pages[name][page - 1] = (await get(name, page))[name];
        if (!failure) onProgress(++done, total);
      } catch (error) {
        failure ??= error;
      }
    }
  }));
  if (failure) throw failure; // never a partial history

  // A workout saved while we read shifts the pages and repeats one.
  const workouts = [...new Map(pages.workouts.flat().map(w => [w.start_time, w])).values()];
  return { workouts, templates: pages.exercise_templates.flat() };
}

// Storage can be blocked, and then even naming it throws: every access stays inside a try.
export function saveHistory({ workouts, templates }, { session, now = new Date() } = {}) {
  try {
    (session ?? sessionStorage).setItem(HISTORY, JSON.stringify({ day: now.toDateString(), workouts, templates }));
  } catch {
    clearHistory({ session }); // too big: an older copy must not stay
  }
}

export function loadHistory({ session, now = new Date() } = {}) {
  try {
    const { day, workouts, templates } = JSON.parse((session ?? sessionStorage).getItem(HISTORY));
    if (day === now.toDateString() && Array.isArray(workouts) && Array.isArray(templates)) return { workouts, templates };
  } catch { /* none, damaged or blocked */ }
  return null;
}

export function clearHistory({ session } = {}) {
  try { (session ?? sessionStorage).removeItem(HISTORY); } catch { /* blocked: nothing was stored */ }
}

// The session is over: forget the history, but not which edition was the reader's first.
export function expire({ session, local } = {}) {
  clearHistory({ session });
  try { (local ?? localStorage).removeItem(HINT); } catch { /* blocked */ }
}

// False when the server did not confirm: then nothing is forgotten.
export async function disconnect({ fetch = globalThis.fetch, session, local } = {}) {
  try {
    if (!(await fetch('/api/logout', { method: 'POST' })).ok) return false;
  } catch {
    return false;
  }
  expire({ session, local });
  try { (local ?? localStorage).removeItem(FIRST_WEEK); } catch { /* blocked */ }
  return true;
}
