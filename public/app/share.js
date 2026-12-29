// Turns a finished scene into a 1080 × 1920 PNG and hands it to the phone. Nothing leaves the browser:
// the browser itself draws the same HTML and CSS, inside an SVG.
import { build, fit } from './page.js';

const WIDTH = 1080, HEIGHT = 1920;

const get = async path => {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res;
};
const dataUrl = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

// An SVG picture cannot ask for files, so the fonts travel inside its styles.
let styles;
export function loadStyles() {
  styles ??= (async () => {
    const css = (await Promise.all(['fonts', 'base', 'scenes'].map(async name => (await get(`/css/${name}.css`)).text()))).join('\n');
    const paths = [...new Set([...css.matchAll(/url\('(\/fonts\/[^']+)'\)/g)].map(match => match[1]))];
    const fonts = new Map(await Promise.all(paths.map(async path => [path, await dataUrl(await (await get(path)).blob())])));
    return css.replace(/url\('(\/fonts\/[^']+)'\)/g, (_, path) => `url('${fonts.get(path)}')`);
  })().catch(error => { styles = null; throw error; });
  return styles;
}

// The drawings live in the page: take the ones that this scene uses, and the ones that those use.
function drawings(root, found = new Map()) {
  for (const use of root.querySelectorAll('use')) {
    const id = use.getAttribute('href').slice(1), symbol = document.getElementById(id);
    if (!symbol || found.has(id)) continue;
    found.set(id, symbol.cloneNode(true));
    drawings(symbol, found);
  }
  return [...found.values()];
}

// XML refuses these characters, and exercise names are written by the user.
const clean = xml => xml.replace(/[\0-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF\p{Cs}]/gu, '');

export async function picture(scene, tone, name, credit) {
  const css = await loadStyles();
  const shot = document.createElement('div');
  shot.className = 'shot';
  shot.innerHTML = '<p class="folio"><b>The Daily Bulk</b><span></span><small></small></p>';
  shot.querySelector('span').textContent = location.host;
  shot.querySelector('small').textContent = credit;
  shot.firstChild.classList.add(tone);
  shot.firstChild.style.cssText = `background:${scene.fg};color:${scene.bg}`;
  const screen = build(scene, tone, true);
  shot.prepend(screen);

  // It has to be in the page to be measured.
  const desk = document.createElement('div');
  desk.className = 'darkroom';
  desk.inert = true;
  desk.append(shot);
  document.body.append(desk);
  fit(screen);
  desk.remove();

  const symbols = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  symbols.style.cssText = 'position:absolute;width:0;height:0';
  symbols.append(...drawings(shot));
  const style = document.createElement('style');
  style.textContent = css;
  shot.prepend(style, symbols);

  const html = clean(new XMLSerializer().serializeToString(shot));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}"><foreignObject width="${WIDTH}" height="${HEIGHT}">${html}</foreignObject></svg>`;
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  canvas.getContext('2d').drawImage(image, 0, 0);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  canvas.width = canvas.height = 0; // Safari keeps the memory otherwise
  if (!blob) throw new Error('No picture');
  return new File([blob], name, { type: 'image/png' });
}

// False when the browser wants a new tap before it opens its menu.
export async function deliver(files, tappedAgain) {
  // Only phones and tablets: on a computer a file is more useful than the share menu.
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return true; // the reader closed the menu
      if (!tappedAgain) return false;
    }
  }
  for (const file of files) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    // Browsers drop downloads that start at the same moment.
    if (files.length > 1) await new Promise(resolve => setTimeout(resolve, 250));
  }
  return true;
}
