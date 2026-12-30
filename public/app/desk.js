// The screens around the edition: home, printing and notices.
import { UI as EN } from '../engine/texts.js';
import { UI as ES } from '../engine/texts-es.js';

const stage = document.querySelector('#stage');
let getLang, setLang, draw, section, progress;

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const masthead = (tag = 'p') => el(tag, { className: 'masthead', textContent: 'The Daily Bulk' });
const link = (textContent, className = 'main') => el('a', { href: '/login', className, textContent });
const button = (textContent, onclick, className = '') => el('button', { type: 'button', textContent, onclick, className });

export function setup(options) {
  ({ getLang, setLang } = options);
}

const copy = () => getLang() === 'es' ? ES : EN;

function render() {
  const lang = getLang();
  document.documentElement.lang = lang;
  section?.remove();
  stage.classList.add('desk');
  section = draw(copy().desk);
  const langs = el('div', { className: 'langs', role: 'group', ariaLabel: 'Language / Idioma' },
    ...[['en', 'English'], ['es', 'Español']].map(([id, name]) => {
      const b = button(name, () => {
        setLang(id);
        render();
        section.querySelector(`.langs [lang=${id}]`).focus();
      });
      b.lang = id;
      b.setAttribute('aria-pressed', id === lang);
      return b;
    }));
  section.append(langs);
  stage.prepend(section);
}

// Leaves the stage to the player.
export function close() {
  section?.remove();
  section = null;
  stage.classList.remove('desk');
}

export function home({ onSample }) {
  draw = t => {
    const art = el('div', { className: 'art', ariaHidden: 'true' });
    art.innerHTML = '<svg viewBox="0 0 120 60"><use href="#barbell"/></svg>';
    return el('section', { className: 'screen deskpage front' },
      masthead('h1'),
      el('p', { className: 'pitch', textContent: t.line }),
      art,
      el('div', { className: 'actions' }, link(t.connect), button(t.sample, onSample)),
      el('p', { className: 'small', textContent: t.reads }),
      el('p', { className: 'small legal' }, `${copy().legal} `,
        el('a', { href: getLang() === 'es' ? '/privacy#es' : '/privacy', textContent: copy().privacy })));
  };
  render();
}

// `text` gets the language's copy and answers [title, text]; `actions` are 'connect', 'retry', 'sample' and 'disconnect'.
export function notice({ text, actions, onSample, onRetry, onDisconnect }) {
  draw = t => {
    const [title, body] = text(copy());
    const make = {
      connect: () => link(t.connect),
      retry: () => button(t.retry, onRetry, 'main'),
      sample: () => button(t.sample, onSample),
      disconnect: () => button(t.disconnect, onDisconnect)
    };
    return el('section', { className: 'screen deskpage notice' },
      masthead(),
      el('h1', { textContent: title, tabIndex: -1 }),
      ...(body ? [el('p', { className: 'body', textContent: body })] : []),
      el('div', { className: 'actions' }, ...actions.map(name => make[name]())));
  };
  render();
  section.querySelector('h1').focus();
}

const PRESS = `<svg viewBox="0 0 200 210">
  <defs><clipPath id="out"><rect x="0" y="98" width="200" height="112"/></clipPath>
    <linearGradient id="fade" x2="0" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff"/></linearGradient>
    <mask id="in" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="58"><rect width="200" height="58" fill="url(#fade)"/></mask></defs>
  <g mask="url(#in)"><path class="feed" d="M46 0h108v112H46z" fill="#fff" stroke="currentColor" stroke-width="2"/></g>
  <path d="M14 30h18v98H14zM168 30h18v98h-18z" fill="currentColor"/>
  <g clip-path="url(#out)"><g class="web">
    <path d="M46 90h108v112H46z" fill="#fff" stroke="currentColor" stroke-width="2"/>
    <text x="100" y="116" text-anchor="middle">The Daily Bulk</text>
    <path d="M54 122h92M54 126h92" stroke="currentColor" stroke-width="1.5" fill="none"/>
    <path d="M54 132h92v12H54z" fill="#C8321F"/>
    <path d="M54 152h42M54 160h42M54 168h42M54 176h42M54 184h42M54 192h42M104 176h42M104 184h42M104 192h42" stroke="currentColor" stroke-width="3" opacity=".45" fill="none"/>
    <path d="M104 150h42v20h-42z" fill="currentColor" opacity=".25"/>
  </g></g>
  ${[58, 88].map((y, i) => `<g>
    <rect x="30" y="${y - 14}" width="140" height="28" rx="14" fill="currentColor"/>
    ${[44, 156].map(x => `<g class="gear${i ? ' back' : ''}"><circle cx="${x}" cy="${y}" r="10" fill="#F6EDDC"/><path d="M${x - 10} ${y}h20M${x} ${y - 10}v20" stroke="currentColor" stroke-width="3"/></g>`).join('')}
  </g>`).join('')}
</svg>`;

export function printing() {
  progress = [];
  draw = t => {
    const art = el('div', { className: 'press', ariaHidden: 'true' });
    art.innerHTML = PRESS;
    const bar = el('div', { className: 'meter', role: 'progressbar', ariaLabel: t.printing, ariaValueMin: '0' }, el('i'));
    return el('section', { className: 'screen deskpage printing' },
      masthead(),
      el('h1', { textContent: t.printing }),
      art, bar, el('p', { className: 'small tally' }));
  };
  render();
  const redraw = draw;
  // Changing the language must not lose the progress.
  draw = t => {
    const next = redraw(t);
    paint(next);
    return next;
  };
}

function paint(node) {
  const [done, total] = progress;
  if (!total) return;
  const text = copy().desk.pages(done, total), bar = node.querySelector('.meter');
  bar.ariaValueMax = total;
  bar.ariaValueNow = done;
  bar.ariaValueText = text;
  node.style.setProperty('--p', done / total);
  node.querySelector('.tally').textContent = text;
}

export function printed(done, total) {
  progress = [done, total];
  paint(section);
}
