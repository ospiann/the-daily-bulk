import { play } from './motion.js';

const $ = selector => document.querySelector(selector);
const stage = $('#stage');
const calm = matchMedia('(prefers-reduced-motion:reduce)');

let makeScreens, unit, setUnit;
let screens = [], at = -1, tone, screen, timer, motion;
let paused = false, held = false, down = null;

// ---- one screen at a time ----

function show(i) {
  at = Math.max(0, Math.min(screens.length - 1, i));
  const { bg, fg, accent = fg, cls, html, texts, section } = screens[at];
  motion?.kill();
  screen?.remove();
  screen = document.createElement('section');
  screen.className = `screen ${tone} ${cls}` + (calm.matches ? ' still' : '');
  if (!cls.includes('cork')) screen.style.background = bg;
  screen.style.color = fg;
  screen.style.setProperty('--accent', accent);
  screen.innerHTML = html;
  for (const el of screen.querySelectorAll('[data-t]')) el.textContent = texts[el.dataset.t];
  stage.prepend(screen);
  stage.style.setProperty('--fg', fg);
  fit();
  motion = calm.matches ? null : play(screen);
  motion?.paused(paused || held);
  for (const b of document.querySelectorAll('.nav button')) b.setAttribute('aria-current', b.textContent === section);
  run();
}

// Long texts: shrink the type until everything is inside the frame.
function fit() {
  const style = getComputedStyle(screen);
  const room = screen.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const first = screen.firstElementChild, last = screen.lastElementChild;
  const tooBig = () => last.offsetTop + last.offsetHeight - first.offsetTop > room
    || [...screen.querySelectorAll('.head')].some(el => el.scrollWidth > el.clientWidth + 1);
  for (let k = 1; k > .45 && tooBig(); k -= .05) screen.style.setProperty('--k', k);
}

// The progress bar is the clock: when it fills, the next screen comes in.
function run() {
  cancelAnimationFrame(timer);
  const bars = [...document.querySelectorAll('.bars i')], ms = screens[at].secs * 1000;
  bars.forEach((b, i) => b.style.setProperty('--p', i < at || (i === at && (!ms || calm.matches)) ? 1 : 0));
  if (!ms || calm.matches) return;
  let done = 0, last = performance.now();
  const tick = t => {
    if (!paused && !held) done += Math.min(t - last, 100);
    last = t;
    bars[at].style.setProperty('--p', Math.min(1, done / ms));
    if (done >= ms) return show(at + 1);
    timer = requestAnimationFrame(tick);
  };
  timer = requestAnimationFrame(tick);
}

// ---- picking an edition ----

function choose() {
  stage.classList.add('choosing');
  screen = document.createElement('section');
  screen.className = 'screen picks';
  const half = (id, name, line) => `<button class="pick ${id}" data-pick="${id}"><span><b class="head">${name}</b>${line}<small>${calm.matches ? 'Open' : 'Hold to open'}</small></span></button>`;
  screen.innerHTML = half('light', 'Light Roast', 'Serious sports coverage of your week.')
    + '<h1 class="title"><b>The Daily Bulk</b>Pick your edition</h1>'
    + half('hevy', 'Hevy Roast', 'Same week. Angrier journalist.')
    + `<div class="units" role="group" aria-label="Weight unit">${['kg', 'lb'].map(u => `<button data-unit="${u}" aria-pressed="${u === unit}">${u}</button>`).join('')}</div>`;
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
  screens = makeScreens(tone, unit);
  $('.tone').textContent = tone === 'light' ? 'Light Roast' : 'Hevy Roast';
  $('.bars').innerHTML = screens.map(() => '<i></i>').join('');
  $('.nav').replaceChildren(...[...new Set(screens.map(s => s.section).filter(Boolean))].map(section => {
    const button = document.createElement('button');
    button.textContent = section;
    button.dataset.go = screens.findIndex(s => s.section === section);
    return button;
  }));
  stage.classList.remove('choosing');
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

// ---- controls ----

const icons = { pause: 'M4 2h4v14H4zM10 2h4v14h-4z', play: 'M4 1l12 8-12 8z' };
function sync() {
  stage.classList.toggle('paused', paused || held);
  motion?.paused(paused || held);
  $('#pause').innerHTML = `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="${paused ? icons.play : icons.pause}"/></svg>`;
  $('#pause').setAttribute('aria-label', paused ? 'Play' : 'Pause');
}

const choosing = () => at < 0 && !calm.matches && stage.classList.contains('choosing') && Math.abs(grip) < 1;
const sideOf = e => ({ light: 1, hevy: -1 })[e.target.closest?.('.pick')?.dataset.pick];

function listen() {
  $('#pause').onclick = () => { paused = !paused; sync(); };
  stage.addEventListener('click', e => {
    const b = e.target.closest('[data-pick],[data-go],[data-unit]');
    if (!b) return;
    if (b.dataset.unit) {
      unit = b.dataset.unit;
      setUnit(unit);
      for (const u of document.querySelectorAll('[data-unit]')) u.setAttribute('aria-pressed', u === b);
    } else if (b.dataset.go) show(+b.dataset.go);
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
    if (at < 0 || e.target.closest('button') || e.button) return;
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
    else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); $('#pause').click(); }
  });
}

export function start(options) {
  ({ makeScreens, unit, setUnit } = options);
  listen();
  sync();
  choose();
}
