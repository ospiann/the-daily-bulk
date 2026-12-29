import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { EXAMPLES } from '../preview/items.js';
import { DRAWINGS, drawingOf } from '../public/app/gear.js';

const EQUIPMENT = ['none', 'barbell', 'dumbbell', 'kettlebell', 'machine', 'cable', 'plate', 'resistance_band', 'suspension'];
const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('every drawing exists once in the page', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  assert.deepEqual([...DRAWINGS, ...EQUIPMENT].filter(id => !ids.includes(id)), []);
  const used = [...html.matchAll(/href="#([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(used.filter(id => !ids.includes(id)), []);
});

test('the name chooses the drawing, in English or as a reader wrote it', () => {
  for (const [title, equipment, drawing] of [
    ['Preacher Curl (Machine)', 'machine', 'preacher-machine'],
    ['Preacher Curl (Barbell)', 'barbell', 'preacher'],
    ['Lateral Raise (Cable)', 'cable', 'cable-cross'],
    ['Curl Bayesian', 'machine', 'cable-behind'],
    ['Curl femoral sentado', 'machine', 'leg-curl-seated'],
    ['Triceps Pushdown', 'machine', 'cable-pushdown'],
    ['Pull Up (Assisted)', 'machine', 'assisted'],
    ['Bench Press (Smith Machine)', 'machine', 'smith']
  ]) assert.equal(drawingOf({ title, equipment }), drawing, title);
});

test('the gallery has an exercise for every drawing', () => {
  const shown = EXAMPLES.map(drawingOf);
  assert.deepEqual([...DRAWINGS, ...EQUIPMENT].filter(d => !shown.includes(d)), []);
});

test('an unknown name keeps the drawing of its equipment', () => {
  for (const equipment of EQUIPMENT) assert.equal(drawingOf({ title: 'My own thing', equipment }), equipment);
  assert.equal(drawingOf({ title: 'My own thing', equipment: 'other' }), 'plate');
});
