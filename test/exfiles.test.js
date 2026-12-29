import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromISO } from '../public/engine/dates.js';
import { factsAt, readHistory, baseName } from '../public/engine/history.js';
import { findExFiles } from '../public/engine/exfiles.js';
import { MONDAY, day, lift, sets, templates, timeZone, workout } from './helpers.js';

const none = { legsMissing: false, comebackPr: undefined };
const at = (workouts, week = 0, past = [], options = none) =>
  findExFiles(factsAt(readHistory(workouts, templates, timeZone), fromISO(MONDAY) + week * 7), past, options);

// One workout a week with this lift, from week `from` to week `to`, both included.
const weekly = (id, from, to, list) =>
  Array.from({ length: to - from + 1 }, (_, i) => workout(day(from + i, 0), [lift(id, list)]));
const seen = (id, character, moment, kind = 'ex') => ({ kind, character, moment, exercise: { id, title: id } });

test('an ex needs 21 days off and 4 sessions', () => {
  // Monday sessions: 3 weeks earlier is 27 days before the closing Sunday, 2 weeks is 20.
  assert.equal(at(weekly('curl', -6, -3)).items[0].exercise.id, 'curl');
  assert.equal(at(weekly('curl', -5, -2)).items.length, 0);
  assert.equal(at(weekly('curl', -5, -3)).items.length, 0);
});

test('character and moment come from the main muscle and the days off', () => {
  const show = (id, last) => { const { character, moment, days } = at(weekly(id, last - 3, last)).items[0]; return [character, moment, days]; };
  assert.deepEqual(show('curl', -3), ['arms', 21, 27]);
  assert.deepEqual(show('squat', -6), ['legs', 45, 48]);
  assert.deepEqual(show('bench', -13), ['chest', 90, 97]);
  assert.deepEqual(show('press', -26), ['shoulders', 180, 188]);
  assert.deepEqual(show('row', -52), ['others', 365, 370]);
});

test('the first ex is the one abandoned the longest', () => {
  assert.equal(at([...weekly('curl', -8, -4), ...weekly('bench', -20, -10), ...weekly('row', -15, -6)]).items[0].exercise.id, 'bench');
});

test('nobody repeats before 4 editions, unless they reached another moment', () => {
  const list = weekly('bench', -12, -4); // 34 days off
  assert.equal(at(list, 0, [[seen('bench', 'chest', 21)]]).items.length, 0);
  assert.equal(at(list, 0, [[seen('bench', 'chest', 21)], [], [], []]).items.length, 0);
  assert.equal(at(list, 0, [[seen('bench', 'chest', 21)], [], [], [], []]).items.length, 1);

  const later = weekly('bench', -12, -6); // 48 days off
  assert.equal(at(later, 0, [[seen('bench', 'chest', 21)]]).items.length, 0);
  assert.equal(at(later, 0, [[seen('bench', 'chest', 21)], []]).items.length, 1);
});

test('a text used in the last 4 editions waits if someone else can talk', () => {
  const list = [...weekly('curl', -12, -5), ...weekly('row', -10, -4)];
  assert.equal(at(list).items[0].exercise.id, 'curl');
  assert.equal(at(list, 0, [[seen('pushdown', 'arms', 21)]]).items[0].exercise.id, 'row');
  assert.equal(at(weekly('curl', -12, -5), 0, [[seen('pushdown', 'arms', 21)]]).items[0].exercise.id, 'curl');
});

test('when everybody appeared, the one who waited longest goes first', () => {
  const list = [...weekly('curl', -12, -5), ...weekly('row', -10, -4)];
  const past = [[seen('row', 'others', 21)], [seen('curl', 'arms', 21)], [], [], [], [], []];
  assert.equal(at(list, 0, past).items[0].exercise.id, 'row');
});

const replaced = [...weekly('curl', -12, -5), ...weekly('curlbb', -4, 0)];

test('a lift replaced by its cousin takes the second screen, once', () => {
  const { items } = at(replaced);
  assert.deepEqual(items.map(i => [i.kind, i.exercise.id, i.cousin.id, i.sessions]), [['cousin', 'curl', 'curlbb', 5]]);
  assert.equal(at(replaced, 0, [[seen('curl', 'arms', 21)]]).items.length, 0); // shown last week as an ex: waits
  const past = [items, [], [], []];
  assert.equal(at(replaced, 0, past).items.length, 0);
  assert.equal(at(replaced, 0, [...past, []]).items[0].kind, 'ex');
});

test('no cousin story with 3 sessions, with the same equipment or after 89 days', () => {
  assert.equal(at([...weekly('curl', -12, -5), ...weekly('curlbb', -2, 0)]).items[0].kind, 'ex');
  assert.equal(at([...weekly('curl', -20, -13), ...weekly('curlbb', -4, 0)]).items[0].kind, 'ex');
  const twins = templates.map(t => t.id === 'curlbb' ? { ...t, equipment: 'dumbbell' } : t);
  const facts = factsAt(readHistory(replaced, twins, timeZone), fromISO(MONDAY));
  assert.equal(findExFiles(facts, [], none).items[0].kind, 'ex');
});

test('both screens never share a name', () => {
  // The cable curl replaced the dumbbell curl, but the barbell curl is the oldest ex and has the same name.
  const titles = templates.map(t => t.id === 'pushdown' ? { ...t, title: 'Spider Curl (Cable)' } : t);
  const list = [...weekly('curlbb', -30, -20), ...weekly('curl', -12, -5), ...weekly('pushdown', -4, 0)];
  const { items } = findExFiles(factsAt(readHistory(list, titles, timeZone), fromISO(MONDAY)), [], none);
  assert.deepEqual(items.map(i => i.exercise.id), ['curlbb']);
});

test('a lift that comes back this week says so, with or without the same weight', () => {
  const back = kg => at([...weekly('press', -12, -7, sets(3, 40, 8)), workout(day(0, 2), [lift('press', sets(3, kg, 8))])]).items;
  assert.deepEqual(back(40).map(i => [i.kind, i.character, i.days, i.moment, i.sameLoad]), [['back', 'shoulders', 51, 45, true]]);
  assert.equal(back(35)[0].sameLoad, false);
  assert.equal(at([...weekly('press', -9, -7), workout(day(0, 2), [lift('press')])]).items.length, 0);
  assert.equal(at([...weekly('press', -12, -3), workout(day(0, 0), [lift('press')])]).items.length, 1);
  assert.equal(at([...weekly('press', -12, -2), workout(day(0, 0), [lift('press')])]).items.length, 0);
});

test('the return is dropped after comeback-pr or a recent return of that character, not after last edition', () => {
  const list = [...weekly('press', -12, -7), workout(day(0, 2), [lift('press')])];
  assert.equal(at(list, 0, [], { ...none, comebackPr: 'press' }).items.length, 0);
  assert.equal(at(list, 0, [[seen('raise', 'shoulders', 21, 'back')], [], [], []]).items.length, 0);
  assert.equal(at(list, 0, [[seen('raise', 'shoulders', 21, 'back')], [], [], [], []]).items.length, 1);
  assert.equal(at(list, 0, [[seen('press', 'shoulders', 45)]]).items[0].kind, 'back');
});

test('leg exes stay quiet while legs are missing', () => {
  const list = [...weekly('squat', -20, -10), ...weekly('row', -12, -5)];
  assert.equal(at(list).items[0].exercise.id, 'squat');
  assert.equal(at(list, 0, [], { ...none, legsMissing: true }).items[0].exercise.id, 'row');
});

test('Most Wanted is the next one in line, never the one just shown', () => {
  const list = [...weekly('squat', -20, -10), ...weekly('row', -12, -5)];
  assert.equal(at(list).mostWanted.id, 'row');
  assert.ok(at(list).mostWanted.days > 0);
  assert.equal(at(weekly('row', -12, -5)).mostWanted, null);
});

test('names are compared up to the parenthesis', () => {
  assert.equal(baseName('Spider Curl (Dumbbell)'), baseName('spider curl (Cable)'));
});
