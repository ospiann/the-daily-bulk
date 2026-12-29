// The real player, fed with made-up items: the hash says which screens to keep.
import { start } from '/app/player.js';
import { makeScreens } from '/app/screens.js';
import { UI as EN } from '/engine/texts.js';
import { UI as ES } from '/engine/texts-es.js';
import { EXAMPLES, exItem, newsItem, previewEdition } from '/preview/items.js';

const query = new URLSearchParams(location.hash.slice(1));
const [mode, a, b, c] = (query.get('sel') || 'full').split(':');

const example = EXAMPLES.find(e => e.title === query.get('exercise'));
const withExample = item => {
  if (example && item.exercise) item.exercise = example;
  if (example && item.exercises) item.exercises = [example, item.exercises[1]];
  return item;
};

function news(id, variant = 1) {
  const item = withExample(newsItem(id, variant, query.get('name') === 'long'));
  if (id.startsWith('same-weight')) {
    if (query.get('weeks')) item.weeks = Number(query.get('weeks'));
    if (query.has('away')) {
      item.loads = Array.from({ length: item.weeks }, (_, i) => i && [2, 3].includes((item.weeks - 1 - i) % 6) ? item.weight + 2.5 : item.weight);
    }
  }
  return item;
}

const unit = query.get('unit') === 'lb' ? 'lb' : 'kg';
const lang = query.get('lang') === 'es' ? 'es' : 'en';

function wanted(tone, lang) {
  const make = parts => {
    const edition = previewEdition(parts);
    Object.assign(edition.report.mostWanted, example);
    return makeScreens(edition, tone, unit, lang);
  };
  if (mode === 'full') {
    return make({
      news: ['pr', 'same-weight-8', 'long-workout', 'tonnage', 'streak'].map(id => news(id)),
      exFiles: [withExample(exItem('arms', 45)), exItem('chest', 180)],
      correction: true
    });
  }

  // The first screen that only exists with the item, so new scenes do not shift anything.
  const added = (parts, without) => {
    const base = make(without).map(s => s.html + s.texts);
    return make(parts).find((s, i) => s.html + s.texts !== base[i]);
  };
  const one = () => {
    if (mode === 'news') {
      const item = news(a, Number(b));
      const filler = news(a === 'one-set' ? 'quiet-week' : 'one-set');
      const parts = { news: [filler, item] }, without = { news: [filler] };
      // A news without a scene adds no screen: show it as the cover.
      const scened = query.get('view') !== 'cover' && make(parts).length > make(without).length;
      return scened ? added(parts, without) : added({ news: [item] }, without);
    }
    if (mode === 'ex') return added({ exFiles: [withExample(exItem(a, Number(b), c))] }, {});
    if (mode === 'report') return make({ correction: a === '1' }).filter(s => s.section === (lang === 'es' ? ES : EN).sections.report).at({ employee: 0, wanted: 1 }[a] ?? -1);
    return make({}).at(mode === 'opening' ? 0 : -1);
  };
  const found = one() ?? { bg: '#222', fg: '#fff', cls: '', section: '', html: '<h2 class="head" data-t="0"></h2>', texts: ['No scene yet'] };
  // No clock: the player would otherwise restart a lone screen every time the bar fills.
  return [{ ...found, secs: 0 }];
}

await Promise.allSettled(['400 1em Anton', '400 1em "Covered By Your Grace"', '850 1em "Roboto Serif Variable"', '700 1em "Libre Franklin Variable"']
  .map(font => document.fonts.load(font)));

start({ makeScreens: wanted, lang });
document.querySelector(`.pick.${query.get('tone') === 'hevy' ? 'hevy' : 'light'}`).click();
for (const half of document.querySelectorAll('.half')) half.remove();
