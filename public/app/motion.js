// GSAP moves what CSS cannot do cleanly: numbers that count and the podium. Entrances stay in CSS.
// The HTML already holds the finished look, so without GSAP or with reduced motion nothing is missing.

const span = (text, cls = '') => Object.assign(document.createElement('span'), { textContent: text, className: cls });
const mix = (a, b, amount) => a + (b - a) * amount;

const TURN = .2; // a digit never takes longer than this to turn

// The second in which a counter reaches each number from 1 to `steps`: quick at first, slower near the end.
export function arrivals(steps, secs) {
  const power = steps < 12 ? 1.5 : 3;
  return Array.from({ length: steps }, (_, i) => secs * (1 - (1 - (i + 1) / steps) ** (1 / power)));
}

// What the counter shows at second `t`: how many turns are done, how much of the next one, and turns per second.
export function turning(times, t) {
  const done = times.findLastIndex(time => time <= t) + 1;
  if (done === times.length) return { done, part: 0, speed: 0 };
  const gap = times[done] - (times[done - 1] ?? 0), turn = Math.min(TURN, gap);
  return { done, part: Math.max(0, 1 - (times[done] - t) / turn), speed: 1 / gap };
}

// What one digit of the odometer shows between `n` and `n + 1`. `place` is 0 for the last digit;
// empty means that the number is not that long yet.
export function wheel(n, place, places) {
  const digit = value => value >= 10 ** place || (value >= 0 && place <= places) ? String(Math.floor(value / 10 ** place) % 10) : '';
  const now = digit(n), next = digit(n + 1);
  return { now, next, moves: now !== next };
}

// An odometer on top of the real number, one wheel per digit. It returns the function that draws it.
function odometer(number, longest = number.textContent) {
  const real = span(number.textContent), window = span('', 'reel'), probe = span('', 'probe');
  window.ariaHidden = 'true';
  number.replaceChildren(real, window);

  // Widths in em, measured large so rounding does not show
  number.append(probe);
  const width = { '': 0 };
  for (const c of '0123456789.') { probe.textContent = c; width[c] = probe.offsetWidth / 1000; }
  probe.remove();

  const places = (longest.split('.')[1] ?? '').length;
  const wheels = Array.from({ length: longest.replace('.', '').length }, (_, place) => {
    const box = span('', 'wheel'), now = span(''), next = span('');
    box.append(now, next);
    return { place, box, now, next };
  }).reverse();
  const point = places ? span('.', 'wheel') : null;
  window.append(...wheels.map(w => w.box), ...(point ? [point] : []));

  return (n, part = 0, speed = 0) => {
    const turns = wheels.map(({ place }) => {
      const turn = wheel(n, place, places);
      const moved = turn.moves ? part : 0;
      return { ...turn, moved, size: mix(width[turn.now], width[turn.next], turn.moves ? Math.min(1, part) : 0) };
    });
    let x = -(turns.reduce((sum, turn) => sum + turn.size, 0) + (point ? width['.'] : 0)) / 2;
    turns.forEach(({ now, next, moves, moved, size }, i) => {
      const w = wheels[i];
      w.now.textContent = now;
      w.next.textContent = moves ? next : '';
      w.now.style.transform = `translateY(${-100 * moved}%)`;
      w.next.style.transform = `translateY(${100 * (1 - moved)}%)`;
      w.box.style.transform = `translateX(${x + size / 2}em)`;
      // Blur only what is too fast to read; a slow number has to be sharp.
      w.box.className = 'wheel' + (!moved || speed < 14 ? '' : speed < 40 ? ' fast' : ' faster');
      x += size;
      if (point && w.place === places) {
        point.style.transform = `translateX(${x + width['.'] / 2}em)`;
        x += width['.'];
      }
    });
  };
}

const whole = text => Math.round(text.replace('.', ''));
const showReal = (number, yes) => number.classList.toggle('counting', !yes);

// From nothing to 0, and from there through every number up to the real one.
function countUp(tl, number) {
  const steps = whole(number.textContent), start = +number.dataset.at, enter = .15;
  const draw = odometer(number);
  const times = [enter, ...arrivals(steps, +number.dataset.secs).map(time => time + enter)];
  const end = times.at(-1), settle = .25, pop = gsap.parseEase('back.out(2.2)');
  const last = Math.min(TURN, end - (times.at(-2) ?? 0));
  const clock = { t: 0 };
  const frame = () => {
    // The last digit goes a little too far and comes back, so the number lands.
    if (clock.t > end - last) draw(steps - 1, pop(Math.min(1, (clock.t - end + last) / (last + settle))));
    else {
      const { done, part, speed } = turning(times, clock.t);
      draw(done - 1, part, speed);
    }
    showReal(number, clock.t >= end + settle);
  };
  frame();
  tl.to(clock, { t: end + settle, duration: end + settle, ease: 'none', onUpdate: frame }, start);
}

const land = (tl, step, at) => tl
  .to(step, { yPercent: 0, xPercent: 0, rotation: 0, duration: .24, ease: 'power2.in' }, at)
  .to(step, { yPercent: -3, duration: .07, ease: 'power1.out', yoyo: true, repeat: 1 }, at + .24);

function podium(tl, track) {
  const steps = [...track.children], last = steps.pop();
  for (const step of steps) {
    tl.set(step, { yPercent: -150, immediateRender: true }, 0);
    land(tl, step, +step.dataset.at);
  }
  // Where the camera starts: weeks 1 to 5 in view, or 1 to 4 if there are only 5 (`steps` no longer has the last one).
  // A bit more than a gap further, so not even the edge of the next week shows.
  const gap = steps[1].offsetLeft - steps[0].offsetWidth;
  const hidden = steps.at(steps.length > 4 ? -4 : 1).offsetLeft + gap * 1.4;
  tl.fromTo(track, { x: hidden }, { x: 0, duration: +track.dataset.secs, ease: 'sine.inOut' }, +track.dataset.at);

  // The last week never waits for its turn: the camera finds it already trying to go up.
  // It gains and loses ground, shaking, and then falls to the same number.
  const start = +track.dataset.try, fall = +track.dataset.fall, climb = fall - start;
  tl.to(last, { keyframes: { yPercent: [0, -9, -6, -15, -11, -21], easeEach: 'sine.inOut' }, duration: climb }, start)
    .fromTo(last, { xPercent: -3, rotation: -1 }, { xPercent: 4, rotation: 2.5, duration: .09, ease: 'sine.inOut', yoyo: true, repeat: Math.floor(climb / .09) - 1, immediateRender: false }, start);
  land(tl, last, fall);

  const number = last.querySelector('.number'), { top } = track.dataset;
  const from = whole(number.textContent), rise = whole(top) - from;
  const draw = odometer(number, top), times = arrivals(rise, climb - .15), up = { t: 0 }, down = { n: rise };
  tl.to(up, {
    t: climb, duration: climb, ease: 'none', onUpdate() {
      const { done, part, speed } = turning(times, up.t);
      draw(from + done, part, speed);
      showReal(number, false);
    }
  }, start).to(down, {
    n: 0, duration: .3, ease: 'power2.in', onUpdate() {
      const n = Math.floor(down.n);
      draw(from + n, down.n - n, rise / .3);
      showReal(number, !down.n);
    }
  }, fall);
}

export function play(screen) {
  if (!window.gsap) return null;
  const tl = gsap.timeline();
  for (const number of screen.querySelectorAll('[data-secs].number')) countUp(tl, number);
  const track = screen.querySelector('.track');
  if (track) podium(tl, track);
  return tl;
}
