import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromISO } from '../public/engine/dates.js';
import { factsAt, readHistory } from '../public/engine/history.js';
import { findNews, ORDER, RECORDS } from '../public/engine/news.js';
import { templates, timeZone, set, sets, lift, workout, MONDAY, day } from './helpers.js';

const news = (workouts, zone = timeZone) => findNews(factsAt(readHistory(workouts, templates, zone), fromISO(MONDAY)));
const of = (id, workouts, zone) => news(workouts, zone).filter(item => item.id === id);
const one = (id, workouts, zone) => {
  const found = of(id, workouts, zone);
  assert.equal(found.length, 1, `${id}: ${found.length} items`);
  return found[0];
};
const none = (id, workouts, zone) => assert.deepEqual(of(id, workouts, zone), []);

const ref = id => {
  const { title, equipment } = templates.find(t => t.id === id);
  return { id, title, equipment: id === 'pushdown' ? 'cable' : equipment };
};
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
// One workout per week, `weeks` being offsets from the edition's week.
const weekly = (weeks, exercises, options) => weeks.map(w => workout(day(w), exercises(w), options));
const solo = (id, weight, reps = 8) => () => [lift(id, sets(1, weight, reps))];
// `count` workouts before the edition's week, two a week.
const before = (count, exercises = [lift('bench')], options) =>
  Array.from({ length: count }, (_, i) => workout(day(-1 - Math.floor(i / 2), i % 2 * 2), exercises, options));
const bench = [lift('bench')];

test('ORDER has the 27 ids and contains the record ids', () => {
  assert.equal(new Set(ORDER).size, 27);
  assert.ok(RECORDS.every(id => ORDER.includes(id)));
});

test('an empty history has no news', () => assert.deepEqual(news([]), []));

test('news come sorted by ORDER', () => {
  const ids = news([...before(20), workout(day(0), bench, { minutes: 120 })]).map(n => n.id);
  assert.ok(ids.length > 1);
  assert.deepEqual(ids, [...ids].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)));
});

// Records

const base = (id = 'bench', weight = 40) => weekly([-3, -2, -1], solo(id, weight));
const record = (id, weight, date = day(0)) => workout(date, [lift(id, sets(1, weight, 5))]);

test('pr: beats everything before, biggest ratio first', () => {
  const history = [...base(), ...base('row', 20), record('bench', 45), record('row', 25)];
  assert.deepEqual(of('pr', history), [
    { id: 'pr', exercise: ref('row'), gain: 5 },
    { id: 'pr', exercise: ref('bench'), gain: 5 }
  ]);
});

test('pr: not for a tie, two previous sessions or an older week', () => {
  none('pr', [...base(), record('bench', 40)]);
  none('pr', [...base().slice(1), record('bench', 45)]);
  none('pr', [...weekly([-4, -3, -2], solo('bench', 40)), record('bench', 45, day(-1, 6))]);
});

test('pr: two records of one exercise give one item, the last', () => {
  assert.equal(one('pr', [...base(), record('bench', 45), record('bench', 47, day(0, 3))]).gain, 2);
});

test('records never count for assisted lifts or resistance bands', () => {
  none('pr', [...base('dip'), record('dip', 60)]);
  none('pr', [...base('pullapart', 10), record('pullapart', 30)]);
});

test('tiny-pr: 1.3 kg or less, smallest first', () => {
  const history = [...base('bench', 20), ...base('row', 20), record('bench', 21.3), record('row', 20.5)];
  assert.deepEqual(of('tiny-pr', history).map(n => [n.exercise.id, Math.round(n.gain * 10) / 10]), [['row', 0.5], ['bench', 1.3]]);
  none('tiny-pr', [...base('bench', 20), record('bench', 21.4)]);
});

test('comeback-pr: a record after 21 days or more', () => {
  const history = [...weekly([-6, -5, -4], solo('bench', 40)), record('bench', 45, day(0, 2))];
  assert.deepEqual(one('comeback-pr', history), { id: 'comeback-pr', exercise: ref('bench'), gain: 5, days: 30 });
  assert.equal(one('comeback-pr', [...weekly([-5, -4, -3], solo('bench', 40)), record('bench', 45)]).days, 21);
});

test('comeback-pr: not after 20 days', () => {
  none('comeback-pr', [...weekly([-5, -4], solo('bench', 40)), record('bench', 40, day(-3, 1)), record('bench', 45)]);
});

test('comeback-pr: the longest absence goes first', () => {
  const history = [
    ...weekly([-6, -5, -4], solo('bench', 40)), ...weekly([-9, -8, -7], solo('row', 40)),
    record('bench', 45), record('row', 45)
  ];
  assert.deepEqual(of('comeback-pr', history).map(n => n.exercise.id), ['row', 'bench']);
});

const three = ['bench', 'row', 'press'];
const threeBase = three.flatMap(id => weekly([-8, -7, -6], solo(id, 40)));

test('pr-month: 3 records in 28 days', () => {
  const history = [...threeBase, record('bench', 45, day(-3)), record('row', 45, day(-2)), record('press', 45)];
  assert.deepEqual(one('pr-month', history), { id: 'pr-month', records: 3 });
});

test('pr-month: not when one of the three is 28 days old', () => {
  none('pr-month', [...threeBase, record('bench', 45, day(-4, 6)), record('row', 45, day(-2)), record('press', 45)]);
});

const floodWeeks = weeks => weeks.flatMap(w => ['curl', 'shrug'].map(id => workout(day(w, 1), [lift(id)])));
const flood = [...threeBase, ...floodWeeks(range(-5, -1)), ...three.map(id => record(id, 45))];

test('pr-flood: 3 records in a week, more than any of the 8 before', () => {
  assert.deepEqual(one('pr-flood', flood), { id: 'pr-flood', records: 3 });
});

test('pr-flood: not when an earlier week had as many, nor with 2', () => {
  const earlier = three.map(id => record(id, 42, day(-1)));
  none('pr-flood', [...flood, ...earlier]);
  none('pr-flood', flood.slice(0, -1));
});

test('pr-flood: needs workouts in 6 of the 8 previous weeks', () => {
  const sparse = [...threeBase, ...floodWeeks(range(-2, -1)), ...three.map(id => record(id, 45))];
  none('pr-flood', sparse); // 5 of 8
  one('pr-flood', [...sparse, ...floodWeeks([-3])]);
});

// Same weight

const sameWeek = (weeks, weight = 60, id = 'bench') => weekly(range(1 - weeks, 0), solo(id, weight));

test('same-weight-5: five weeks at one top weight', () => {
  assert.deepEqual(one('same-weight-5', sameWeek(5)),
    { id: 'same-weight-5', exercise: ref('bench'), weeks: 5, weight: 60 });
  assert.equal(one('same-weight-5', sameWeek(7)).weeks, 7);
});

test('same-weight-5: not for 4 weeks, a gap, another weight or an idle edition week', () => {
  none('same-weight-5', sameWeek(4));
  none('same-weight-5', sameWeek(6).filter((_, i) => i !== 2));
  none('same-weight-5', [...weekly([-4], solo('bench', 57.5)), ...sameWeek(4)]);
  none('same-weight-5', weekly(range(-5, -1), solo('bench', 60)));
});

test('same-weight-8: eight weeks or more, replacing the 5 version', () => {
  assert.equal(one('same-weight-8', sameWeek(8)).weeks, 8);
  none('same-weight-5', sameWeek(8));
  none('same-weight-8', sameWeek(7));
});

test('same-weight: up to 2 more reps at that weight in the last 28 days, not 3', () => {
  const history = sameWeek(5);
  const more = reps => [...history, workout(day(-3, 2), [lift('bench', sets(1, 60, reps))])];
  one('same-weight-5', more(10));
  none('same-weight-5', more(11));
  // It counts from the week in which the reps stopped growing.
  assert.equal(one('same-weight-5', [...weekly([-7, -6, -5], solo('bench', 60, 4)), ...history]).weeks, 5);
  // Extra reps with a lighter weight do not count.
  one('same-weight-5', [...history, workout(day(-3, 2), [lift('bench', sets(1, 50, 15))])]);
});

// Top weight of each week, the last one being the edition's.
const loads = list => list.map((w, i) => workout(day(i + 1 - list.length), solo('bench', w)()));

test('same-weight: it may go away and come back', () => {
  assert.deepEqual(one('same-weight-5', loads([60, 62.5, 65, 60, 60])),
    { id: 'same-weight-5', exercise: ref('bench'), weeks: 5, weight: 60, loads: [60, 62.5, 65, 60, 60] });
  assert.equal(one('same-weight-8', loads([60, 60, 60, 62.5, 60, 55, 60, 60])).weeks, 8);
});

test('same-weight: not when it came back only this week, was away for longer or never was there before', () => {
  none('same-weight-5', loads([60, 60, 60, 60, 62.5, 60]));
  none('same-weight-5', loads([60, 62.5, 62.5, 65, 65, 60, 60]));
  none('same-weight-5', loads([50, 52.5, 55, 57.5, 60, 60]));
});

test('same-weight: assisted lifts never count', () => {
  assert.deepEqual(news(sameWeek(8, 30, 'dip')).filter(n => n.id.startsWith('same-weight')), []);
});

test('same-weight: warm-up sets are not the top weight', () => {
  const history = weekly(range(-4, 0), w => [lift('bench', [set(80 + w, 3, { type: 'warmup' }), set(60, 8)])]);
  assert.equal(one('same-weight-5', history).weight, 60);
});

test('same-weight: lifts without weight and resistance bands never count', () => {
  for (const history of [sameWeek(8, null, 'situp'), sameWeek(8, 15, 'pullapart')]) {
    assert.deepEqual(news(history).filter(n => n.id.startsWith('same-weight')), []);
  }
});

test('same-weight: longest streak first, then most sessions, then id', () => {
  const history = [
    ...sameWeek(5, 60, 'row'), ...sameWeek(5, 60, 'bench'), ...sameWeek(6, 60, 'press'),
    ...sameWeek(5, 60, 'squat'), workout(day(0, 2), [lift('squat', sets(1, 60, 8))])
  ];
  assert.deepEqual(of('same-weight-5', history).map(n => n.exercise.id), ['press', 'squat', 'bench', 'row']);
});

// Legs

const legs = weeks => weekly(weeks, () => [lift('squat')]);
const upper = weeks => weekly(weeks, () => bench);

test('legs-missing: three weeks without legs', () => {
  assert.deepEqual(one('legs-missing', [...legs(range(-6, -3)), ...upper([0])]), { id: 'legs-missing', weeks: 3 });
});

test('legs-missing: not for 2 weeks, 3 leg sessions or no other training', () => {
  none('legs-missing', [...legs(range(-5, -2)), ...upper([0])]);
  none('legs-missing', [...legs(range(-5, -3)), ...upper([0])]);
  none('legs-missing', legs(range(-6, -3)));
  none('legs-missing', [...legs(range(-6, -3)), ...upper([-1]), ...legs([0])]);
});

test('legs-missing: a warm-up set is not a leg session', () => {
  const warmupOnly = workout(day(0), [lift('squat', [set(40, 5, { type: 'warmup' })]), ...bench]);
  one('legs-missing', [...legs(range(-6, -3)), warmupOnly]);
});

// Last workout

test('long-workout: 90 to 240 minutes with 10 working sets or less', () => {
  const history = minutes => [workout(day(0), [lift('bench', [set(40, 5, { type: 'warmup' }), ...sets(10, 40, 5)])], { minutes })];
  assert.deepEqual(one('long-workout', history(90)), { id: 'long-workout', sets: 10, minutes: 90 });
  one('long-workout', history(240));
  none('long-workout', history(89));
  none('long-workout', history(241));
  none('long-workout', [workout(day(0), [lift('bench', sets(11, 40, 5))], { minutes: 90 })]);
});

const last = (options, exercises = bench, weekday = 0) => workout(day(0, weekday), exercises, options);

test('longest-workout: longer than each of the previous 20', () => {
  assert.deepEqual(one('longest-workout', [...before(20), last({ minutes: 61 })]), { id: 'longest-workout', minutes: 61 });
  none('longest-workout', [...before(20), last({ minutes: 60 })]);
  none('longest-workout', [...before(19), last({ minutes: 61 })]);
});

test('longest-workout: over 240 minutes is ignored but still counts towards the 20', () => {
  const forgotten = workout(day(-1, 4), bench, { minutes: 600 });
  one('longest-workout', [...before(19), forgotten, last({ minutes: 240 })]);
  none('longest-workout', [...before(20), last({ minutes: 241 })]);
});

const names = ['bench', 'benchdb', 'curl', 'curlbb', 'pushdown', 'squat', 'legcurl', 'press', 'raise', 'row'];
const lifts = (ids, count = 1) => ids.map(id => lift(id, sets(count, 40, 10)));

test('many-exercises: 5 or more new exercises, done once 2 to 6 weeks ago and never again', () => {
  const flings = names.slice(5), steady = week => workout(day(week), bench);
  const history = [...range(-9, -1).map(steady), last()];
  const tried = (when, ids = flings) => [...history, workout(when, lifts(ids))];
  assert.deepEqual(one('many-exercises', tried(day(-3, 1))), { id: 'many-exercises', count: 5 });
  one('many-exercises', tried(day(-2, 6))); // 14 days before the edition closes
  none('many-exercises', tried(day(-1, 0)));
  one('many-exercises', tried(day(-5, 0)));
  none('many-exercises', tried(day(-6, 6)));
  none('many-exercises', tried(day(-3, 1), flings.slice(1)));
  none('many-exercises', [...tried(day(-3, 1)), workout(day(0, 3), lifts(flings.slice(0, 1)))]); // one got a second date
  none('many-exercises', [...tried(day(-3, 1)), workout(day(-9, 1), lifts(flings.slice(0, 1)))]); // one was not new
  none('many-exercises', tried(day(-3, 1)).filter(w => w.start_time.slice(0, 10) < MONDAY)); // no workout this week
  none('many-exercises', tried(day(-3, 1)).filter(w => w.start_time.slice(0, 10) >= day(-7))); // short history
});

test('muscle-overload: every muscle with 12 sets, most first', () => {
  const history = [last({}, [lift('bench', sets(12, 40, 5)), lift('curl', sets(13, 10, 5))])];
  assert.deepEqual(of('muscle-overload', history), [
    { id: 'muscle-overload', muscle: 'biceps', sets: 13 },
    { id: 'muscle-overload', muscle: 'chest', sets: 12 }
  ]);
  none('muscle-overload', [last({}, [lift('bench', [set(40, 5, { type: 'warmup' }), ...sets(11, 40, 5)])])]);
});

test('one-set: five exercises with one working set each', () => {
  const five = names.slice(0, 5);
  assert.deepEqual(one('one-set', [last({}, lifts(five))]), { id: 'one-set' });
  none('one-set', [last({}, lifts(names.slice(0, 4)))]);
  none('one-set', [last({}, [...lifts(five), ...lifts(['row'], 2)])]);
});

test('warmup-headliner: more warm-ups than working sets', () => {
  const history = warmups => [last({}, [lift('bench', [...sets(warmups, 20, 5, { type: 'warmup' }), ...sets(3, 40, 5)])])];
  assert.deepEqual(one('warmup-headliner', history(4)), { id: 'warmup-headliner', warmups: 4, sets: 3 });
  none('warmup-headliner', history(3));
});

const at = (week, weekday, time) => workout(day(week, weekday), bench, { time });

test('same-time: the last 4 starts within 10 minutes', () => {
  const history = time => [at(-2, 0, '07:00'), at(-1, 0, '07:04'), at(-1, 2, '07:08'), at(0, 0, time)];
  assert.deepEqual(one('same-time', history('07:10')), { id: 'same-time', minute: 430 });
  none('same-time', history('07:11'));
  none('same-time', history('07:10').slice(1));
});

test('same-time: handles midnight', () => {
  const history = time => [at(-2, 0, '23:58'), at(-1, 0, '00:04'), at(-1, 2, '23:59'), at(0, 0, time)];
  assert.equal(one('same-time', history('00:08')).minute, 8);
  none('same-time', history('00:09'));
});

const closer = (ids = ['bench', 'row', 'curl']) => lifts(ids);

test('picked-last: the same closing exercise 4 workouts in a row', () => {
  const history = count => weekly(range(1 - count, 0), () => closer());
  assert.deepEqual(one('picked-last', history(4)), { id: 'picked-last', exercise: ref('curl'), workouts: 4 });
  assert.equal(one('picked-last', history(5)).workouts, 5);
  none('picked-last', history(3));
  none('picked-last', [...history(4).slice(0, 3), last({}, closer(['bench', 'curl']))]);
  none('picked-last', [...history(4).slice(0, 3), last({}, closer(['bench', 'curl', 'row']))]);
  none('picked-last', [...history(4).slice(1), workout(day(-3, 2), closer()), workout(day(-1, 2), closer(['row', 'curl']))]);
});

test('last-workout stories need a workout in the edition week', () => {
  const rich = [lift('bench', [...sets(2, 20, 5, { type: 'warmup' }), set(40, 5)]), ...lifts(names.slice(1))];
  rich[0].sets.push(...sets(10, 20, 5, { type: 'warmup' }));
  const earlier = [...before(20).map(w => workout(day(-2), closer())), workout(day(-1, 4), rich, { minutes: 150 })];
  const ids = ['long-workout', 'longest-workout', 'warmup-headliner', 'one-set', 'same-time'];
  const shifted = earlier.slice(0, -1).concat(workout(day(0), rich, { minutes: 150 }));
  for (const id of ids) {
    none(id, earlier);
    one(id, shifted);
  }
  const overload = [lift('bench', sets(12, 40, 5))];
  none('muscle-overload', [workout(day(-1, 6), overload)]);
  none('picked-last', weekly(range(-4, -1), () => closer()));
});

test('the time zone decides which week a workout belongs to', () => {
  const warm = [lift('bench', [...sets(2, 20, 5, { type: 'warmup' }), set(40, 5)])];
  const mondayNight = [workout(MONDAY, warm, { time: '03:00' })];
  one('warmup-headliner', mondayNight);
  none('warmup-headliner', mondayNight, 'America/Mexico_City');
  const sundayEvening = [workout(day(-1, 6), warm, { time: '20:00' })];
  none('warmup-headliner', sundayEvening);
  one('warmup-headliner', sundayEvening, 'Asia/Tokyo');
});

// Effort

const repSets = (same, other) => [workout(day(-1), [lift('bench', sets(same, 40, 9))]), last({}, [lift('row', sets(other, 40, 7))])];

test('same-reps: 80% of at least 20 sets', () => {
  assert.deepEqual(one('same-reps', repSets(16, 4)), { id: 'same-reps', reps: 9 });
  none('same-reps', repSets(15, 5));
  none('same-reps', repSets(19, 0));
});

test('same-reps: warm-ups, zero reps and sets 14 days old do not count', () => {
  const extra = [workout(day(-2, 6), [lift('bench', sets(20, 40, 3))]),
    last({}, [lift('bench', [...sets(20, 40, 3, { type: 'warmup' }), ...sets(20, 40, 0)])], 1)];
  one('same-reps', [...repSets(16, 4), ...extra]);
});

const rpe = (hard, easy) => [last({}, [lift('bench', [
  ...sets(hard, 40, 5, { rpe: 10 }), ...sets(easy, 40, 5, { rpe: 9.5 }), ...sets(5, 40, 5),
  ...sets(5, 40, 5, { rpe: 6, type: 'warmup' })
])])];

test('max-rpe: 80% of at least 10 rated sets are 10', () => {
  assert.deepEqual(one('max-rpe', rpe(8, 2)), { id: 'max-rpe' });
  none('max-rpe', rpe(7, 3));
  none('max-rpe', rpe(9, 0));
});

// Pairs and habits

const pair = (a, b, group = 0) => [lift(a, sets(2, 40, 10), { superset_id: group }), lift(b, sets(2, 40, 10), { superset_id: group })];

test('superset: the same pair in 3 workouts of 28 days, most frequent first', () => {
  const history = [
    ...weekly([-2, -1, 0], () => pair('row', 'curl')),
    ...weekly([-3, -2, -1, 0], () => pair('press', 'bench', 1))
  ];
  assert.deepEqual(of('superset', history), [
    { id: 'superset', exercises: [ref('bench'), ref('press')] },
    { id: 'superset', exercises: [ref('curl'), ref('row')] }
  ]);
});

test('superset: not twice, not 28 days old, not in different groups', () => {
  none('superset', weekly([-1, 0], () => pair('row', 'curl')));
  none('superset', [workout(day(-4, 6), pair('row', 'curl')), ...weekly([-1, 0], () => pair('row', 'curl'))]);
  none('superset', weekly([-2, -1, 0], () => [...pair('row', 'bench'), ...pair('curl', 'press', 1)]).map(w =>
    ({ ...w, exercises: [w.exercises[0], w.exercises[2]] })));
});

// `count` sessions of an exercise inside the 28-day block `back` (0 is the latest).
const month = (back, id, count) => range(0, count - 1).map(i => workout(day(-4 * back - 3 + i % 4, Math.floor(i / 4)), [lift(id)]));

test('favorite: strictly first this block and the one before, 6 sessions or more', () => {
  const history = [...month(0, 'pushdown', 6), ...month(0, 'row', 5), ...month(1, 'pushdown', 2), ...month(1, 'row', 1)];
  assert.deepEqual(one('favorite', history), { id: 'favorite', exercise: ref('pushdown'), sessions: 6, months: 2 });
  assert.equal(one('favorite', [...history, ...month(2, 'pushdown', 1), ...month(4, 'pushdown', 1)]).months, 3);
});

test('favorite: not with 5 sessions, a tie or a new leader', () => {
  none('favorite', [...month(0, 'pushdown', 5), ...month(1, 'pushdown', 2)]);
  none('favorite', [...month(0, 'pushdown', 6), ...month(0, 'row', 6), ...month(1, 'pushdown', 2)]);
  none('favorite', [...month(0, 'pushdown', 6), ...month(1, 'pushdown', 2), ...month(1, 'row', 2)]);
  none('favorite', month(0, 'pushdown', 6));
});

const volume = (current, previous = range(1, 6)) => [
  ...previous.map(b => workout(day(-4 * b), [lift('squat', sets(1, 100, 10))])),
  workout(day(0), [lift('squat', [...sets(1, 100, current), ...sets(1, 100, 50, { type: 'warmup' })]),
    lift('dip', sets(5, 100, 10)), lift('pullapart', sets(5, 100, 10))])
];

test('tonnage: more than each of the 6 blocks of 28 days before', () => {
  assert.deepEqual(one('tonnage', volume(11)), { id: 'tonnage', tonnes: 1.1 });
  none('tonnage', volume(10));
  none('tonnage', volume(11, range(1, 5)));
});

// Weeks

test('streak: weeks in a row, only at the listed lengths', () => {
  const history = weeks => upper(range(1 - weeks, 0));
  assert.deepEqual(one('streak', history(8)), { id: 'streak', weeks: 8 });
  assert.equal(one('streak', history(12)).weeks, 12);
  none('streak', history(7));
  none('streak', history(9));
  none('streak', upper(range(-8, -1)));
});

const eight = (exercises = () => bench, options = () => ({}), weeks = range(-8, -1), days = [0, 2]) =>
  weeks.flatMap(w => days.map(d => workout(day(w, d), exercises(w), options(w))));
const now = (days, exercises = bench, options) => days.map(d => workout(day(0, d), exercises, options));

test('shorter-week: shorter than each of the 8 weeks before', () => {
  assert.deepEqual(one('shorter-week', [...eight(), ...now([0, 2], bench, { minutes: 41 })]), { id: 'shorter-week', minutes: 41 });
  none('shorter-week', [...eight(), ...now([0, 2])]);
  none('shorter-week', [...eight(), ...now([0], bench, { minutes: 40 })]);
});

test('shorter-week: needs 6 of the 8 weeks and ignores forgotten timers', () => {
  const short = now([0, 2], bench, { minutes: 40 });
  one('shorter-week', [...eight(undefined, undefined, range(-6, -1)), ...short]);
  none('shorter-week', [...eight(undefined, undefined, range(-5, -1)), ...short]);
  one('shorter-week', [...eight(), ...short, ...now([4], bench, { minutes: 300 })]);
  none('shorter-week', [...eight(), ...now([0], bench, { minutes: 40 }), ...now([2], bench, { minutes: 300 })]);
});

test('fewer-days: half the usual or less, but at least one', () => {
  const four = weeks => eight(undefined, undefined, weeks, [0, 1, 2, 3]);
  assert.deepEqual(one('fewer-days', [...four(), ...now([0, 2])]), { id: 'fewer-days', workouts: 2, usual: 4 });
  none('fewer-days', [...four(), ...now([0, 2, 4])]);
  none('fewer-days', four());
  none('fewer-days', [...four(range(-5, -1)), ...now([0])]);
  none('fewer-days', [...eight(), ...now([0])]); // usual 2
});

test('fewer-days: a median between two values takes the lower one', () => {
  // Counts 3,3,3,3,6,6,6,6: the median is 4.5, so the usual is 3.
  const history = [...eight(undefined, undefined, range(-8, -5), [0, 1, 2]),
    ...eight(undefined, undefined, range(-4, -1), [0, 1, 2, 3, 4, 5])];
  assert.equal(one('fewer-days', [...history, ...now([0])]).usual, 3);
  none('fewer-days', [...history, ...now([0, 1])]);
});

const old = () => eight(undefined, undefined, undefined, [0]);
const newOnes = ['row', 'curl', 'press', 'raise', 'shrug'];

test('new-lineup: 5 or more exercises not done in the 4 weeks before', () => {
  assert.deepEqual(one('new-lineup', [...old(), ...now([0], lifts(['bench', ...newOnes]))]),
    { id: 'new-lineup', fresh: 5, total: 6 });
  none('new-lineup', [...old(), ...now([0], lifts(['bench', ...newOnes.slice(1)]))]);
});

test('new-lineup: not when an earlier week brought as many', () => {
  const earlier = workout(day(-6, 3), lifts(['squat', 'legcurl', 'pulldown', 'situp', 'carry']));
  none('new-lineup', [...old(), earlier, ...now([0], lifts(newOnes))]);
});

const filler = count => range(1, count).map(i => workout(day(-20, i % 7), bench));

test('milestone-workout: 25, 50, 75, 100 and then every 50, reached this week', () => {
  for (const number of [25, 50, 75, 100, 150, 200]) {
    assert.deepEqual(one('milestone-workout', [...filler(number - 1), ...now([0])]), { id: 'milestone-workout', number });
  }
  none('milestone-workout', [...filler(23), ...now([0])]);
  none('milestone-workout', [...filler(124), ...now([0])]);
  none('milestone-workout', [...filler(25), ...now([0])]); // reached before this week
});

test('milestone-workout: two in one week give the highest', () => {
  const busy = range(1, 26).map(i => workout(day(0, i % 7), bench));
  assert.equal(one('milestone-workout', [...filler(24), ...busy]).number, 50);
});

test('busiest-week: more working sets than each of the 8 weeks before', () => {
  const history = count => [...old(), ...now([0], [lift('bench', [...sets(count, 40, 5), ...sets(5, 20, 5, { type: 'warmup' })])])];
  assert.deepEqual(one('busiest-week', history(4)), { id: 'busiest-week', sets: 4 });
  none('busiest-week', history(3));
  none('busiest-week', [...eight(undefined, undefined, range(-5, -1)), ...now([0, 1, 2])]);
});
