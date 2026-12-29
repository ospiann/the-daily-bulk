import { buildEdition } from '../engine/edition.js';
import { start } from './player.js';
import { sample } from './sample.js';
import { makeScreens } from './screens.js';

const now = new Date();
const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
const edition = { ...buildEdition({ ...sample(now), now, timeZone }), sample: true };

// Screens measure their text, so the fonts have to be there first.
await Promise.allSettled(['400 1em Anton', '400 1em "Covered By Your Grace"', '850 1em "Roboto Serif Variable"', '700 1em "Libre Franklin Variable"']
  .map(font => document.fonts.load(font)));

// Only for exercises whose weights do not tell their unit.
const unit = navigator.language === 'en-US' ? 'lb' : 'kg';
start({ makeScreens: tone => makeScreens(edition, tone, unit) });
