// The finished HTML of a scene, for the player and for the shared picture.
export function build({ bg, fg, accent = fg, cls, html, texts }, tone, still) {
  const screen = document.createElement('section');
  screen.className = `screen ${tone} ${cls}` + (still ? ' still' : '');
  if (!cls.includes('cork')) screen.style.background = bg;
  screen.style.color = fg;
  screen.style.setProperty('--accent', accent);
  screen.innerHTML = html;
  for (const el of screen.querySelectorAll('[data-t]')) el.textContent = texts[el.dataset.t];
  return screen;
}

// Long texts: shrink the type until everything is inside the frame.
export function fit(screen) {
  const style = getComputedStyle(screen);
  const room = screen.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const first = screen.firstElementChild, last = screen.lastElementChild;
  const tooBig = () => last.offsetTop + last.offsetHeight - first.offsetTop > room
    || [...screen.querySelectorAll('.head')].some(el => el.scrollWidth > el.clientWidth + 1);
  for (let k = 1; k > .45 && tooBig(); k -= .05) screen.style.setProperty('--k', k);
}
