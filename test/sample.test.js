import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { buildEdition } from '../public/engine/edition.js';
import { exText, newsText } from '../public/engine/texts.js';
import { sample } from '../public/app/sample.js';

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

// Local [year, month index, day]: each weekday, a year change and the days around DST changes.
const DATES = [
  ...[1, 2, 3, 4, 5, 6, 7].map(d => [2031, 8, d]),
  [2026, 11, 28], [2026, 11, 31], [2027, 0, 1], [2027, 0, 3], [2027, 0, 4], [2027, 1, 16],
  [2027, 2, 13], [2027, 2, 14], [2027, 2, 15], [2027, 2, 29], [2027, 3, 4], [2027, 3, 5],
  [2027, 8, 27], [2027, 9, 4], [2027, 9, 31], [2027, 10, 7], [2027, 10, 8]
];

function check(now) {
  const { workouts, templates } = sample(now);
  const edition = buildEdition({ workouts, templates, now, timeZone });
  const where = `${timeZone} ${now}`;

  assert.equal(edition.status, 'edition', where);
  assert.deepEqual(edition.opening, { days: [true, false, true, false, true, true, false], workouts: 4 }, where);
  assert.deepEqual(edition.news.map(n => n.id), ['milestone-workout', 'same-weight-5'], where);
  const [milestone, stall] = edition.news;
  assert.equal(milestone.number, 50, where);
  assert.deepEqual([stall.weeks, stall.weight, stall.byReps, stall.exercise.title], [5, 60, false, 'Bench Press (Barbell)'], where);

  assert.equal(edition.exFiles.length, 1, where);
  const [ex] = edition.exFiles;
  assert.deepEqual([ex.kind, ex.character, ex.moment, ex.exercise.title], ['ex', 'arms', 45, 'Bicep Curl (Dumbbell)'], where);
  assert.ok(ex.days >= 46 && ex.days <= 48, `${ex.days} days, ${where}`);
  assert.ok(edition.report.mostWanted && edition.report.mostWanted.id !== ex.exercise.id, where);
  assert.equal(edition.report.correction, false, where);

  for (const tone of ['light', 'hevy']) {
    const texts = [...edition.news.map(n => newsText(n, tone, 'kg')), exText(ex, tone)];
    assert.doesNotMatch(JSON.stringify(texts), /undefined|NaN/, where);
  }
}

if (process.env.SAMPLE_ZONE) {
  assert.equal(timeZone, process.env.SAMPLE_ZONE);
  for (const [y, m, d] of DATES) for (const [h, min] of [[0, 5], [12, 0], [23, 55]]) check(new Date(y, m, d, h, min));
} else {
  for (const zone of ['UTC', 'America/Mazatlan', 'Pacific/Auckland', 'America/New_York']) {
    test(`the sample edition is the same whatever day it is opened, in ${zone}`, () => {
      execFileSync(process.execPath, [import.meta.filename], {
        env: { ...process.env, TZ: zone, SAMPLE_ZONE: zone, NODE_TEST_CONTEXT: undefined }, stdio: 'pipe'
      });
    });
  }
}
