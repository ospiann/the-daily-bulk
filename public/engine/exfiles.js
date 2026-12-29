import { LEGS, baseName, sameWeight } from './history.js';

const MOMENTS = [365, 180, 90, 45, 21];
export const REST = 4; // editions a topic, an exercise, a text or a comeback waits before it counts as new again

const characterOf = muscle =>
  ['biceps', 'triceps', 'forearms'].includes(muscle) ? 'arms'
    : LEGS.includes(muscle) ? 'legs'
      : muscle === 'chest' ? 'chest'
        : muscle === 'shoulders' ? 'shoulders'
          : 'others';

const momentAt = days => MOMENTS.find(m => days >= m);
const textOf = item => `${item.character} ${item.moment}`;

const describe = (kind, lift, days) => ({
  kind,
  exercise: { id: lift.id, title: lift.title, equipment: lift.equipment },
  character: characterOf(lift.muscle),
  moment: momentAt(days),
  days,
  byReps: lift.byReps
});

// The exercise with the same name and other equipment that took its place.
function cousinOf(ex, lifts) {
  const left = ex.sessions.at(-1).day;
  return lifts
    .filter(l => l.id !== ex.id && l.equipment !== ex.equipment && baseName(l.title) === baseName(ex.title))
    .map(l => ({ lift: l, sessions: l.sessions.filter(s => s.day > left).length }))
    .filter(c => c.sessions >= 4)
    .sort((a, b) => b.sessions - a.sessions || (a.lift.id < b.lift.id ? -1 : 1))[0];
}

const longestFirst = (a, b) => b.days - a.days || (a.exercise.id < b.exercise.id ? -1 : 1);

// `past` holds the exFiles of every earlier edition, oldest first.
const lastTurn = (id, past) => past.findLastIndex(items => items.some(i => i.exercise.id === id));
const recent = past => past.slice(-REST).flat();

function exes(facts, past, legsMissing) {
  const lifts = [...facts.lifts.values()];
  return lifts
    .filter(l => l.idle >= 21 && l.sessions.length >= 4)
    .map(l => {
      const item = describe('ex', l, l.idle);
      const shown = past.flat().some(i => i.kind === 'cousin' && i.exercise.id === l.id);
      const cousin = l.idle < 90 && !shown ? cousinOf(l, lifts) : null;
      return { item, cousin };
    })
    .filter(({ item }) => !(legsMissing && item.character === 'legs'));
}

function exOfTheWeek(pool, past) {
  const turn = item => lastTurn(item.exercise.id, past);
  const rested = item => {
    const last = turn(item);
    if (last < 0) return true;
    const waited = past.length - 1 - last;
    const before = past[last].find(i => i.exercise.id === item.exercise.id);
    return waited >= REST || (waited >= 1 && before.kind === 'ex' && before.moment !== item.moment);
  };
  const ready = pool.filter(({ cousin }) => !cousin).map(({ item }) => item).filter(rested);
  const used = new Set(recent(past).filter(i => i.kind === 'ex').map(textOf));
  const fresh = ready.filter(item => !used.has(textOf(item)));
  // lastTurn is -1 for those who never appeared, so they go first.
  return (fresh.length ? fresh : ready).sort((a, b) => turn(a) - turn(b) || longestFirst(a, b))[0] ?? null;
}

function comebacks(facts, past) {
  const quiet = new Set(recent(past).filter(i => i.kind === 'back').map(i => i.character));
  const items = [];
  for (const l of facts.lifts.values()) {
    const i = l.sessions.findIndex(s => s.week === facts.monday);
    if (i < 4) continue;
    const [before, now] = [l.sessions[i - 1], l.sessions[i]];
    if (now.day - before.day < 21) continue;
    const sameLoad = l.byReps ? now.reps === before.reps : sameWeight(now.weight, before.weight);
    items.push({ ...describe('back', l, now.day - before.day), sameLoad });
  }
  return items.filter(i => !quiet.has(i.character)).sort(longestFirst);
}

export function findExFiles(facts, past, { legsMissing, comebackPr }) {
  const pool = exes(facts, past, legsMissing);
  const first = exOfTheWeek(pool, past);

  const cousins = pool.filter(({ cousin }) => cousin).map(({ item, cousin: { lift, sessions } }) => ({
    kind: 'cousin',
    exercise: item.exercise,
    cousin: { id: lift.id, title: lift.title, equipment: lift.equipment },
    days: item.days,
    sessions
  })).sort(longestFirst);
  // Nobody appears in two editions in a row, except to announce a return.
  const justSeen = new Set((past.at(-1) ?? []).map(i => i.exercise.id));
  const second = [
    ...cousins.filter(i => !justSeen.has(i.exercise.id)),
    ...comebacks(facts, past).filter(i => i.exercise.id !== comebackPr)
  ].find(i => !(first && baseName(first.exercise.title) === baseName(i.exercise.title)));

  const items = [first, second].filter(Boolean);
  const next = exOfTheWeek(pool, [...past, items]);
  return { items, mostWanted: next && { ...next.exercise, days: next.days } };
}
