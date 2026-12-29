import assert from 'node:assert/strict';
import test from 'node:test';
import { exItem, newsItem, previewEdition, CHARACTERS } from '../preview/items.js';
import { arrivals, turning, wheel } from '../public/app/motion.js';
import { musclePhoto } from '../public/app/muscles.js';
import { flaps, makeScreens } from '../public/app/screens.js';
import { ORDER } from '../public/engine/news.js';
import { employeeText, variantsOf, wantedText } from '../public/engine/texts.js';

const HOSTILE = '<img src=x onerror=alert(1)>';
const tones = ['light', 'hevy'];
const hostile = item => ({
  ...item,
  ...(item.exercise && { exercise: { ...item.exercise, id: 'custom', title: HOSTILE } }),
  ...(item.exercises && { exercises: item.exercises.map(e => ({ ...e, id: 'custom', title: HOSTILE })) }),
  ...(item.cousin && { cousin: { ...item.cousin, id: 'custom', title: HOSTILE } })
});

function check(screens, label) {
  for (const { html, texts, bg, fg } of screens) {
    assert.ok(bg && fg, label);
    assert.doesNotMatch(html + texts.join(), /undefined|NaN|\[object/, label);
    assert.ok(!html.includes('<img src=x'), `${label}: exercise names must go through textContent`);
  }
}

test('numbers go through every number, from 0 up to the real one and never past it', () => {
  for (const steps of [0, 1, 4, 11, 12, 63, 150, 1000]) {
    const times = [.15, ...arrivals(steps, 1.5).map(time => time + .15)], shown = [];
    for (let t = 0; t < 2; t += .0001) {
      const { done, part } = turning(times, t);
      assert.ok(part >= 0 && part <= 1, `${steps} at ${t}`);
      if (shown.at(-1) !== done - 1) shown.push(done - 1);
    }
    assert.deepEqual(shown, Array.from({ length: steps + 2 }, (_, i) => i - 1), String(steps));
    assert.ok(Math.abs(times.at(-1) - (steps ? 1.65 : .15)) < 1e-9);
  }
});

test('each wheel turns only when its digit changes', () => {
  const row = (n, length, places = 0) => Array.from({ length }, (_, i) => wheel(n, length - 1 - i, places));
  assert.deepEqual(row(-1, 2).map(w => w.now + '>' + w.next), ['>', '>0']);
  assert.deepEqual(row(9, 2).map(w => w.now + '>' + w.next), ['>1', '9>0']);
  assert.deepEqual(row(62, 2).map(w => w.moves), [false, true]);
  assert.deepEqual(row(4, 2, 1).map(w => w.now), ['0', '4']); // 0.4
});

test('scoreboard plates flip through every number, one plate per digit', () => {
  const plates = value => flaps(value, 0).split('<span><span').slice(1)
    .map(plate => [...plate.matchAll(/class="up[^>]*>(\d?)</g)].map(m => m[1]).join(''));
  assert.deepEqual(plates(7), ['01234567']);
  assert.deepEqual(plates(12), ['1', '0123456789012']);
});

test('every muscle of Hevy has its photo', () => {
  for (const muscle of ['abdominals', 'shoulders', 'biceps', 'triceps', 'forearms', 'quadriceps', 'hamstrings', 'calves', 'glutes',
    'abductors', 'adductors', 'lats', 'upper_back', 'traps', 'lower_back', 'chest', 'neck']) {
    assert.match(musclePhoto(muscle), /fill="#C8321F"/, muscle);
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

  test(`each week shows its own weight (${tone})`, () => {
    const item = { ...newsItem('same-weight-5'), weeks: 6, loads: [37.5, 40, 42.5, 37.5, 37.5, 37.5] };
    const [, , { html }] = makeScreens(previewEdition({ news: [newsItem('one-set'), item] }), tone, 'kg');
    for (const load of ['40', '42.5']) assert.ok(html.includes(tone === 'light' ? `>${load}<` : `${load} kg`), load);
  });

  test(`the calendar tears off every week but the last (${tone})`, () => {
    for (const [weeks, torn] of [[8, 7], [16, 15], [104, 19]]) {
      const [, , { html }] = makeScreens(previewEdition({ news: [newsItem('one-set'), { ...newsItem('streak'), weeks }] }), tone, 'kg');
      assert.equal(html.split('class="torn"').length - 1, torn);
      assert.match(html, new RegExp(`<div><b>${weeks}</b>`));
    }
  });

  test(`same weight works from 5 weeks to 2 years (${tone})`, () => {
    for (const weeks of [5, 6, 8, 20, 21, 104]) {
      const item = { ...newsItem('same-weight-8'), weeks };
      const { html, texts } = makeScreens(previewEdition({ news: [newsItem('one-set'), item] }), tone, 'kg')[2];
      assert.ok((html + texts.join()).includes(weeks), `last week of ${weeks}`);
    }
  });
}
