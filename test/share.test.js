import assert from 'node:assert/strict';
import test from 'node:test';
import { previewEdition } from '../preview/items.js';
import { makeScreens } from '../public/app/screens.js';
import { deliver } from '../public/app/share.js';

const files = [{ name: 'the-daily-bulk-1.png' }];

// A made-up browser: `answer` is the name of the error of its share menu, if any.
function browser(t, { touch = true, answer, canShare = () => true } = {}) {
  const log = [];
  t.mock.method(URL, 'createObjectURL', () => 'blob:1');
  t.mock.method(globalThis, 'setTimeout', () => 0);
  const share = async () => { log.push('menu'); if (answer) throw Object.assign(new Error(), { name: answer }); };
  const fakes = {
    matchMedia: () => ({ matches: touch }),
    navigator: { canShare, share },
    document: { createElement: () => ({ click() { log.push(this.download); } }) }
  };
  for (const [name, value] of Object.entries(fakes)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : delete globalThis[name]);
  }
  return log;
}

test('a phone opens its menu, and closing it is not an error', async t => {
  for (const answer of [undefined, 'AbortError']) {
    const log = browser(t, { answer });
    assert.equal(await deliver(files), true);
    assert.deepEqual(log, ['menu']);
  }
});

test('a menu that needs a new tap asks for it once, and then the picture is downloaded', async t => {
  const log = browser(t, { answer: 'NotAllowedError' });
  assert.equal(await deliver(files), false);
  assert.deepEqual(log, ['menu']);
  assert.equal(await deliver(files, true), true);
  assert.deepEqual(log, ['menu', 'menu', files[0].name]);
});

test('without a menu for files, or on a computer, the picture is downloaded', async t => {
  for (const options of [{ canShare: null }, { canShare: () => false }, { touch: false }]) {
    const log = browser(t, options);
    assert.equal(await deliver(files), true);
    assert.deepEqual(log, [files[0].name]);
  }
});

test('every news and message can be shared, but not the opening or the ending', () => {
  for (const tone of ['light', 'hevy']) {
    const screens = makeScreens(previewEdition({}), tone, 'kg');
    assert.deepEqual([screens[0], screens.at(-1)].map(s => s.section), ['', '']);
    assert.ok(screens.slice(1, -1).every(s => s.section));
    assert.match(screens.at(-1).html, /data-share/);
  }
});
