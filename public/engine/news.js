import { LEGS, sameWeight, setsByMuscle, setsIn, sum, tonnesIn } from './history.js';

export const ORDER = [
  'pr-flood', 'milestone-workout', 'comeback-pr', 'pr-month', 'tiny-pr', 'pr', 'legs-missing', 'same-weight-8',
  'same-weight-5', 'long-workout', 'one-set', 'warmup-headliner', 'longest-workout', 'many-exercises', 'new-lineup',
  'picked-last', 'busiest-week', 'muscle-overload', 'same-reps', 'max-rpe', 'same-time', 'superset', 'shorter-week',
  'fewer-days', 'streak', 'favorite', 'tonnage'
];

export const RECORDS = ['pr-flood', 'comeback-pr', 'pr-month', 'tiny-pr', 'pr'];

const STREAKS = [8, 12, 16, 20, 26, 39, 52, 78, 104];
const EXTRA_REPS = 2; // reps gained at the same weight that still count as standing still
const FORGOTTEN = 240; // a longer workout is probably a timer left running

const ref = ({ id, title, equipment }) => ({ id, title, equipment });
const byId = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const weekOf = (workouts, monday) => workouts.filter(w => w.week === monday);
const lastDays = (list, end, days) => list.filter(item => item.day > end - days);
const allSets = workouts => workouts.flatMap(w => w.entries.flatMap(e => e.sets));

// The 8 weeks before the edition's, or null when fewer than 6 of them have workouts.
function previousWeeks(workouts, monday) {
  const weeks = Array.from({ length: 8 }, (_, i) => weekOf(workouts, monday - 7 * (i + 1)));
  return weeks.filter(week => week.length).length >= 6 ? weeks : null;
}

function beatsPreviousWeeks({ workouts, monday }, value) {
  const current = value(weekOf(workouts, monday), monday);
  return previousWeeks(workouts, monday)?.every((week, i) => current > value(week, monday - 7 * (i + 1))) ?? false;
}

function sameWeightNews({ lifts, monday, end }) {
  const found = [];
  for (const lift of lifts.values()) {
    if (lift.assisted || lift.byReps) continue;
    const weeks = new Map();
    for (const session of lift.sessions) {
      if (!weeks.has(session.week)) weeks.set(session.week, []);
      weeks.get(session.week).push(session);
    }
    if (!weeks.has(monday)) continue;
    const load = week => Math.max(...week.map(s => s.weight));
    const weight = load(weeks.get(monday));
    if (!weight) continue;
    const atWeight = list => list.filter(s => sameWeight(s.weight, weight));
    const reps = Math.max(...atWeight(lastDays(lift.sessions, end, 28)).map(s => s.repsAtWeight));

    // The longest run that starts and ends at this weight. It may leave for some weeks, if it stays there
    // at least half of them and the last two, and gains no more than EXTRA_REPS.
    const run = [];
    let stayed = 0, streak = 0;
    for (let day = monday; weeks.has(day); day -= 7) {
      const week = weeks.get(day), stays = sameWeight(load(week), weight);
      if (!stays && run.length < 2) break;
      run.unshift(load(week));
      if (!stays) continue;
      stayed++;
      if (stayed * 2 >= run.length && reps <= atWeight(week)[0].repsAtWeight + EXTRA_REPS) streak = run.length;
    }
    if (streak < 5) continue;
    const loads = run.slice(-streak);
    found.push({
      sessions: lift.sessions.length,
      item: {
        id: streak >= 8 ? 'same-weight-8' : 'same-weight-5',
        exercise: ref(lift), weeks: streak, weight,
        ...(loads.some(l => !sameWeight(l, weight)) && { loads }) // week by week, only when it went away and came back
      }
    });
  }
  return found
    .sort((a, b) => b.item.weeks - a.item.weeks || b.sessions - a.sessions || byId(a.item.exercise.id, b.item.exercise.id))
    .map(f => f.item);
}

function legsNews({ workouts, monday }) {
  const legs = workouts.filter(w => w.entries.some(e => LEGS.includes(e.exercise.muscle)));
  if (legs.length < 4) return [];
  const since = legs.at(-1).week;
  const weeks = (monday - since) / 7;
  const trainedSince = workouts.some(w => w.week > since && w.entries.length);
  return weeks >= 3 && trainedSince ? [{ id: 'legs-missing', weeks }] : [];
}

// Stories about the last workout, only while it belongs to the edition's week.
function lastWorkoutNews({ workouts, week }) {
  if (!week.length) return [];
  const found = [];
  const last = workouts.at(-1);
  const sets = setsIn([last]);
  const { minutes, warmups } = last;
  const count = last.entries.length;
  const previous = workouts.slice(-21, -1);
  const has20 = previous.length === 20;

  if (minutes >= 90 && minutes <= FORGOTTEN && sets <= 10) found.push({ id: 'long-workout', sets, minutes });
  if (has20 && minutes <= FORGOTTEN && previous.every(w => w.minutes > FORGOTTEN || minutes > w.minutes)) {
    found.push({ id: 'longest-workout', minutes });
  }
  for (const muscle of setsByMuscle([last])) {
    if (muscle.sets >= 12) found.push({ id: 'muscle-overload', ...muscle });
  }
  if (count >= 5 && last.entries.every(e => e.sets.length === 1)) found.push({ id: 'one-set' });
  if (warmups > sets) found.push({ id: 'warmup-headliner', warmups, sets });

  const starts = workouts.slice(-4).map(w => w.minute).sort((a, b) => a - b);
  // Minutes are a circle: the spread is the day minus the widest gap, so midnight does not split it.
  const widest = Math.max(...starts.map((m, i) => (i ? m - starts[i - 1] : m + 1440 - starts.at(-1))));
  if (starts.length === 4 && 1440 - widest <= 10) found.push({ id: 'same-time', minute: last.minute });

  let closing = 0;
  while (closing < workouts.length) {
    const w = workouts.at(-1 - closing);
    if (w.entries.length < 3 || w.last?.id !== last.last?.id) break;
    closing++;
  }
  if (closing >= 4) found.push({ id: 'picked-last', exercise: ref(last.last), workouts: closing });
  return found;
}

// Exercises that were new 2 to 6 weeks ago, done once and never again. In a short history everything is new, so it does not count.
function flingsNews({ workouts, week, lifts, end }) {
  if (!week.length || workouts[0].day > end - 56) return [];
  const flings = [...lifts.values()].filter(({ sessions: [first, second] }) => !second && first.day > end - 42 && first.day <= end - 14);
  return flings.length >= 5 ? [{ id: 'many-exercises', count: flings.length }] : [];
}

function effortNews({ workouts, end }) {
  const found = [];
  const sets = allSets(lastDays(workouts, end, 14));

  const reps = new Map();
  for (const set of sets) if (set.reps > 0) reps.set(set.reps, (reps.get(set.reps) ?? 0) + 1);
  const total = sum([...reps.values()], n => n);
  for (const [value, n] of reps) {
    if (total >= 20 && n * 5 >= total * 4) found.push({ id: 'same-reps', reps: value });
  }

  const rated = sets.filter(s => s.rpe != null);
  if (rated.length >= 10 && rated.filter(s => s.rpe === 10).length * 5 >= rated.length * 4) found.push({ id: 'max-rpe' });
  return found;
}

function supersetNews({ workouts, end }) {
  const pairs = new Map();
  for (const { supersets } of lastDays(workouts, end, 28)) {
    const seen = new Map();
    for (const group of supersets) {
      const sorted = [...group].sort((a, b) => byId(a.id, b.id));
      sorted.forEach((a, i) => sorted.slice(i + 1).forEach(b => seen.set(JSON.stringify([a.id, b.id]), [a, b])));
    }
    for (const [key, exercises] of seen) {
      if (!pairs.has(key)) pairs.set(key, { exercises, count: 0 });
      pairs.get(key).count++;
    }
  }
  return [...pairs]
    .filter(([, pair]) => pair.count >= 3)
    .sort((a, b) => b[1].count - a[1].count || byId(a[0], b[0]))
    .map(([, pair]) => ({ id: 'superset', exercises: pair.exercises.map(ref) }));
}

// The exercise with strictly more sessions than any other in a 28-day block, if there is one.
function leaderOf(workouts) {
  const count = new Map();
  for (const { entries } of workouts) {
    for (const { exercise } of entries) count.set(exercise, (count.get(exercise) ?? 0) + 1);
  }
  const [first, second] = [...count].sort((a, b) => b[1] - a[1]);
  return first && first[1] > (second?.[1] ?? 0) ? { exercise: first[0], sessions: first[1] } : null;
}

const block = (workouts, end, i) => lastDays(workouts, end - 28 * i, 28).filter(w => w.day <= end - 28 * i);

function favoriteNews({ workouts, end }) {
  const top = leaderOf(block(workouts, end, 0));
  if (!top || top.sessions < 6) return [];
  let months = 1;
  while (leaderOf(block(workouts, end, months))?.exercise.id === top.exercise.id) months++;
  return months >= 2 ? [{ id: 'favorite', exercise: ref(top.exercise), sessions: top.sessions, months }] : [];
}

function tonnageNews({ workouts, end }) {
  const [current, ...previous] = Array.from({ length: 7 }, (_, i) => block(workouts, end, i));
  const tonnes = tonnesIn(current);
  return previous.every(b => b.length && tonnes > tonnesIn(b)) ? [{ id: 'tonnage', tonnes }] : [];
}

function weekNews(facts) {
  const { workouts, week, monday } = facts;
  const found = [];

  let streak = 0;
  while (weekOf(workouts, monday - 7 * streak).length) streak++;
  if (STREAKS.includes(streak)) found.push({ id: 'streak', weeks: streak });

  const timed = workouts.filter(w => w.minutes <= FORGOTTEN);
  const average = list => sum(list, w => w.minutes) / list.length;
  const now = weekOf(timed, monday);
  if (now.length >= 2 && previousWeeks(timed, monday)?.every(w => !w.length || average(now) < average(w))) {
    found.push({ id: 'shorter-week', minutes: Math.round(average(now)) });
  }

  const counts = previousWeeks(workouts, monday)?.map(w => w.length).sort((a, b) => a - b);
  if (counts) {
    const [low, high] = counts.slice(3, 5);
    const usual = (low + high) % 2 ? low : (low + high) / 2;
    if (usual >= 3 && week.length >= 1 && week.length <= usual / 2) {
      found.push({ id: 'fewer-days', workouts: week.length, usual });
    }
  }

  const idsIn = list => new Set(list.flatMap(w => w.entries.map(e => e.exercise.id)));
  const freshIn = (list, start) => {
    const before = idsIn(workouts.filter(w => w.day >= start - 28 && w.day < start));
    return [...idsIn(list)].filter(id => !before.has(id)).length;
  };
  const fresh = freshIn(week, monday);
  if (fresh >= 5 && beatsPreviousWeeks(facts, freshIn)) {
    found.push({ id: 'new-lineup', fresh, total: idsIn(week).size });
  }

  for (let number = workouts.length; number > workouts.length - week.length; number--) {
    if ([25, 50, 75].includes(number) || (number >= 100 && number % 50 === 0)) {
      found.push({ id: 'milestone-workout', number });
      break;
    }
  }

  if (beatsPreviousWeeks(facts, setsIn)) found.push({ id: 'busiest-week', sets: setsIn(week) });
  return found;
}

function recordNews({ workouts, records, monday, end }) {
  const thisWeek = records.filter(r => r.week === monday);
  const latest = [...new Map(thisWeek.map(r => [r.lift.id, r])).values()];
  const item = (id, record, more) => ({ id, exercise: ref(record.lift), gain: record.gain, ...more });
  const ranked = (list, score) => [...list].sort((a, b) => score(b) - score(a) || byId(a.lift.id, b.lift.id));

  const found = [
    ...ranked(latest, r => r.ratio).map(r => item('pr', r)),
    // The margin absorbs float noise: 21.3 - 20 is slightly more than 1.3.
    ...ranked(latest.filter(r => r.gain <= 1.3 + 1e-9), r => -r.gain).map(r => item('tiny-pr', r)),
    ...ranked(thisWeek.filter(r => r.gap >= 21), r => r.gap).map(r => item('comeback-pr', r, { days: r.gap }))
  ];

  const month = lastDays(records, end, 28).length;
  if (month >= 3) found.push({ id: 'pr-month', records: month });

  // Weeks without workouts have no records, so the 6-of-8 rule still looks at workouts.
  const recordsIn = (_, start) => records.filter(r => r.week === start).length;
  if (thisWeek.length >= 3 && beatsPreviousWeeks({ workouts, monday }, recordsIn)) {
    found.push({ id: 'pr-flood', records: thisWeek.length });
  }
  return found;
}

// Every story that is true for the week, in ORDER and best first within one id.
export function findNews(facts) {
  return [recordNews, legsNews, sameWeightNews, lastWorkoutNews, flingsNews, effortNews, supersetNews, favoriteNews, tonnageNews, weekNews]
    .flatMap(detect => detect(facts))
    .sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
}
