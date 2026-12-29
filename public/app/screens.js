import { RECORDS } from '../engine/news.js';
import { drawingOf } from './gear.js';
import { arrivals } from './motion.js';
import { musclePhoto } from './muscles.js';
import * as EN from '../engine/texts.js';
import * as ES from '../engine/texts-es.js';
import NAMES_ES from '../engine/names-es.js';

const QUIET = 4; // seconds left still after the last thing lands, to read and take a screenshot

const { cap, formatWeight, roundTonnes } = EN;
// The copy of the edition being built; makeScreens sets it, and everything is built synchronously.
let T = EN;

const at = seconds => `--d:${seconds.toFixed(2)}s`;
const curly = text => text.replace(/"([^"]*)"/g, '“$1”');
const sectionOf = id => T.UI.sections[RECORDS.includes(id) ? 'records' : 'news'];

// Exercise names are written by the user, so no text goes inside the HTML:
// `t(text)` leaves a mark in the tag and the player fills it with textContent.
function screen({ section = '', secs, bg, fg, accent, cls = '' }, build) {
  const texts = [];
  const t = text => `data-t="${texts.push(curly(String(text))) - 1}"`;
  const html = build(t);
  return { section, secs, bg, fg, accent, cls, html, texts };
}

const dateLine = ({ week, sample }, t, cls = '') =>
  `<div class="date ${cls}" style="--d:.7s"><span ${t(T.UI.weekDates(new Date(week.start), new Date(week.end)))}></span><span ${t(sample ? T.UI.sample : T.UI.weekly)}></span></div>`;

function opening(edition, tone) {
  const { days, workouts } = edition.opening;
  const { count: total, line } = T.openingText(workouts, tone);
  const stamped = days.filter(Boolean).length;
  const sum = 2.5 + stamped * .35, punch = sum + .8;
  let n = 0;
  const mark = () => {
    const when = at(2.3 + n++ * .35);
    return tone === 'light'
      ? `<svg class="stamp" style="${when}" role="img" aria-label="${T.UI.trained}"><use href="#plate"/></svg>`
      : `<svg viewBox="0 0 40 40" role="img" aria-label="${T.UI.trained}"><path class="mark" style="${when};stroke-width:7;animation-duration:.25s" pathLength="1" d="M5 6L35 35M34 4L6 36"/></svg>`;
  };
  const look = tone === 'light' ? { bg: '#F6EDDC', fg: '#1B1A17' } : { bg: '#1B1A17', fg: '#F6EDDC' };
  return screen({ ...look, cls: 'week', secs: punch + 3.5 }, t => `
    ${dateLine(edition, t, 'rise')}
    <h2 class="head stamp" style="--d:1s">${T.UI.yourWeek}</h2>
    <div class="days rise" style="--d:1.7s">${T.UI.days.map((day, i) => `<div>${day}${days[i] ? mark() : ''}</div>`).join('')}</div>
    <p class="head count stamp" style="${at(sum)}" ${t(total)}></p>
    <p class="punch rise" style="${at(punch)}" ${t(line)}></p>`);
}

function cover(edition, item, tone, unit) {
  const { headline, punch } = T.newsText(item, tone, unit);
  const lifts = liftsOf(item), unnamed = unnamedIn(item, headline);
  const section = sectionOf(item.id);
  const look = tone === 'light' ? { bg: '#C8321F', fg: '#fff' } : { bg: '#1B1A17', fg: '#F6EDDC' };
  return screen({ ...look, section, secs: 9.5 }, t => `
    <div class="shake" style="--d:1.6s"><article class="paper">
      <h1 class="mast">The Daily Bulk</h1>
      ${dateLine(edition, t)}
      <p class="kicker" ${t(section)}></p>
      <h2 class="head" ${t(headline)}></h2>
      <div class="photo"><svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d="M0 0h34q8 50-10 110H0zM200 0h-34q-8 50 10 110h24z" fill="#C8321F"/><path d="M12 0q6 60-4 110M24 0q6 60-6 110M188 0q-6 60 4 110M176 0q-6 60 6 110" stroke="#8E1F12" stroke-width="3" fill="none"/>
        <path class="beam" d="M92 0h16l34 92H58z" fill="#F6EDDC" opacity=".3"/><ellipse class="beam" cx="100" cy="92" rx="44" ry="9" fill="#F6EDDC" opacity=".4"/>
        ${[['#1B1A17', 65.6, 57.6], ['#F6EDDC', 64, 56]].map(([color, x, y]) => `<use href="#${lifts[0]?.drawing ?? 'dumbbell'}" x="${x}" y="${y}" width="72" height="36" color="${color}"/>`).join('')}</svg>
        ${tone === 'hevy' ? '<svg class="circle" viewBox="0 0 200 110" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path class="mark" style="--d:2.9s;stroke-width:5" pathLength="1" d="M66 60c20-16 66-14 72 12s-40 32-66 24-22-34 14-40"/></svg>' : ''}</div>
      ${unnamed ? `<b class="name" ${t(unnamed)}></b>` : ''}
      ${tone === 'hevy' && item.id.startsWith('same-weight') ? `<b class="name">${loadOf(item, unit)} · ${item.loads ? T.UI.weekNumber(item.weeks) : T.UI.weeks(item.weeks)}</b>` : ''}
      <p class="punch rise" style="--d:4.2s" ${t(punch)}></p>
    </article></div>`);
}

// ---- moving numbers, played by motion.js ----

// It counts from 0 up to the number that is already in the page.
const number = (value, start, secs) =>
  `<span class="number" role="img" aria-label="${value}" data-at="${start}" data-secs="${secs}">${value}</span>`;

// Scoreboard: each digit has its own plate, and it flips only when that digit changes.
// The new top half shows, the new bottom half falls.
export function flaps(value, start) {
  const flip = Math.min(.16, 1.3 / value), all = Array.from({ length: value + 1 }, (_, n) => n);
  const plates = [...String(value)].map((_, i, { length }) => {
    const size = 10 ** (length - 1 - i);
    return all.filter(n => n % size === 0).map(n => {
      const on = n ? ' on' : '', style = `${at(start + n * flip)};--t:${flip.toFixed(3)}s`, digit = n >= size || size === 1 ? n / size % 10 : '';
      return `<span class="up${on}" style="${style}">${digit}</span><span class="down${on}" style="${style}">${digit}</span>`;
    }).join('');
  });
  return `<span class="flaps${plates.length > 1 ? ' many' : ''}" role="img" aria-label="${value}">${plates.map(plate => `<span>${plate}</span>`).join('')}</span>`;
}

// ---- news ----

// Time to read, and to take a screenshot, after the punchline lands.
const stay = ({ headline, punch }) => Math.max(4.5, (headline + punch).length / 22);
const liftsOf = item => item.exercises ?? (item.exercise ? [item.exercise] : []);

// The names that the headline leaves out.
const unnamedIn = (item, headline) => liftsOf(item).filter(l => !headline.includes(l.title)).map(l => l.title).join(' + ');

// Backgrounds of each scene, in order of preference: a screen never repeats the one before it.
const LOOKS = {
  light: [{ bg: '#F6EDDC', fg: '#1B1A17', accent: '#C8321F' }, { bg: '#1B1A17', fg: '#F6EDDC' }, { bg: '#C8321F', fg: '#fff' }],
  hevy: [{ bg: '#C8321F', fg: '#fff', accent: '#1B1A17' }, { bg: '#1B1A17', fg: '#F6EDDC', accent: '#C8321F' }, { bg: '#8E1F12', fg: '#fff', accent: '#1B1A17' }],
  // gold is only for records
  lightRecord: [{ bg: '#F0B429', fg: '#1B1A17' }],
  hevyRecord: [{ bg: '#1B1A17', fg: '#F0B429', accent: '#F0B429' }, { bg: '#F0B429', fg: '#1B1A17' }]
};
const pickLook = (looks, before) => looks.find(l => l.bg !== before) ?? looks[0];
const newsLook = (item, tone, before) => ({
  ...pickLook(LOOKS[RECORDS.includes(item.id) ? tone + 'Record' : tone], before), section: sectionOf(item.id)
});

const UNDERLINE = d => `<svg class="under" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path class="mark" style="${at(d)}" pathLength="1" d="M3 6Q60 1 118 5T197 4L40 10"/></svg>`;
const CIRCLE = d => `<svg class="ring" viewBox="0 0 200 110" preserveAspectRatio="none" aria-hidden="true"><path class="mark" style="${at(d)}" pathLength="1" d="M60 12C120-4 196 14 194 56s-60 52-112 48S2 82 8 48 70 6 128 14"/></svg>`;

// Light: a rubber stamp prints the headline. Hevy: it slams down and the journalist underlines it.
function headlineScene(item, tone, unit, before) {
  const { headline, punch } = T.newsText(item, tone, unit);
  const lifts = liftsOf(item), unnamed = unnamedIn(item, headline);
  const hit = lifts.length ? 1.6 : 1, joke = hit + 1.7;
  return screen({ ...newsLook(item, tone, before), cls: 'news story', secs: joke + stay({ headline, punch }) }, t => `
    <div class="shake" style="${at(hit)}">
      ${lifts.length ? `<div class="object rise" style="--d:.15s">${lifts.map(l => `<svg aria-hidden="true"><use href="#${l.drawing}"/></svg>`).join('')}</div>` : ''}
      ${unnamed ? `<b class="name rise" style="--d:.5s" ${t(unnamed)}></b>` : ''}
      ${tone === 'light'
        ? `<div class="print"><h2 class="head" style="${at(hit)}" ${t(headline)}></h2><div class="stamper" style="${at(hit - .35)}" aria-hidden="true"></div></div>`
        : `<h2 class="head stamp" style="${at(hit - .2)};--r:-2deg" ${t(headline)}></h2>${UNDERLINE(hit + .5)}`}
    </div>
    <p class="punch ${tone === 'light' ? 'rise' : 'stamp'}" style="${at(joke)};--r:-2deg" ${t(punch)}></p>`);
}

const NUMBERS = {
  'pr-flood': i => i.records, 'pr-month': i => i.records, 'milestone-workout': i => i.number, tonnage: i => roundTonnes(i.tonnes),
  streak: i => i.weeks, 'busiest-week': i => i.sets, 'muscle-overload': i => i.sets, 'same-reps': i => i.reps
};

// What lands in the heap: [drawing, center, height from the floor, degrees], bottom row first.
const HEAP = [
  ['plate', 20, 0, 0], ['dumbbell', 146, 0, 0], ['kettlebell', 84, 0, 0], ['dumbbell', 51, 0, 0], ['plate', 112, 0, 0], ['kettlebell', 172, 0, 8],
  ['barbell', 48, 19, -5], ['plate', 128, 20, 0], ['kettlebell', 94, 22, -6], ['dumbbell', 156, 19, 9], ['kettlebell', 14, 22, -12],
  ['plate', 72, 36, 0], ['dumbbell', 108, 40, -7], ['kettlebell', 42, 36, 10], ['plate', 142, 38, 0], ['barbell', 92, 56, 3]
];

// Every kind of weight rains down, and then the total falls on the heap.
function heap(value, tone, bg) {
  const fall = .2 + HEAP.length * .1 + .2;
  const pieces = HEAP.map(([gear, x, up, turn], i) => `<g transform="translate(${x} ${75 - up}) rotate(${turn})"><g class="falls" style="${at(.2 + i * .1)}"><use href="#${gear}" x="-30" y="-29" width="60" height="30" color="var(--${(i === HEAP.length - 1 ? tone === 'hevy' : i % 3 === 1) ? 'accent' : 'fg'})"/></g></g>`).join('');
  return { hit: fall + .3, html: `<div class="shake" style="${at(fall + .26)}"><div class="huge total" style="--size:${Math.min(50, 120 / value.length)};${at(fall)}">${value}</div>
    <svg class="heap" style="--bg:${bg};${at(fall + .26)}" viewBox="0 0 184 78" aria-hidden="true">${pieces}</svg></div>` };
}

// A tear-off calendar: every week that was trained flies away until this one.
function calendar(value, tone, bg) {
  const weeks = climbed(+value), start = .5, times = arrivals(weeks.length - 1, 2.1), hit = start + 2.3;
  const pages = weeks.map((week, i) => `<b${i < times.length ? ` class="torn" aria-hidden="true" style="${at(start + times[i])};--side:${i % 2 ? 1 : -1}"` : ''}>${week ?? '…'}</b>`);
  return { hit, html: `<div class="calendar rise" style="--d:.1s;--tab:var(--${bg === '#C8321F' ? 'ink' : 'red'});--size:${value.length > 2 ? 27 : 38}"><span>${T.UI.week}</span><div>${pages.reverse().join('')}${tone === 'hevy' ? CIRCLE(hit + .1) : ''}</div></div>` };
}

const counter = (value, tone) => ({ hit: 2.1, html: `<div class="huge" style="--size:${Math.min(58, 136 / value.length)}">${number(value, .3, 1.5)}${tone === 'hevy' ? CIRCLE(2.4) : ''}</div>` });
const PICTURES = { tonnage: heap, streak: calendar };

function numberScene(item, tone, unit, before) {
  const { headline, punch } = T.newsText(item, tone, unit), look = newsLook(item, tone, before);
  const { hit, html } = (PICTURES[item.id] ?? counter)(String(NUMBERS[item.id](item)), tone, look.bg);
  const joke = hit + 1.9;
  return screen({ ...look, cls: 'news', secs: joke + stay({ headline, punch }) }, t => `
    ${html}
    <h2 class="head stamp" style="${at(hit + .3)};--r:${tone === 'hevy' ? -1 : 0}deg" ${t(headline)}></h2>
    <p class="punch ${tone === 'light' ? 'rise' : 'stamp'}" style="${at(joke)};--r:-2deg" ${t(punch)}></p>`);
}

const SCORES = {
  'warmup-headliner': i => [[T.UI.warmup, i.warmups], [T.UI.workout, i.sets]],
  'fewer-days': i => [[T.UI.thisWeek, i.workouts], [T.UI.usual, i.usual]]
};

function scoreScene(item, tone, unit, before) {
  const { headline, punch } = T.newsText(item, tone, unit);
  const [[a, left], [b, right]] = SCORES[item.id](item);
  return screen({ ...newsLook(item, tone, before), cls: 'news', secs: 5 + stay({ headline, punch }) }, t => `
    <div class="score rise" style="--d:.1s">
      <div>${a}<div class="plates">${flaps(left, 1.6)}${tone === 'hevy' ? CIRCLE(4.1) : ''}</div></div>
      <div>${b}<div class="plates">${flaps(right, .6)}</div></div></div>
    <h2 class="head stamp" style="--d:3.2s;--r:${tone === 'hevy' ? -1 : 0}deg" ${t(headline)}></h2>
    <p class="punch ${tone === 'light' ? 'rise' : 'stamp'}" style="--d:5s;--r:-2deg" ${t(punch)}></p>`);
}

// Weeks 1 to `weeks`; a very long streak skips the middle and says so.
const climbed = weeks => weeks <= 20 ? Array.from({ length: weeks }, (_, i) => i + 1)
  : [1, 2, 3, 4, 5, 6, 7, 8, null, ...Array.from({ length: 11 }, (_, i) => weeks - 10 + i)];

// A camera with the curve of `sine.inOut`: the second in which it has gone through `part` of the way.
const passes = (start, secs, part) => start + secs * Math.acos(1 - 2 * part) / Math.PI;

// Weeks drop one by one while the camera follows them, so the last 5 stay on screen.
// When it gets to the last one, that week is already trying to go up, and its number with it.
function podium(item, unit) {
  const { headline, punch } = T.newsText(item, 'light', unit);
  const { title, equipment } = item.exercise;
  const [value, measure] = loadOf(item, unit).split(' ');
  const weeks = climbed(item.weeks), extra = Math.max(1, weeks.length - 5), seen = weeks.length - extra;
  const pan = 1.3, panSecs = .7 + extra * .14;
  const drop = i => i < seen ? .5 + i * .16 : passes(pan, panSecs, (i - seen + 1) / extra) - .35;
  const attempt = passes(pan, panSecs, (extra - 1) / extra) - .3, fall = pan + panSecs + 1.3;
  const top = (+value + 5).toFixed((value.split('.')[1] ?? '').length);
  const step = (week, i) => {
    if (week === null) return `<div class="step skip" data-at="${drop(i)}">…</div>`;
    const [load] = loadIn(item, week, unit).split(' ');
    return `<div class="step" style="--up:${4 * Math.sign(load - value)}" data-at="${drop(i)}"><div class="plate ${equipment}${load.length > 3 ? ' tight' : ''}"><span class="number">${load}</span><small>${measure}</small></div><div class="block">${T.UI.week}<b>${week}</b></div></div>`;
  };
  return screen({ section: sectionOf(item.id), secs: fall + 1.6 + stay({ headline, punch }), bg: '#F6EDDC', fg: '#1B1A17', cls: 'news' }, t => `
    <div class="banner" ${t(title)}></div>
    <div class="steps"><div class="track" data-at="${pan}" data-secs="${panSecs}" data-try="${attempt}" data-fall="${fall}" data-top="${top}">${weeks.map(step).join('')}</div></div>
    <h2 class="head stamp" style="${at(fall + .1)}" ${t(headline)}></h2>
    <p class="punch rise" style="${at(fall + 1.6)}" ${t(punch)}></p>`);
}

const loadOf = (item, unit) => formatWeight(item.weight, unit);
// `loads` comes only when some weeks were different.
const loadIn = (item, week, unit) => formatWeight(item.loads?.[week - 1] ?? item.weight, unit);

// Where each clue hangs, by how many there are: rows of 3 and 2, 36 units apart.
const SPOTS = {
  3: [[0, 3, -4], [29.5, 0, 3], [59, 5, -3]],
  4: [[11, 3, -4], [45, 0, 3], [11, 36, 4], [45, 39, -5]],
  5: [[0, 3, -4], [29.5, 0, 3], [59, 5, -3], [11, 36, 4], [45, 39, -5]]
};

// Earlier weeks repeat the last 5 spots further up, so the board always ends in the same place.
function pinned(weeks) {
  const n = weeks.length, spots = SPOTS[Math.min(n, 5)];
  const pins = weeks.map((week, i) => {
    const left = n - 1 - i, spot = n < 5 ? i : 4 - left % 5, up = Math.floor(left / 5);
    const [x, y, r] = spots[spot];
    return { week, x, y: y - 72 * up, r: up % 2 ? -r : r, row: Math.floor(y / 36) - 2 * up };
  });
  const first = pins[0].row;
  for (const pin of pins) pin.row -= first;
  return pins;
}

// Hevy: the weeks of the case, tied with red string. With more than 5, the string hops from one to the next
// and the camera goes down with it, until the last 5.
function corkboard(item, unit, title, picture, clue) {
  const { headline, punch } = T.newsText(item, 'hevy', unit);
  const pins = pinned(climbed(item.weeks)), down = Math.max(0, pins.at(-1).row - 1);
  const seen = pins.filter(pin => pin.row < 2).length, pan = .5 + seen * .22, panSecs = .5 + down * .55;
  const when = ({ row }, i) => {
    if (row < 2) return .5 + i * .22;
    const mates = pins.filter(pin => pin.row === row), place = i - pins.indexOf(mates[0]);
    return passes(pan, panSecs, (row - 2 + (place + 1) / mates.length) / down);
  };
  const times = pins.map(when), rows = pins.length > 3 ? 62 : 32;
  const hit = times.at(-1) + .8, joke = hit + 1.6;
  const thread = ({ x, y }, i) => i ? `<path class="mark" style="${at(times[i] - .1)}" pathLength="1" d="M${pins[i - 1].x + 14.5} ${pins[i - 1].y + .3}L${x + 14.5} ${y + .3}"/>` : '';
  return screen({ section: sectionOf(item.id), secs: joke + Math.max(6.5, stay({ headline, punch })), bg: '#C08A4C', fg: '#1B1A17', cls: 'news cork' }, t => `
    <div class="cork-wall follow" style="--down:${down};--secs:${panSecs}s;${at(pan)}" aria-hidden="true"></div>
    <div class="case stamp${title.length > 18 ? ' long' : ''}" style="--d:.1s;--r:-1.5deg" ${t(title)}></div>
    <div class="board" style="--rows:${rows}"><div class="follow" style="--down:${down};--secs:${panSecs}s;${at(pan)}">${pins.map(({ week, x, y, r }, i) => `<div class="clip stamp${week ? '' : ' gap'}" style="left:calc(${x}*var(--u));top:calc(${y}*var(--u));--r:${r}deg;${at(times[i] - .15)}">${week ? `<svg aria-hidden="true"><use href="#${picture}"/></svg>${T.UI.week} ${week}<br>${clue(week)}` : '…'}</div>`).join('')}
    <svg class="string" viewBox="0 0 88 ${rows}" preserveAspectRatio="none" aria-hidden="true">${pins.map(thread).join('')}</svg></div></div>
    <h2 class="head stamp" style="${at(hit)};--r:-1deg" ${t(headline)}></h2>
    <p class="punch stamp" style="${at(joke)};--r:-2deg" ${t(punch)}></p>`);
}

function missingPoster(item, unit) {
  const { headline, punch } = T.newsText(item, 'light', unit);
  return screen({ section: sectionOf(item.id), secs: 4 + stay({ headline, punch }), bg: '#E3CFA6', fg: '#1B1A17', cls: 'news' }, t => `
    <div class="poster" style="--d:.2s"><b class="missing">${T.UI.missing}</b>
      <svg class="legs rise" style="--d:1s" viewBox="28 -2 64 64" aria-hidden="true"><use href="#legs" width="120" height="60"/></svg>
      <h2 class="head stamp" style="--d:2s" ${t(headline)}></h2>
      <p class="punch rise" style="--d:3.6s" ${t(punch)}></p></div>`);
}

const sameWeight = (item, tone, unit) => tone === 'light' ? podium(item, unit)
  : corkboard(item, unit, item.exercise.title, item.exercise.drawing, week => loadIn(item, week, unit));
const legsMissing = (item, tone, unit) => tone === 'light' ? missingPoster(item, unit) : corkboard(item, unit, T.UI.legDay, 'legs', () => T.UI.sets(0));

const FILES = { 'same-weight-5': sameWeight, 'same-weight-8': sameWeight, 'legs-missing': legsMissing };
const sceneOf = id => FILES[id] ?? (NUMBERS[id] && numberScene) ?? (SCORES[id] && scoreScene) ?? headlineScene;

function interview(item) {
  const { intro, question, answer } = T.exText(item, 'light');
  const sentences = `“${answer}”`.match(/.+?[.?!]+[”"]?(\s|$)/g).map(s => s.trim().split(' '));
  let when = question ? 2.9 : 1.6;
  const words = sentences.flatMap((words, i) => {
    // A breath between sentences, and a longer one before the last: that is the punchline.
    if (i) when += i === sentences.length - 1 ? .84 : .3;
    return words.map(word => [word, when += .16]);
  });
  return screen({ section: T.UI.sections.exes, secs: Math.max(9.5, when + QUIET), bg: '#E3CFA6', fg: '#1B1A17' }, t => `
    <div class="set"><svg viewBox="0 0 200 155" aria-hidden="true"><ellipse cx="92" cy="150" rx="62" ry="6" fill="#1B1A17" opacity=".18"/>
      <path d="M62 84h60v10H62zM68 94l-8 56h7l9-56zM116 94l8 56h-7l-9-56z" fill="#8E1F12"/><path d="M66 124h52v5H66z" fill="#8E1F12"/>
      <use href="#${item.exercise.drawing}" x="48" y="44" width="88" height="44" color="#1B1A17"/>
      <g class="mic"><path d="M200 8L146 40" stroke="#1B1A17" stroke-width="5"/><rect x="126" y="33" width="26" height="14" rx="7" transform="rotate(-31 139 40)" fill="#C8321F"/></g></svg></div>
    <div class="third"><b ${t(intro)}></b>${T.UI.exclusive} ${item.kind === 'back' ? T.UI.backAfter(item.days) : T.UI.notTrained(item.days)}.</div>
    ${question ? `<p class="ask rise" style="--d:1.5s" ${t(question)}></p>` : ''}
    <p class="quote">${words.map(([word, time]) => `<span style="${at(time)}" ${t(word)}></span>`).join(' ')}</p>`);
}

function leakedChat(item) {
  const { intro, messages } = T.exText(item, 'hevy');
  const [leaked, rest] = intro.split(/(?<=:) /);
  const start = i => 1.2 + i * 2.8;
  return screen({ section: T.UI.sections.exes, secs: Math.max(9.5, start(messages.length - 1) + 1.5 + QUIET), bg: '#8E1F12', fg: '#fff' }, t => `
    <h2 class="head leak stamp" style="--d:.1s;--r:-1.5deg"><em ${t(leaked)}></em><br><span ${t(rest)}></span></h2>
    <div class="phone rise" style="--d:.7s"><div class="who"><svg aria-hidden="true"><use href="#${item.exercise.drawing}"/></svg><div><b ${t(item.exercise.title)}></b>${item.kind === 'back' ? T.UI.backAfter(item.days) : T.UI.lastTrained(item.days)}</div></div>
    <div class="chat">${messages.map(({ day, text }, i) => `<p class="day rise" style="${at(start(i))}">${T.UI.day(day)}</p>
      <div class="msg"><div class="typing" style="${at(start(i) + .2)}" aria-hidden="true"><i></i><i></i><i></i></div>
      <p class="bub rise" style="${at(start(i) + 1.3)}" ${t(text)}></p></div>`).join('')}</div></div>`);
}

// Rep Report: two stories with their joke, then everything together, quiet, for a screenshot.
function reportStory({ headline, punch }, tone, before, picture) {
  return screen({ ...pickLook(LOOKS[tone], before), section: T.UI.sections.report, cls: 'news', secs: 3.2 + stay({ headline, punch }) }, t => `
    ${picture(t)}
    <h2 class="head stamp" style="--d:1.4s;--r:${tone === 'hevy' ? -1 : 0}deg" ${t(headline)}></h2>
    <p class="punch ${tone === 'light' ? 'rise' : 'stamp'}" style="--d:3.2s;--r:-2deg" ${t(punch)}></p>`);
}

const employeeStory = (employee, tone, before) => reportStory(T.employeeText(employee, tone), tone, before, t => `
    <div class="frame swing" style="--d:.2s">${musclePhoto(employee.muscle)}<b ${t(cap(T.muscleName(employee.muscle)))}></b></div>`);

const wantedStory = (wanted, tone, before) => reportStory(T.wantedText(wanted, tone), tone, before, () => `
    <div class="mugshot stamp" style="--d:.2s;--r:-2deg"><svg aria-hidden="true"><use href="#${wanted.drawing}"/></svg><b>${T.UI.mostWanted}</b></div>`);

const REPORT = {
  light: [{ bg: '#C8321F', fg: '#fff' }, { bg: '#1B1A17', fg: '#F6EDDC' }],
  hevy: [{ bg: '#1B1A17', fg: '#F6EDDC' }, { bg: '#C8321F', fg: '#fff' }]
};

function reportSummary({ workouts, sets, tonnes, employee, mostWanted, correction }, tone, before) {
  const { report } = T.UI;
  const totals = [[workouts, report.workouts(workouts)], [sets, report.sets(sets)], [roundTonnes(tonnes), report.tonnes(roundTonnes(tonnes))]];
  return screen({ ...pickLook(REPORT[tone], before), section: T.UI.sections.report, cls: 'report', secs: correction ? 8.5 : 7.5 }, t => `
    <h2 class="head stamp" style="--d:.1s">${T.UI.sections.report}</h2>
    <div class="totals">${totals.map(([value, label], i) => `<div class="cut stamp" style="--r:${[-3, 2, -2][i]}deg;${at(.4 + i * .12)}"><b>${number(value, .6 + i * .12, 1.1)}</b>${label}</div>`).join('')}</div>
    ${employee ? `<div class="cut wide wanted stamp" style="--r:1.5deg;--d:1.9s">${musclePhoto(employee.muscle)}<div>${T.UI.employee}<b ${t(cap(T.muscleName(employee.muscle)))}></b>${T.UI.sets(employee.sets)}</div></div>` : ''}
    ${mostWanted ? `<div class="cut wide wanted stamp" style="--r:-1.5deg;--d:2.2s"><svg aria-hidden="true"><use href="#${mostWanted.drawing}"/></svg><div>${T.UI.mostWanted}<b ${t(mostWanted.title)}></b></div></div>` : ''}
    ${correction ? `<p class="fix stamp" style="--r:-1deg;--d:3.2s" ${t(T.CORRECTION)}></p>` : ''}`);
}

const ENDING = {
  light: [{ bg: '#1B1A17', fg: '#F6EDDC' }, { bg: '#C8321F', fg: '#fff' }],
  hevy: [{ bg: '#C8321F', fg: '#fff' }, { bg: '#1B1A17', fg: '#F6EDDC' }]
};

function ending(edition, tone, before) {
  const to = tone === 'light' ? 'hevy' : 'light';
  return screen({ ...pickLook(ENDING[tone], before), cls: 'end', secs: 0 }, () => `
    <h2 class="head stamp" style="--d:.1s">${T.UI.next}</h2>
    <button class="rise" style="--d:.7s" data-pick="${to}">${T.UI.readAs(T.UI.tones[to])}</button>
    <button class="rise" style="--d:.85s" data-share aria-live="polite">${T.UI.shareAll}</button>
    <button class="rise" style="--d:1s" data-go="0">${T.UI.replay}</button>
    ${edition.sample ? `<a class="rise" style="--d:1.15s" href="/login">${T.UI.desk.connect}</a>` : ''}
    <p class="rise" style="--d:1.25s">${edition.sample ? `${T.UI.madeUp} ` : ''}${T.UI.legal}</p>
    ${edition.sample ? '' : `<button class="leave rise" style="--d:1.35s" data-disconnect>${T.UI.desk.disconnect}</button>`}`);
}

// Each story uses the unit of its exercise; `unit` is only for when its weights do not tell.
export function makeScreens(edition, tone, unit, lang = 'en') {
  T = lang === 'es' ? ES : EN;
  // The drawing first: its rules read the name that comes from Hevy, not the translated one.
  edition = JSON.parse(JSON.stringify(edition), (_, v) => v?.equipment ? { ...v, drawing: drawingOf(v), title: T === ES && NAMES_ES[v.id] || v.title } : v);
  const [main, ...others] = edition.news;
  const isRecord = item => RECORDS.includes(item.id);
  const news = [...others.filter(n => !isRecord(n)), ...others.filter(isRecord)];
  const screens = [
    ...(edition.opening.workouts ? [opening(edition, tone)] : []),
    cover(edition, main, tone, main.unit ?? unit)
  ];
  const before = () => screens.at(-1).bg;
  for (const item of news) screens.push(sceneOf(item.id)(item, tone, item.unit ?? unit, before()));
  screens.push(...edition.exFiles.map(tone === 'light' ? interview : leakedChat));
  const { employee, mostWanted } = edition.report;
  if (employee) screens.push(employeeStory(employee, tone, before()));
  if (mostWanted) screens.push(wantedStory(mostWanted, tone, before()));
  screens.push(reportSummary(edition.report, tone, before()));
  screens.push(ending(edition, tone, before()));
  return screens;
}
