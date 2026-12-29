import assert from 'node:assert/strict';
import test from 'node:test';
import { exItem, newsItem, previewEdition, CHARACTERS } from '../preview/items.js';
import { makeScreens } from '../public/app/screens.js';
import { ORDER } from '../public/engine/news.js';
import { variantsOf } from '../public/engine/texts.js';

const HOSTILE = '<img src=x onerror=alert(1)>';
const tones = ['light', 'hevy'];
const hostile = item => ({
  ...item,
  ...(item.exercise && { exercise: { ...item.exercise, title: HOSTILE } }),
  ...(item.exercises && { exercises: item.exercises.map(e => ({ ...e, title: HOSTILE })) }),
  ...(item.cousin && { cousin: { ...item.cousin, title: HOSTILE } })
});

function check(screens, label) {
  for (const { html, texts, bg, fg } of screens) {
    assert.ok(bg && fg, label);
    assert.doesNotMatch(html + texts.join(), /undefined|NaN|\[object/, label);
    assert.ok(!html.includes('<img src=x'), `${label}: exercise names must go through textContent`);
  }
}

for (const tone of tones) {
  test(`every news works as the cover and as its own scene (${tone})`, () => {
    for (const id of [...ORDER, 'quiet-week']) {
      for (let v = 1; v <= variantsOf(id); v++) {
        const item = hostile(newsItem(id, v)), filler = newsItem('one-set');
        for (const unit of ['kg', 'lb']) {
          check(makeScreens(previewEdition({ news: [item] }), tone, unit), `${id} ${v} cover`);
          const screens = makeScreens(previewEdition({ news: [filler, item] }), tone, unit);
          assert.equal(screens.length, 5, `${id} has its own scene`);
          check(screens, `${id} ${v} scene`);
        }
      }
    }
  });

  test(`every Ex File has a screen (${tone})`, () => {
    for (const character of CHARACTERS) {
      for (const kind of ['ex', 'back', 'cousin']) {
        check(makeScreens(previewEdition({ exFiles: [hostile(exItem(character, 45, kind))] }), tone, 'kg'), `${character} ${kind}`);
      }
    }
  });

  test(`records come last, before The Ex Files and Rep Report (${tone})`, () => {
    const news = ['tonnage', 'pr', 'streak'].map(id => newsItem(id));
    const screens = makeScreens(previewEdition({ news, exFiles: [exItem('arms', 45)] }), tone, 'kg');
    assert.deepEqual([...new Set(screens.map(s => s.section).filter(Boolean))].slice(-3), ['PR & Prejudice', 'The Ex Files', 'Rep Report']);
  });

  test(`the podium works from 5 weeks to 2 years (${tone})`, () => {
    for (const weeks of [5, 6, 8, 20, 21, 104]) {
      const item = { ...newsItem('same-weight-8'), weeks };
      const { html, texts } = makeScreens(previewEdition({ news: [newsItem('one-set'), item] }), tone, 'kg')[2];
      assert.ok((html + texts.join()).includes(weeks), `last week of ${weeks}`);
    }
  });
}
