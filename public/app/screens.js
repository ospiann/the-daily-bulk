import { RECORDS } from '../engine/news.js';
import { exText, formatWeight, newsText, openingText } from '../engine/texts.js';

const QUIET = 4; // seconds left still after the last thing lands, to read and take a screenshot

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const weekDates = ({ start, end }) =>
  dates.formatRange(new Date(start), new Date(end)).replace(/(\d+)\s–\s(\d+,)/, '$1–$2');

const at = seconds => `--d:${seconds.toFixed(2)}s`;
const drawing = equipment => equipment === 'other' ? 'plate' : equipment;
const curly = text => text.replace(/"([^"]*)"/g, '“$1”');
const sectionOf = id => RECORDS.includes(id) ? 'PR & Prejudice' : 'Barbell Wire';

// Exercise names are written by the user, so no text goes inside the HTML:
// `t(text)` leaves a mark in the tag and the player fills it with textContent.
function screen({ section = '', secs, bg, fg, cls = '' }, build) {
  const texts = [];
  const t = text => `data-t="${texts.push(curly(String(text))) - 1}"`;
  const html = build(t);
  return { section, secs, bg, fg, cls, html, texts };
}

const dateLine = ({ week, sample }, t, cls = '') =>
  `<div class="date ${cls}" style="--d:.7s"><span ${t(weekDates(week))}></span><span ${t(sample ? 'Sample edition' : 'Weekly edition')}></span></div>`;

function opening(edition, tone) {
  const { days, workouts } = edition.opening;
  const { count, line } = openingText(workouts, tone);
  const stamped = days.filter(Boolean).length;
  const total = 2.5 + stamped * .35, punch = total + .8;
  let n = 0;
  const mark = () => {
    const when = at(2.3 + n++ * .35);
    return tone === 'light'
      ? `<svg class="stamp" style="${when}" role="img" aria-label="trained"><use href="#plate"/></svg>`
      : `<svg viewBox="0 0 40 40" role="img" aria-label="trained"><path class="mark" style="${when};stroke-width:7;animation-duration:.25s" pathLength="1" d="M5 6L35 35M34 4L6 36"/></svg>`;
  };
  const look = tone === 'light' ? { bg: '#F6EDDC', fg: '#1B1A17' } : { bg: '#1B1A17', fg: '#F6EDDC' };
  return screen({ ...look, cls: 'week', secs: punch + 3.5 }, t => `
    ${dateLine(edition, t, 'rise')}
    <h2 class="head stamp" style="--d:1s">Your week in training</h2>
    <div class="days rise" style="--d:1.7s">${DAYS.map((day, i) => `<div>${day}${days[i] ? mark() : ''}</div>`).join('')}</div>
    <p class="head count stamp" style="${at(total)}" ${t(count)}></p>
    <p class="punch rise" style="${at(punch)}" ${t(line)}></p>`);
}

function cover(edition, item, tone, unit) {
  const { headline, punch } = newsText(item, tone, unit);
  const lifts = item.exercises ?? (item.exercise ? [item.exercise] : []);
  const unnamed = lifts.filter(l => !headline.includes(l.title)).map(l => l.title).join(' + ');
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
        <path class="beam" d="M92 0h16l34 92H58z" fill="#F6EDDC" opacity=".3"/><ellipse class="beam" cx="100" cy="92" rx="44" ry="9" fill="#F6EDDC" opacity=".85"/>
        <use href="#${drawing(lifts[0]?.equipment ?? 'dumbbell')}" x="72" y="64" width="56" height="28" color="#F6EDDC" stroke="#1B1A17" stroke-width="2"/></svg>
        ${tone === 'hevy' ? '<svg class="circle" viewBox="0 0 200 110" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path class="mark" style="--d:2.9s;stroke-width:5" pathLength="1" d="M66 60c20-16 66-14 72 12s-40 32-66 24-22-34 14-40"/></svg>' : ''}</div>
      ${unnamed ? `<b class="name" ${t(unnamed)}></b>` : ''}
      <p class="punch rise" style="--d:4.2s" ${t(punch)}></p>
    </article></div>`);
}

// The last 5 weeks of the streak, with their real number.
const lastWeeks = weeks => [4, 3, 2, 1, 0].map(back => weeks - back);
const SPOTS = [[0, 3, -4], [29.5, 0, 3], [59, 5, -3], [11, 36, 4], [45, 39, -5]];

function sameWeight(item, tone, unit) {
  const { headline, punch } = newsText(item, tone, unit);
  const { title, equipment } = item.exercise;
  const load = item.byReps ? `${item.reps} reps` : formatWeight(item.weight, unit);
  const [value, measure] = load.split(' ');
  const weeks = lastWeeks(item.weeks);
  const base = { section: sectionOf(item.id), secs: 10.5, fg: '#1B1A17' };

  if (tone === 'light') {
    return screen({ ...base, bg: '#F6EDDC', cls: 'news' }, t => `
      <div class="banner" ${t(title)}></div>
      <div class="steps">${weeks.map((week, i) => `<div class="step" style="${at(.32 + i * .17)}"><div class="plate ${equipment}${value.length > 3 ? ' tight' : ''}">${value}<small>${measure}</small></div><div class="block">Week<b>${week}</b></div></div>`).join('')}</div>
      <h2 class="head stamp" style="--d:3.4s" ${t(headline)}></h2>
      <p class="punch rise" style="--d:5s" ${t(punch)}></p>`);
  }
  return screen({ ...base, bg: '#C08A4C', cls: 'news cork' }, t => `
    <div class="case stamp${title.length > 18 ? ' long' : ''}" style="--d:.1s;--r:-1.5deg" ${t(title)}></div>
    <div class="board">${SPOTS.map(([x, y, r], i) => `<div class="clip stamp" style="left:calc(${x}*var(--u));top:calc(${y}*var(--u));--r:${r}deg;${at(.5 + i * .22)}"><svg aria-hidden="true"><use href="#${drawing(equipment)}"/></svg>Week ${weeks[i]}<br>${load}</div>`).join('')}
    <svg class="string" viewBox="0 0 88 62" preserveAspectRatio="none" aria-hidden="true"><path class="mark" style="--d:1.6s;stroke-width:.9;animation-duration:.8s" pathLength="1" d="M${SPOTS.map(([x, y]) => `${x + 14.5} ${y + .3}`).join('L')}"/></svg></div>
    <h2 class="head stamp" style="--d:2.4s;--r:-1deg" ${t(headline)}></h2>
    <p class="punch stamp" style="--d:4s;--r:-2deg" ${t(punch)}></p>`);
}

function interview(item) {
  const { intro, question, answer } = exText(item, 'light');
  const sentences = `“${answer}”`.match(/.+?[.?!]+[”"]?(\s|$)/g).map(s => s.trim().split(' '));
  let when = question ? 2.9 : 1.6;
  const words = sentences.flatMap((words, i) => {
    // A breath between sentences, and a longer one before the last: that is the punchline.
    if (i) when += i === sentences.length - 1 ? .84 : .3;
    return words.map(word => [word, when += .16]);
  });
  return screen({ section: 'The Ex Files', secs: Math.max(9.5, when + QUIET), bg: '#E3CFA6', fg: '#1B1A17' }, t => `
    <div class="set"><svg viewBox="0 0 200 155" aria-hidden="true"><ellipse cx="92" cy="150" rx="62" ry="6" fill="#1B1A17" opacity=".18"/>
      <path d="M62 84h60v10H62zM68 94l-8 56h7l9-56zM116 94l8 56h-7l-9-56z" fill="#8E1F12"/><path d="M66 124h52v5H66z" fill="#8E1F12"/>
      <use href="#${drawing(item.exercise.equipment)}" x="48" y="44" width="88" height="44" color="#1B1A17"/>
      <g class="mic"><path d="M200 8L146 40" stroke="#1B1A17" stroke-width="5"/><rect x="126" y="33" width="26" height="14" rx="7" transform="rotate(-31 139 40)" fill="#C8321F"/></g></svg></div>
    <div class="third"><b ${t(intro)}></b>Exclusive interview. ${item.kind === 'back' ? `Back after ${item.days} days` : `Not trained in ${item.days} days`}.</div>
    ${question ? `<p class="ask rise" style="--d:1.5s" ${t(question)}></p>` : ''}
    <p class="quote">${words.map(([word, time]) => `<span style="${at(time)}" ${t(word)}></span>`).join(' ')}</p>`);
}

function leakedChat(item) {
  const { intro, messages } = exText(item, 'hevy');
  const [leaked, rest] = intro.split(/(?<=:) /);
  const start = i => 1.2 + i * 2.8;
  return screen({ section: 'The Ex Files', secs: Math.max(9.5, start(messages.length - 1) + 1.5 + QUIET), bg: '#8E1F12', fg: '#fff' }, t => `
    <h2 class="head leak stamp" style="--d:.1s;--r:-1.5deg"><em ${t(leaked)}></em><br><span ${t(rest)}></span></h2>
    <div class="phone rise" style="--d:.7s"><div class="who"><svg aria-hidden="true"><use href="#${drawing(item.exercise.equipment)}"/></svg><div><b ${t(item.exercise.title)}></b>${item.kind === 'back' ? `Back after ${item.days} days` : `Last trained ${item.days} days ago`}</div></div>
    <div class="chat">${messages.map(({ day, text }, i) => `<p class="day rise" style="${at(start(i))}">Day ${day}</p>
      <div class="msg"><div class="typing" style="${at(start(i) + .2)}" aria-hidden="true"><i></i><i></i><i></i></div>
      <p class="bub rise" style="${at(start(i) + 1.3)}" ${t(text)}></p></div>`).join('')}</div></div>`);
}

function ending(edition, tone) {
  const [to, name] = tone === 'light' ? ['hevy', 'Hevy Roast'] : ['light', 'Light Roast'];
  const look = tone === 'light' ? { bg: '#1B1A17', fg: '#F6EDDC' } : { bg: '#C8321F', fg: '#fff' };
  return screen({ ...look, cls: 'end', secs: 0 }, () => `
    <h2 class="head stamp" style="--d:.1s">Next edition: Monday</h2>
    <button class="rise" style="--d:.7s" data-pick="${to}">Read it as ${name}</button>
    <button class="rise" style="--d:.85s" data-go="0">Replay</button>
    <p class="rise" style="--d:1.1s">${edition.sample ? 'Sample edition with made-up data. ' : ''}Independent companion for Hevy. Not operated, sponsored or endorsed by Hevy.</p>`);
}

// shortcut: news without a scene are skipped after the cover, add the 3 missing scenes once the prototype port is approved.
const SCENES = { 'same-weight-5': sameWeight, 'same-weight-8': sameWeight };

export function makeScreens(edition, tone, unit) {
  const [main, ...others] = edition.news;
  const isRecord = item => RECORDS.includes(item.id);
  const news = [...others.filter(n => !isRecord(n)), ...others.filter(isRecord)].filter(n => SCENES[n.id]);
  return [
    ...(edition.opening.workouts ? [opening(edition, tone)] : []),
    cover(edition, main, tone, unit),
    ...news.map(item => SCENES[item.id](item, tone, unit)),
    ...edition.exFiles.map(tone === 'light' ? interview : leakedChat),
    ending(edition, tone)
  ];
}
