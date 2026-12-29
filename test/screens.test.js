import assert from 'node:assert/strict';
import test from 'node:test';
import { exItem, newsItem, previewEdition, CHARACTERS } from '../preview/items.js';
import { countUp, makeScreens } from '../public/app/screens.js';
import { ORDER } from '../public/engine/news.js';
import { employeeText, variantsOf, wantedText } from '../public/engine/texts.js';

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

test('numbers count from 0 up to the real one and never past it', () => {
  for (const value of ['0', '1', '4', '8', '9', '71', '150', '8.4', '1000']) {
    const steps = countUp(value);
    assert.equal(steps[0], value.includes('.') ? '0.0' : '0');
    assert.equal(steps.at(-1), value);
    assert.ok(steps.every((n, i) => !i || +n > +steps[i - 1]), `${value}: ${steps}`);
  }
});

test('Rep Report stories', () => {
  const lines = tone => [employeeText({ muscle: 'chest', sets: 18 }, tone), wantedText({ title: 'Squat (Barbell)', days: 19 }, tone)]
    .map(({ headline, punch }) => `${headline} | ${punch}`);
  assert.deepEqual(lines('light'), [
    'Chest named employee of the week with 18 sets | The prize is more sets.',
    "Have you seen Squat (Barbell)? Last trained 19 days ago | Approach slowly. It may ask where you've been."
  ]);
  assert.deepEqual(lines('hevy'), [
    '18 sets of chest. Employee of the week | I asked who voted. It was you. All 18 times.',
    "Wanted: Squat (Barbell). Missing for 19 days | It's at your gym. It's been there the whole time."
  ]);
  assert.equal(employeeText({ muscle: 'chest', sets: 1 }, 'hevy').punch, 'I asked who voted. It was you. Once.');
});

for (const tone of tones) {
  test(`every news works as the cover and as its own scene (${tone})`, () => {
    for (const id of [...ORDER, 'quiet-week']) {
      for (let v = 1; v <= variantsOf(id); v++) {
        const item = hostile(newsItem(id, v)), filler = newsItem('one-set');
        for (const unit of ['kg', 'lb']) {
          check(makeScreens(previewEdition({ news: [item] }), tone, unit), `${id} ${v} cover`);
          const screens = makeScreens(previewEdition({ news: [filler, item] }), tone, unit);
          assert.equal(screens.length, 7, `${id} has its own scene`);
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
