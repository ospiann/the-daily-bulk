// GSAP moves what CSS cannot do cleanly: numbers that count and the podium. Entrances stay in CSS.
// The HTML already holds the finished look, so without GSAP or with reduced motion nothing is missing.

const span = (text, cls = '') => Object.assign(document.createElement('span'), { textContent: text, className: cls });

// One value leaves and the next one takes its place; numbers going up come from below.
function swap(tl, out, into, at, secs, up = 1, vars = {}) {
  tl.to(out, { yPercent: -45 * up, autoAlpha: 0, duration: secs * .6, ease: 'none' }, at)
    .fromTo(into, { yPercent: 55 * up, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: secs, ease: 'power1.out', ...vars }, at);
}

function passing(number, values) {
  const spans = values.map(value => span(value, 'passing'));
  for (const s of spans) s.ariaHidden = 'true';
  number.append(...spans);
  return spans;
}

function countUp(tl, number) {
  const digits = [...number.textContent].map(c => span(c));
  number.replaceChildren(...digits);
  const values = passing(number, number.dataset.count.split(',').filter(Boolean));
  // Blur only where it is fast; a slow number has to be sharp.
  values.slice(0, Math.floor(values.length / 2)).forEach(value => value.classList.add('fast'));
  const start = +number.dataset.at, secs = +number.dataset.secs;
  // Quick at first and slower near the end
  const when = i => start + secs * (i / (values.length || 1)) ** 1.5;
  values.forEach((value, i) => swap(tl, values[i - 1] ?? [], value, when(i), Math.min(.2, when(i + 1) - when(i))));
  swap(tl, values.at(-1) ?? [], digits, start + secs, .2, 1, { duration: .5, ease: 'back.out(2)', stagger: .05 });
}

const land = (tl, step, at) => tl
  .to(step, { yPercent: 0, xPercent: 0, rotation: 0, duration: .24, ease: 'power2.in' }, at)
  .to(step, { yPercent: -3, duration: .07, ease: 'power1.out', yoyo: true, repeat: 1 }, at + .24);

function podium(tl, track) {
  const steps = [...track.children], last = steps.at(-1);
  for (const step of steps) {
    tl.set(step, { yPercent: -150, immediateRender: true }, 0);
    land(tl, step, +step.dataset.at);
  }
  if (steps.length > 5) {
    tl.fromTo(track, { x: steps.at(-5).offsetLeft }, { x: 0, duration: +track.dataset.secs, ease: 'sine.inOut' }, +track.dataset.at);
  }

  // Up, shaking more and more; then back to where it was, with the same number.
  const start = +track.dataset.try, climb = 1.3, fall = start + climb + .2;
  tl.to(last, { yPercent: -20, duration: climb, ease: 'power1.inOut' }, start)
    .fromTo(last, { xPercent: -3, rotation: -1 }, { xPercent: 4, rotation: 2.5, duration: .09, ease: 'sine.inOut', yoyo: true, repeat: 15, immediateRender: false }, start);
  land(tl, last, fall);

  const number = last.querySelector('.number'), real = span(number.textContent);
  number.replaceChildren(real);
  const higher = passing(number, track.dataset.higher.split(','));
  const beat = climb / higher.length;
  higher.forEach((value, i) => swap(tl, higher[i - 1] ?? real, value, start + i * beat, Math.min(.18, beat)));
  swap(tl, higher.at(-1), real, fall, .24, -1, { ease: 'back.out(2)', duration: .4, immediateRender: false });
}

export function play(screen) {
  const { gsap } = window;
  if (!gsap) return null;
  const tl = gsap.timeline();
  for (const number of screen.querySelectorAll('[data-count]')) countUp(tl, number);
  const track = screen.querySelector('.track');
  if (track) podium(tl, track);
  return tl;
}
