import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromISO, localDay, localMinute, mondayOf, toISO } from '../public/engine/dates.js';
import { factsAt, readHistory, setsByMuscle, setsIn, tonnesIn, unitOf } from '../public/engine/history.js';
import { MONDAY, day, lift, set, sets, templates, timeZone, workout } from './helpers.js';

const facts = (workouts, zone = timeZone) => factsAt(readHistory(workouts, templates, zone), fromISO(MONDAY));

test('weeks run from Monday to Sunday', () => {
  assert.equal(toISO(mondayOf(fromISO('2031-06-08'))), '2031-06-02');
  assert.equal(toISO(mondayOf(fromISO('2031-06-09'))), '2031-06-09');
  assert.equal(toISO(mondayOf(fromISO('1969-12-31'))), '1969-12-29');
});

test('days and minutes use the reader\'s time zone, also across daylight saving', () => {
  assert.equal(toISO(localDay('2031-06-09T05:30:00Z', 'America/Mazatlan')), '2031-06-08');
  assert.equal(localMinute('2031-06-09T00:05:00Z', 'UTC'), 5);
  assert.equal(localMinute('2031-01-10T17:00:00Z', 'America/New_York'), 12 * 60);
  assert.equal(localMinute('2031-07-10T17:00:00Z', 'America/New_York'), 13 * 60);
});

test('the week closes on Sunday night in local time', () => {
  const late = workout('2031-06-09', [lift('bench')], { time: '05:30' });
  assert.equal(facts([late], 'America/Mazatlan').week.length, 1);
  assert.equal(facts([late]).week.length, 0);
});

test('warm-up sets are not working sets', () => {
  const { week, lifts } = facts([workout(day(0), [
    lift('bench', [set(100, 5, { type: 'warmup' }), set(60, 8), set(60, 7, { type: 'failure' }), set(50, 9, { type: 'dropset' })])
  ])]);
  assert.equal(setsIn(week), 3);
  assert.equal(week[0].warmups, 1);
  assert.equal(lifts.get('bench').sessions[0].weight, 60);
});

test('an exercise logged twice in one workout is one session', () => {
  const { lifts, week } = facts([workout(day(0), [lift('bench'), lift('curl'), lift('bench')])]);
  assert.equal(lifts.get('bench').sessions.length, 1);
  assert.equal(week[0].entries.length, 2);
  assert.equal(week[0].last.id, 'bench');
});

test('assisted lifts and bands do not add tonnes', () => {
  const { week } = facts([workout(day(0), [
    lift('bench', sets(2, 50, 10)), lift('dip', sets(2, 30, 10)), lift('pullapart', sets(2, 20, 10))
  ])]);
  assert.equal(tonnesIn(week), 1);
});

test('cables are told apart from machines by title and unknown equipment is "other"', () => {
  const { lifts } = facts([workout(day(0), [lift('pushdown'), lift('legcurl'), { ...lift('ghost'), title: 'My Own Thing' }])]);
  assert.equal(lifts.get('pushdown').equipment, 'cable');
  assert.equal(lifts.get('legcurl').equipment, 'machine');
  assert.deepEqual([lifts.get('ghost').title, lifts.get('ghost').equipment, lifts.get('ghost').muscle], ['My Own Thing', 'other', 'other']);
});

test('a lift counts by reps when it never had weight, and bands always do', () => {
  const { lifts } = facts([workout(day(0), [lift('situp', sets(2, null, 20)), lift('pullapart', sets(2, 15, 12)), lift('bench')])]);
  assert.deepEqual(['situp', 'pullapart', 'bench'].map(id => lifts.get(id).byReps), [true, true, false]);
});

test('a record needs 3 earlier sessions and must beat all of them', () => {
  const weights = list => facts(list.map((kg, i) => workout(day(i - list.length + 1), [lift('bench', sets(3, kg, 8))]))).records;
  assert.equal(weights([50, 50, 55]).length, 0);
  assert.equal(weights([50, 60, 50, 60]).length, 0);
  assert.equal(weights([50, 60, 50, 60.01]).length, 0); // pound to kilo rounding
  const [record] = weights([50, 60, 50, 62.5]);
  assert.deepEqual([record.gain, record.gap], [2.5, 7]);
});

test('assisted lifts and bands never set records', () => {
  const list = [10, 10, 10, 20].map((kg, i) => workout(day(i - 3), [lift('dip', sets(3, kg, 8)), lift('pullapart', sets(3, kg, 8))]));
  assert.equal(facts(list).records.length, 0);
});

test('muscles are ranked by sets, without cardio', () => {
  const { week } = facts([workout(day(0), [lift('bike', sets(9, null, null)), lift('curl', sets(2, 10, 10)), lift('row', sets(4, 40, 8))])]);
  assert.deepEqual(setsByMuscle(week), [{ muscle: 'upper_back', sets: 4 }, { muscle: 'biceps', sets: 2 }]);
});

test('the unit of each exercise is the one that makes its weights round', () => {
  const LB = 0.45359237, of = kg => unitOf([{ weight: kg }]);
  for (let lb = 2.5; lb <= 600; lb += 2.5) {
    for (const kg of [lb * LB, Number((lb * LB).toFixed(2))]) assert.notEqual(of(kg), 'kg', `${lb} lb`);
  }
  for (let kg = 1.25; kg <= 300; kg += 1.25) assert.notEqual(of(kg), 'lb', `${kg} kg`);
  assert.deepEqual([of(45 * LB), of(20.41), of(20), of(22), of(0)], ['lb', 'lb', 'kg', null, null]);
});

test('two exercises keep different units, and the latest weight wins', () => {
  const { lifts } = facts([
    workout(day(-1), [lift('bench', [set(20, 8)]), lift('legcurl', [set(20, 8)]), lift('curl', [set(22, 8)])]),
    workout(day(0), [lift('bench', [set(22, 8)]), lift('legcurl', [set(20.41, 8)])])
  ]);
  assert.deepEqual(['bench', 'legcurl', 'curl'].map(id => lifts.get(id).unit), ['kg', 'lb', null]);
});
