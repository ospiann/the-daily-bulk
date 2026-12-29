import assert from 'node:assert/strict';
import test from 'node:test';
import { ORDER } from '../public/engine/news.js';
import { exText, newsText, variantsOf } from '../public/engine/texts.js';
import { CHARACTERS, MOMENTS, exItem, newsItem } from './items.js';

test('every preview item fills its copy', () => {
  const copy = [];
  for (const tone of ['light', 'hevy']) {
    for (const id of [...ORDER, 'quiet-week']) {
      for (let v = 1; v <= variantsOf(id); v++) copy.push(newsText(newsItem(id, v), tone, 'kg'));
    }
    for (const c of CHARACTERS) {
      for (const m of MOMENTS) for (const kind of ['ex', 'back', 'cousin']) copy.push(exText(exItem(c, m, kind), tone));
    }
  }
  assert.doesNotMatch(JSON.stringify(copy), /undefined|NaN|\[object/);
});
