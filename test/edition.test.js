import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromISO } from '../public/engine/dates.js';
import { baseName } from '../public/engine/history.js';
import { buildEdition, pickNews } from '../public/engine/edition.js';
import { MONDAY, day, lift, sets, templates, timeZone, workout } from './helpers.js';

const ids = news => news.map(n => n.id);
const about = (id, exercise) => ({ id, exercise: { id: exercise, title: exercise, equipment: 'barbell' } });
const pick = (list, past = []) => pickNews(list.map(n => typeof n === 'string' ? { id: n } : n), past.map(e => e.map(id => ({ id }))));

test('at most 5 stories, in the order of the newsroom', () => {
  assert.deepEqual(
    ids(pick(['tonnage', 'streak', 'legs-missing', 'busiest-week', 'max-rpe', 'milestone-workout'])),
    ['milestone-workout', 'legs-missing', 'busiest-week', 'max-rpe', 'streak']);
});

test('only one record, the first in order', () => {
  const records = [about('pr', 'a'), about('tiny-pr', 'b'), 'pr-month', about('comeback-pr', 'c')];
  assert.deepEqual(ids(pick([...records, 'pr-flood'])), ['pr-flood']);
  assert.deepEqual(ids(pick(records)), ['comeback-pr']);
  assert.deepEqual(ids(pick(records.slice(0, 2))), ['tiny-pr']);
});

test('the specific story replaces the general one', () => {
  assert.deepEqual(ids(pick([about('same-weight-5', 'a'), about('same-weight-8', 'b'), 'longest-workout', 'long-workout'])),
    ['same-weight-8', 'long-workout']);
});

test('one story per exercise, and the record wins', () => {
  assert.deepEqual(ids(pick([about('favorite', 'a'), about('pr', 'a'), about('picked-last', 'b')])), ['pr', 'picked-last']);
  assert.deepEqual(ids(pick([about('favorite', 'a'), { id: 'superset', exercises: [{ id: 'a' }, { id: 'b' }] }])), ['superset']);
  // The second candidate of a topic steps in when the first one is taken.
  const news = pick([about('pr', 'a'), about('same-weight-5', 'a'), about('same-weight-5', 'b')]);
  assert.deepEqual(news.map(n => n.exercise.id), ['a', 'b']);
});

test('new topics first: 4 editions of rest', () => {
  const list = ['streak', 'tonnage', 'max-rpe', 'one-set'];
  assert.deepEqual(ids(pick(list, [['one-set'], [], [], []])), ['max-rpe', 'streak', 'tonnage']);
  assert.deepEqual(ids(pick(list, [['one-set'], [], [], [], []])), ['one-set', 'max-rpe', 'streak', 'tonnage']);
});

test('a repeated record does not hide a new one', () => {
  assert.deepEqual(ids(pick(['pr-month', about('pr', 'a')], [['pr-month']])), ['pr']);
});

test('repeats fill up to 3, those with another text first', () => {
  const past = [['max-rpe', 'one-set', 'muscle-overload']];
  assert.deepEqual(ids(pick(['streak', 'one-set', 'max-rpe', 'muscle-overload'], past)), ['one-set', 'muscle-overload', 'streak']);
  assert.deepEqual(ids(pick(['one-set'], past)), ['one-set']);
});

test('missing legs come back after 2 weeks with another text, and never as filler', () => {
  const legs = past => pick(['legs-missing'], past).map(n => n.variant);
  assert.deepEqual(legs([['legs-missing']]), []);
  assert.deepEqual(legs([['legs-missing'], []]), [2]);
  assert.deepEqual(legs([['legs-missing'], [], ['legs-missing'], []]), [3]);
});

test('variants advance every time a topic returns and then start over', () => {
  const variant = times => pick([about('favorite', 'a')], Array(times).fill(['favorite']))[0].variant;
  assert.deepEqual([0, 1, 2, 3].map(variant), [1, 2, 3, 1]);
  assert.equal(pick(['streak'], [['streak']])[0].variant, 1);
});

// ---- whole editions ----

const build = (workouts, options = {}) => buildEdition({ workouts, templates, timeZone, now: `${day(1)}T09:00:00Z`, ...options });
const weekly = (from, to, make) => Array.from({ length: to - from + 1 }, (_, i) => make(from + i)).flat();

test('fewer than 3 workouts: new account', () => {
  assert.equal(build([]).status, 'new');
  assert.equal(build(weekly(-1, 0, w => workout(day(w), [lift('bench')]))).status, 'new');
  assert.equal(build(weekly(-2, 0, w => workout(day(w), [lift('bench')]))).status, 'edition');
});

test('14 days without training by today\'s date: no jokes', () => {
  const list = weekly(-5, 0, w => workout(day(w, 0), [lift('bench')]));
  assert.equal(build(list, { now: `${day(1, 6)}T20:00:00Z` }).status, 'edition'); // 13 days
  const quiet = build(list, { now: `${day(2, 0)}T08:00:00Z` }); // 14 days
  assert.equal(quiet.status, 'quiet');
  assert.equal(quiet.news, undefined);
});

test('the edition covers the closed week and ignores what came later', () => {
  const list = weekly(-5, 0, w => [workout(day(w, 0), [lift('bench')]), workout(day(w, 3), [lift('row')])]);
  const edition = build(list);
  assert.deepEqual(edition.week, { start: day(0), end: day(0, 6) });
  assert.deepEqual(edition.opening, { days: [true, false, false, true, false, false, false], workouts: 2 });
  assert.deepEqual(build([...list, workout(day(1, 0), [lift('squat')], { time: '06:00' })]), edition);
});

test('a week without stories gets the quiet week', () => {
  const list = weekly(-2, 0, w => workout(day(w, 0), [lift('row'), lift('squat')], { time: `1${w + 3}:00` }));
  assert.deepEqual(build(list).news, [{ id: 'quiet-week', variant: 1 }]);
});

test('Rep Report numbers', () => {
  const list = weekly(-3, 0, w => workout(day(w, 0), [lift('row', sets(4, 50, 10)), lift('squat', sets(3, 100, 10))]));
  const { report } = build(list);
  assert.deepEqual(report, {
    workouts: 1, sets: 7, tonnes: 5, employee: { muscle: 'upper_back', sets: 4 }, mostWanted: null, correction: false
  });
});

test('correction: only when last week\'s edition reported legs missing and they are back', () => {
  const list = [
    ...weekly(-9, -5, w => workout(day(w, 1), [lift('squat')])),
    ...weekly(-9, -1, w => workout(day(w, 0), [lift('row')])),
  ];
  const back = [...list, workout(day(0, 0), [lift('squat')])];
  assert.ok(ids(build(list, { now: `${day(0)}T09:00:00Z` }).news).includes('legs-missing'));
  assert.equal(build(back, { firstWeek: day(-1) }).report.correction, true);
  assert.equal(build(back).report.correction, false); // first edition: nothing had been reported
  assert.equal(build([...list, workout(day(0, 0), [lift('row')])], { firstWeek: day(-1) }).report.correction, false);
});

test('missing, damaged or future memory starts over in the current week', () => {
  const list = weekly(-5, 0, w => workout(day(w), [lift('bench')]));
  for (const firstWeek of [undefined, null, '', 'soon', '2031-99-99', day(8)]) assert.equal(build(list, { firstWeek }).firstWeek, day(0));
  assert.equal(build(list, { firstWeek: day(-3) }).firstWeek, day(-3));
});

test('weeks without an edition do not use up turns', () => {
  const before = weekly(-20, -12, w => workout(day(w), [lift('bench'), lift('row')]));
  const after = weekly(-1, 0, w => workout(day(w), [lift('row')]));
  // On sale: weeks -13 to -11 before the break and -2 to 0 after it. The bench appears first in the last three.
  const first = build([...before, ...after], { firstWeek: day(-13), now: `${day(-1, 3)}T09:00:00Z` });
  assert.deepEqual(first.exFiles.map(i => [i.exercise.id, i.moment]), [['bench', 45]]);
});

// ---- 20 weeks in a row ----

// Repeatable random numbers.
const random = seed => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

// 45 weeks of training that swaps part of its exercises every 4 weeks.
function career(seed) {
  const next = random(seed);
  const pool = templates.map(t => t.id);
  let active = [];
  return weekly(-45, 0, w => {
    if (w % 4 === 0 || !active.length) active = pool.filter(() => next() < 0.5);
    return [0, 1, 3, 5].filter(() => next() < 0.9).map(d => {
      const today = active.filter(() => next() < 0.6);
      return workout(day(w, d), (today.length ? today : ['row']).map(id =>
        lift(id, sets(1 + Math.floor(next() * 4), 20 + Math.floor((w + 45) / 6) * 2.5, 6 + Math.floor(next() * 6)))),
      { time: `${10 + Math.floor(next() * 9)}:15`, minutes: 40 + Math.floor(next() * 60) });
    });
  });
}

for (const seed of [1, 7, 42, 99, 2031]) {
  test(`20 weeks in a row (seed ${seed})`, () => {
    const workouts = career(seed);
    const firstWeek = day(-19);
    const issue = w => buildEdition({ workouts, templates, timeZone, firstWeek, now: `${day(w + 1)}T09:00:00Z` });
    const editions = Array.from({ length: 20 }, (_, i) => issue(i - 19));
    assert.ok(editions.every(e => e.status === 'edition'));

    // The first ex is the one nobody has trained for the longest time, unless a cousin replaced it.
    const closing = fromISO(day(-19, 6));
    const sessions = id => workouts.map(w => [fromISO(w.start_time.slice(0, 10)), w.exercises.some(e => e.exercise_template_id === id)])
      .filter(([d, has]) => has && d <= closing).map(([d]) => d);
    const [first] = editions[0].exFiles;
    assert.equal(first.kind, 'ex');
    for (const { id } of templates) {
      const days = sessions(id);
      if (days.length >= 4 && closing - days.at(-1) >= 90) assert.ok(first.days >= closing - days.at(-1));
    }

    editions.forEach((edition, i) => {
      const names = edition.exFiles.map(e => e.exercise.id);
      const before = i ? editions[i - 1].exFiles.map(e => e.exercise.id) : [];
      assert.ok(names.length <= 2);
      // Returning is the only reason to appear twice in a row.
      assert.ok(!edition.exFiles.some(e => e.kind !== 'back' && before.includes(e.exercise.id)), 'an ex appears in two editions in a row');
      assert.equal(new Set(edition.exFiles.map(e => baseName(e.exercise.title))).size, names.length, 'both screens share an exercise');
      if (edition.report.mostWanted) assert.ok(!names.includes(edition.report.mostWanted.id));

      assert.ok(edition.news.length >= 1 && edition.news.length <= 5);
      assert.equal(new Set(ids(edition.news)).size, edition.news.length);
      const recent = new Set(editions.slice(Math.max(0, i - 4), i).flatMap(e => ids(e.news)));
      const repeated = ids(edition.news).filter(id => !['quiet-week', 'legs-missing'].includes(id) && recent.has(id));
      if (edition.news.length > 3) assert.deepEqual(repeated, []);
    });

    // The simulation must exercise the rules, not pass because nothing happened.
    assert.ok(editions.filter(e => e.exFiles.length).length >= 10);
    assert.ok(new Set(editions.flatMap(e => ids(e.news))).size >= 5);
    assert.deepEqual(issue(0), editions.at(-1)); // same history and first week, same edition
  });
}
