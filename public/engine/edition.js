import { localDay, mondayOf, fromISO, toISO } from './dates.js';
import { LEGS, factsAt, readHistory, setsByMuscle, setsIn, tonnesIn } from './history.js';
import { ORDER, RECORDS, findNews } from './news.js';
import { REST, findExFiles } from './exfiles.js';
import { variantsOf } from './texts.js';

const MAX_NEWS = 5;
const MIN_NEWS = 3;
const QUIET_AFTER = 14;
const MIN_WORKOUTS = 3;

// Only one story per group. ORDER already puts the specific one before the general one.
const GROUPS = [RECORDS, ['same-weight-8', 'same-weight-5'], ['long-workout', 'longest-workout']];
const groupOf = id => GROUPS.find(group => group.includes(id)) ?? [id];

const exercisesOf = item => (item.exercises ?? [item.exercise]).filter(Boolean).map(e => e.id);

// Missing legs are news again after 2 weeks, always with another text, and never fill a gap before that.
const LEGS_REST = 1;

export function pickNews(candidates, past) {
  const isRecent = ({ id }) => past.slice(id === 'legs-missing' ? -LEGS_REST : -REST).flat().some(n => n.id === id);
  const chosen = [];

  const fill = (items, limit) => {
    for (const item of items) {
      if (chosen.length >= limit) return;
      if (chosen.some(c => groupOf(item.id).includes(c.id))) continue;
      if (exercisesOf(item).some(id => chosen.some(c => exercisesOf(c).includes(id)))) continue;
      chosen.push(item);
    }
  };

  const byOrder = (a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id);
  const sorted = [...candidates].sort(byOrder);
  fill(sorted.filter(i => !isRecent(i)), MAX_NEWS);
  const repeated = sorted.filter(i => isRecent(i) && i.id !== 'legs-missing');
  fill([...repeated.filter(i => variantsOf(i.id) > 1), ...repeated.filter(i => variantsOf(i.id) === 1)], MIN_NEWS);

  return chosen.sort(byOrder).map(item => {
    const times = past.filter(news => news.some(n => n.id === item.id)).length;
    return { ...item, variant: times % variantsOf(item.id) + 1 };
  });
}

function makeEdition(facts, past) {
  const candidates = findNews(facts);
  const news = pickNews(candidates, past.map(e => e.news)).map(item => {
    const unit = facts.lifts.get(item.exercise?.id)?.unit;
    return unit ? { ...item, unit } : item;
  });
  const { items: exFiles, mostWanted } = findExFiles(facts, past.map(e => e.exFiles), {
    legsMissing: candidates.some(c => c.id === 'legs-missing'),
    comebackPr: news.find(n => n.id === 'comeback-pr')?.exercise.id
  });

  const before = past.at(-1);
  const legsWereMissing = before?.monday === facts.monday - 7 && before.news.some(n => n.id === 'legs-missing');
  const legsAreBack = facts.week.some(w => w.entries.some(e => LEGS.includes(e.exercise.muscle)));

  return {
    monday: facts.monday,
    opening: {
      days: Array.from({ length: 7 }, (_, i) => facts.week.some(w => w.day === facts.monday + i)),
      workouts: facts.week.length
    },
    news: news.length ? news : [{ id: 'quiet-week', variant: 1 }],
    exFiles,
    report: {
      workouts: facts.week.length,
      sets: setsIn(facts.week),
      tonnes: tonnesIn(facts.week),
      employee: setsByMuscle(facts.week)[0] ?? null,
      mostWanted,
      correction: legsWereMissing && legsAreBack
    }
  };
}

// Same history + same first week = same edition, always.
// `firstWeek` is the Monday ('YYYY-MM-DD') of the week covered by the reader's first edition; the caller stores the returned one.
export function buildEdition({ workouts, templates, now, timeZone, firstWeek = null }) {
  const history = readHistory(workouts, templates, timeZone).filter(w => w.day <= localDay(now, timeZone));
  const current = mondayOf(localDay(now, timeZone)) - 7;
  const stored = /^\d{4}-\d{2}-\d{2}$/.test(firstWeek ?? '') ? mondayOf(fromISO(firstWeek)) : NaN;
  const start = stored <= current ? stored : current; // also covers a missing or damaged value

  const result = { firstWeek: toISO(start), week: { start: toISO(current), end: toISO(current + 6) } };
  const closed = monday => history.filter(w => w.day < monday + 7).length;
  if (closed(current) < MIN_WORKOUTS) return { ...result, status: 'new' };
  if (localDay(now, timeZone) - history.at(-1).day >= QUIET_AFTER) return { ...result, status: 'quiet' };

  // An edition came out if, at some point of the week it was on sale, the last workout was less than 14 days old.
  const cameOut = monday => closed(monday) >= MIN_WORKOUTS
    && history.some(w => w.day > monday + 7 - QUIET_AFTER && w.day < monday + 14);

  const editions = [];
  for (let monday = start; monday <= current; monday += 7) {
    if (cameOut(monday)) editions.push(makeEdition(factsAt(history, monday), editions));
  }
  const { monday, ...edition } = editions.at(-1);
  return { ...result, status: 'edition', ...edition };
}
