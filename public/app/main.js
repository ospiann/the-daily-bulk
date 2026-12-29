import { buildEdition } from '../engine/edition.js';
import * as EN from '../engine/texts.js';
import * as ES from '../engine/texts-es.js';
import { close, home, notice, printed, printing, setup } from './desk.js';
import { clearHistory, disconnect, expire, FIRST_WEEK, HINT, loadHistory, readHevy, saveHistory } from './hevy.js';
import { start, stop } from './player.js';
import { sample } from './sample.js';
import { makeScreens } from './screens.js';

// Browsers can block localStorage; the language is then guessed again next time.
const stored = {
  get: key => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* not saved */ } }
};

const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
// Only for exercises whose weights do not tell their unit.
const unit = navigator.language === 'en-US' ? 'lb' : 'kg';
const saved = stored.get('lang');
let lang = ['en', 'es'].includes(saved) ? saved : navigator.language.startsWith('es') ? 'es' : 'en';
const setLang = next => { lang = next; stored.set('lang', next); };

function play(edition) {
  close();
  start({ makeScreens: (tone, lang) => makeScreens(edition, tone, unit, lang), lang, setLang });
}

function playSample() {
  const now = new Date();
  play({ ...buildEdition({ ...sample(now), now, timeZone }), sample: true });
}

const ACTIONS = {
  denied: ['connect', 'sample'], login: ['connect', 'sample'], session: ['connect', 'sample'],
  limit: ['retry', 'sample'], hevy: ['retry', 'sample'], setup: ['sample'],
  offline: ['retry'], disconnected: ['connect', 'sample']
};
const show = (name, onRetry = read) => open({ text: ui => ui.desk[name], actions: ACTIONS[name], onSample: playSample, onRetry, onDisconnect: leave });

// A notice takes the stage from the player.
function open(options) {
  stop();
  notice(options);
}

function build(history) {
  const { status, firstWeek, ...edition } = buildEdition({ ...history, now: new Date(), timeZone, firstWeek: stored.get(FIRST_WEEK) });
  stored.set(FIRST_WEEK, firstWeek);
  if (status === 'edition') return play(edition);
  const key = status === 'new' ? 'NEW_ACCOUNT' : 'QUIET_DAYS';
  open({ text: () => [(lang === 'es' ? ES : EN)[key]], actions: ['sample', 'disconnect'], onSample: playSample, onDisconnect: leave });
}

async function read() {
  printing();
  try {
    const history = await readHevy({ onProgress: printed });
    saveHistory(history);
    stored.set(HINT, '1');
    build(history);
  } catch (error) {
    const code = error.code ?? 'hevy';
    if (!error.code) console.error(error);
    if (code === 'session') expire();
    show(code);
  }
}

async function leave() {
  if (await disconnect()) show('disconnected');
  else show('offline', leave);
}

const params = new URLSearchParams(location.search);
const connected = params.has('connected');
const failed = params.has('error')
  ? ['denied', 'setup'].find(name => name === params.get('error')) ?? 'login'
  : null;
if (connected || failed) history.replaceState(null, '', location.pathname);

setup({ getLang: () => lang, setLang });
document.querySelector('#stage').addEventListener('click', e => { if (e.target.closest('[data-disconnect]')) leave(); });

// Screens measure their text, so the fonts have to be there first.
await Promise.allSettled(['400 1em Anton', '400 1em "Covered By Your Grace"', '850 1em "Roboto Serif Variable"', '700 1em "Libre Franklin Variable"']
  .map(font => document.fonts.load(font)));

if (connected) clearHistory(); // it may be another account
const cached = loadHistory();
if (cached) {
  try { build(cached); } catch (error) { console.error(error); clearHistory(); show('hevy'); }
} else if (connected || stored.get(HINT)) read();
else if (failed) show(failed);
else home({ onSample: playSample });
