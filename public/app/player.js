import { UI as EN } from '../engine/texts.js';
import { UI as ES } from '../engine/texts-es.js';
import { play } from './motion.js';
import { build, fit } from './page.js';
import { deliver, loadStyles, picture } from './share.js';

const $ = selector => document.querySelector(selector);
const stage = $('#stage');
const calm = matchMedia('(prefers-reduced-motion:reduce)');

let makeScreens, lang, setLang, ui;
let screens = [], at = -1, tone, screen, timer, motion;
let paused = false, held = false, sharing = false, down = null, listening = false;

// ---- one screen at a time ----

function show(i) {
  at = Math.max(0, Math.min(screens.length - 1, i));
  const { fg, section } = screens[at];
  motion?.kill();
  screen?.remove();
  screen = build(screens[at], tone, calm.matches);
  stage.prepend(screen);
  stage.style.setProperty('--fg', fg);
  fit(screen);
  motion = calm.matches ? null : play(screen);
  $('#share').hidden = !section;
  endShare();
  for (const b of document.querySelectorAll('.nav button')) b.setAttribute('aria-current', b.textContent === section);
  run();
}

// The progress bar is the clock: when it fills, the next screen comes in.
function run() {
  cancelAnimationFrame(timer);
  const bars = [...document.querySelectorAll('.bars i')], ms = screens[at].secs * 1000;
  bars.forEach((b, i) => b.style.setProperty('--p', i < at || (i === at && (!ms || calm.matches)) ? 1 : 0));
  if (!ms || calm.matches) return;
  let done = 0, last = performance.now();
  const tick = t => {
    if (!stopped()) done += Math.min(t - last, 100);
    last = t;
    bars[at].style.setProperty('--p', Math.min(1, done / ms));
    if (done >= ms) return show(at + 1);
    timer = requestAnimationFrame(tick);
  };
  timer = requestAnimationFrame(tick);
}

// ---- picking an edition ----

function choose() {
  ui = lang === 'es' ? ES : EN;
  document.documentElement.lang = lang;
  $('.nav').setAttribute('aria-label', ui.nav);
  sync();
  stage.classList.add('choosing');
  screen = document.createElement('section');
  screen.className = 'screen picks';
  const half = (id, name, line) => `<button class="pick ${id}" data-pick="${id}"><span><b class="head">${name}</b>${line}<small>${calm.matches ? ui.open : ui.hold}</small></span></button>`;
  screen.innerHTML = half('light', ui.tones.light, ui.light)
    + `<h1 class="title"><b>The Daily Bulk</b>${ui.pick}</h1>`
    + half('hevy', ui.tones.hevy, ui.hevy)
    + `<div class="langs" role="group" aria-label="Language / Idioma">${[['en', 'English'], ['es', 'Español']].map(([id, name]) => `<button lang="${id}" data-lang="${id}" aria-pressed="${id === lang}">${name}</button>`).join('')}</div>`;
  split(0);
  stage.prepend(screen);
}

// grip: 0 is an even split, -1 is all Hevy, 1 is all Light
let grip = 0, side = 0, gripTimer = 0;
function split(g) {
  grip = g;
  const y = 50 + g * 54, [light, hevy] = screen.querySelectorAll('.pick>span');
  screen.style.setProperty('--y', y + '%');
  screen.style.setProperty('--hint', 1 - Math.abs(g));
  light.style.cssText = `--mid:${29 + Math.max(g, 0) * 21};--big:${1 + Math.max(g, 0) * .1}`;
  hevy.style.cssText = `--mid:${(y + 100) / 2};--big:${1 + Math.max(-g, 0) * .1}`;
}

function hold(next) {
  side = next;
  cancelAnimationFrame(gripTimer);
  let last = performance.now();
  const step = t => {
    const dt = Math.min(t - last, 50); last = t;
    if (side) split(Math.max(-1, Math.min(1, grip + side * dt / 900)));
    else split(Math.sign(grip) * Math.max(0, Math.abs(grip) - dt / 300));
    if (side && grip === side) { const to = side > 0 ? 'light' : 'hevy'; side = 0; return setTimeout(pick, 160, to); }
    if (side || grip) gripTimer = requestAnimationFrame(step);
  };
  gripTimer = requestAnimationFrame(step);
}

function pick(next) {
  const old = screen;
  tone = next;
  screens = makeScreens(tone, lang);
  $('.tone').textContent = ui.tones[tone];
  $('.bars').innerHTML = screens.map(() => '<i></i>').join('');
  $('.nav').replaceChildren(...[...new Set(screens.map(s => s.section).filter(Boolean))].map(section => {
    const button = document.createElement('button');
    button.textContent = section;
    button.dataset.go = screens.findIndex(s => s.section === section);
    return button;
  }));
  stage.classList.remove('choosing');
  loadStyles().catch(() => {}); // ready before the first tap; if it fails, the tap tries again
  if (!calm.matches) tear(old);
  show(0);
}

function tear(old) {
  const edge = Array.from({ length: 15 }, (_, i) => [50 + (i % 2 ? 1 : -1) * (2 + Math.random() * 5), i / 14 * 100]);
  const points = list => list.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`).join(',');
  [[[0, 0], ...edge, [0, 100]], [[100, 0], ...edge, [100, 100]]].forEach((shape, i) => {
    const half = old.cloneNode(true);
    half.classList.add('still', 'half'); half.setAttribute('aria-hidden', 'true'); half.inert = true;
    half.style.clipPath = `polygon(${points(shape)})`;
    stage.append(half);
    const s = i ? 1 : -1;
    half.animate([{ transform: 'none' }, { transform: `translateX(${s * 2}%) rotate(${s}deg)`, offset: .25 }, { transform: `translate(${s * 115}%,12%) rotate(${s * 16}deg)` }],
      { duration: 750, easing: 'cubic-bezier(.5,0,.8,.6)' }).onfinish = () => half.remove();
  });
}

// ---- sharing ----

let job = 0, ready = null; // `ready`: pictures that wait for a second tap

const labelOf = button => button.id ? ui.share : ui.shareAll;

function endShare() {
  job++;
  ready = null;
  sharing = false;
  const button = $('#share');
  button.textContent = ui.share;
  button.ariaBusy = null;
  sync();
}

async function share(button, list) {
  if (button.ariaBusy) return;
  const mine = ++job, tappedAgain = !!ready, files = ready ?? [];
  sharing = true;
  button.ariaBusy = 'true';
  sync();
  try {
    if (!tappedAgain) for (const i of list) {
      button.textContent = list.length > 1 ? ui.makingAll(files.length + 1, list.length) : ui.making;
      files.push(await picture(screens[i], tone, `the-daily-bulk-${files.length + 1}.png`, ui.credit));
      if (mine !== job) return; // the reader went to another screen
    }
    const done = await deliver(files, tappedAgain);
    if (mine !== job) return;
    if (done) {
      button.textContent = labelOf(button);
      endShare();
    } else {
      ready = files;
      button.textContent = ui.shareNow;
    }
  } catch (error) {
    console.error(error);
    if (mine === job) button.textContent = ui.desk.retry;
  } finally {
    // A new job may already be using the button of the top bar.
    if (mine === job || !button.id) button.ariaBusy = null;
  }
}

// ---- controls ----

const icons = { pause: 'M4 2h4v14H4zM10 2h4v14h-4z', play: 'M4 1l12 8-12 8z' };
const stopped = () => paused || held || sharing;
function sync() {
  const halted = paused || sharing;
  stage.classList.toggle('paused', stopped());
  motion?.paused(stopped());
  $('#pause').innerHTML = `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="${halted ? icons.play : icons.pause}"/></svg>`;
  $('#pause').setAttribute('aria-label', halted ? ui.play : ui.pause);
}

const choosing = () => at < 0 && !calm.matches && stage.classList.contains('choosing') && Math.abs(grip) < 1;
const sideOf = e => ({ light: 1, hevy: -1 })[e.target.closest?.('.pick')?.dataset.pick];

function listen() {
  $('#pause').onclick = () => {
    if (sharing) return endShare();
    paused = !paused;
    sync();
  };
  $('#share').onclick = () => share($('#share'), [at]);
  stage.addEventListener('click', e => {
    const b = e.target.closest('[data-pick],[data-go],[data-lang],[data-share]');
    if (!b) return;
    if (b.dataset.lang) {
      lang = b.dataset.lang;
      setLang(lang);
      screen.remove();
      choose();
      screen.querySelector(`[data-lang="${lang}"]`).focus();
    } else if ('share' in b.dataset) share(b, screens.flatMap((s, i) => s.section ? [i] : []));
    else if (b.dataset.go) show(+b.dataset.go);
    // While picking, a mouse or finger has to hold; a click without them comes from a screen reader.
    else if (at >= 0 || calm.matches || !e.detail) pick(b.dataset.pick);
  });
  stage.addEventListener('contextmenu', e => e.preventDefault());
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => { if (choosing() && side) hold(0); });
  // Enter and Space work the same way: keep them pressed
  for (const type of ['keydown', 'keyup']) stage.addEventListener(type, e => {
    if (!choosing() || !sideOf(e) || !['Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    if (type === 'keyup') hold(0); else if (!e.repeat) hold(sideOf(e));
  });
  stage.addEventListener('pointerdown', e => {
    if (choosing() && sideOf(e) && !e.button) hold(sideOf(e));
    if (at < 0 || e.target.closest('a,button') || e.button) return;
    down = { x: e.clientX, t: performance.now() }; held = true; sync();
  });
  addEventListener('pointerup', e => {
    if (!down) return;
    const dx = e.clientX - down.x, quick = performance.now() - down.t < 280, box = stage.getBoundingClientRect();
    down = null; held = false; sync();
    if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1));
    else if (quick) show(at + (e.clientX - box.left < box.width / 3 ? -1 : 1));
  });
  addEventListener('pointercancel', () => { down = null; held = false; sync(); });
  addEventListener('keydown', e => {
    if (at < 0) return;
    if (e.key === 'ArrowRight') show(at + 1);
    else if (e.key === 'ArrowLeft') show(at - 1);
    else if (e.key === ' ' && !e.target.closest('a,button')) { e.preventDefault(); $('#pause').click(); }
  });
}

// Takes the edition off the stage, so another screen or another edition can come in.
export function stop() {
  motion?.kill();
  job++;
  ready = null;
  cancelAnimationFrame(timer);
  cancelAnimationFrame(gripTimer);
  for (const el of stage.querySelectorAll('.screen:not(.deskpage)')) el.remove();
  stage.classList.remove('choosing', 'paused');
  screen = motion = down = null;
  at = -1;
  paused = held = sharing = false;
  side = grip = 0;
}

export function start(options) {
  ({ makeScreens, lang = 'en', setLang = () => {} } = options);
  stop();
  if (!listening) listen();
  listening = true;
  choose();
}
