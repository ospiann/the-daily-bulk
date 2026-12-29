import assert from 'node:assert/strict';
import test from 'node:test';
import { exItem, newsItem, previewEdition, CHARACTERS, MOMENTS } from '../preview/items.js';
import { makeScreens } from '../public/app/screens.js';
import { ORDER } from '../public/engine/news.js';
import * as en from '../public/engine/texts.js';
import * as es from '../public/engine/texts-es.js';

const IDS = [...ORDER, 'quiet-week'];
const BROKEN = /undefined|NaN|\[object/;
const shape = value => typeof value === 'object' && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, shape(value[key])]))
  : Array.isArray(value) ? value.length : typeof value;

test('both copies have the same variants and UI keys', () => {
  for (const id of IDS) assert.equal(es.variantsOf(id), en.variantsOf(id), id);
  assert.deepEqual(shape(es.UI), shape(en.UI));
});

test('every Spanish text fills its copy', () => {
  const copy = [es.CORRECTION, es.QUIET_DAYS, es.NEW_ACCOUNT];
  for (const tone of ['light', 'hevy']) {
    for (const id of IDS) {
      for (let v = 1; v <= es.variantsOf(id); v++) copy.push(es.newsText(newsItem(id, v), tone, 'kg'));
    }
    for (const c of CHARACTERS) {
      for (const m of MOMENTS) for (const kind of ['ex', 'back', 'cousin']) copy.push(es.exText(exItem(c, m, kind), tone));
    }
    copy.push(es.employeeText({ muscle: 'chest', sets: 1 }, tone), es.wantedText({ title: 'Squat', days: 1 }, tone), es.openingText(1, tone));
  }
  assert.doesNotMatch(JSON.stringify(copy), BROKEN);
});

test('Spanish number words', () => {
  // n: on its own, before a masculine noun, before a feminine noun
  const cases = {
    1: ['uno', 'Un ejercicio', 'Una semana'],
    16: ['dieciséis', 'Dieciséis ejercicios', 'Dieciséis semanas'],
    21: ['veintiuno', 'Veintiún ejercicios', 'Veintiuna semanas'],
    22: ['veintidós', 'Veintidós ejercicios', 'Veintidós semanas'],
    31: ['treinta y uno', 'Treinta y un ejercicios', 'Treinta y una semanas'],
    100: ['cien', 'Cien ejercicios', 'Cien semanas'],
    101: ['ciento uno', 'Ciento un ejercicios', 'Ciento una semanas'],
    200: ['doscientos', 'Doscientos ejercicios', 'Doscientas semanas']
  };
  for (const [key, [alone, masculine, feminine]] of Object.entries(cases)) {
    const n = Number(key);
    if (n > 1) assert.equal(es.openingText(n, 'hevy').line, `Estuve en los ${alone}.`);
    assert.ok(es.newsText({ id: 'many-exercises', count: n }, 'hevy').headline.startsWith(`${masculine} nuevo`), masculine);
    assert.equal(es.newsText({ id: 'streak', weeks: n }, 'hevy').headline, `${feminine} sin faltar`);
  }
});

const ENGLISH = new RegExp(['Barbell Wire', 'PR & Prejudice', 'The Ex Files', 'Rep Report', 'Sample edition', 'Weekly edition',
  'Your week in training', 'Barbell', 'Dumbbell', 'Machine', 'Roast', 'Mon|Tue|Wed|Thu|Fri|Sat|Sun', 'trained', '[Ww]eeks?', 'sets?', 'Warm-up', 'Workouts?', 'This week',
  'Usual', 'Leg day', 'Missing', 'Exclusive interview', 'Back after', 'Day', 'Employee of the Week', 'Most Wanted', 'Tonnes?',
  'Next edition', 'Read it as', 'Replay', 'Independent companion', 'LEAKED', 'opens up'].map(s => `\\b(?:${s})\\b`).join('|'));

// What a reader sees or hears: the texts, the words written in the HTML and the labels.
const read = ({ section, html, texts }) =>
  [section, ...texts, html.replace(/<[^>]*>/g, ' '), ...[...html.matchAll(/aria-label="([^"]*)"/g)].map(m => m[1])].join(' ');

test('a full edition in Spanish has no fixed English text', () => {
  for (const tone of ['light', 'hevy']) {
    for (const id of IDS) {
      for (let v = 1; v <= es.variantsOf(id); v++) {
        const edition = previewEdition({
          news: [newsItem('one-set'), newsItem(id, v)],
          exFiles: CHARACTERS.flatMap(c => ['ex', 'back', 'cousin'].map(kind => exItem(c, 365, kind))),
          correction: true
        });
        for (const screen of makeScreens(edition, tone, 'kg', 'es')) {
          assert.doesNotMatch(read(screen), ENGLISH, `${id} ${v} ${tone}`);
          assert.doesNotMatch(read(screen), BROKEN, `${id} ${v} ${tone}`);
        }
      }
    }
  }
});

test('exercises use the Spanish names of Hevy, and custom ones keep theirs', () => {
  const pr = { ...newsItem('pr'), exercise: { id: 'custom', title: 'Mi Press', equipment: 'other' } };
  const texts = (item, lang) => makeScreens(previewEdition({ news: [item] }), 'hevy', 'kg', lang).flatMap(s => s.texts).join(' ');
  assert.match(texts(newsItem('pr', 2), 'es'), /Press de Banca \(Barra\)/);
  assert.match(texts(newsItem('pr', 2), 'en'), /Bench Press \(Barbell\)/);
  assert.match(texts({ ...pr, variant: 2 }, 'es'), /Mi Press/);
});
