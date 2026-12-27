/* ==========================================================================
   AAYREK INTERIORS — Custom furniture scroll scene (home page)
   The section stays on screen while the visitor scrolls. The cards stand in one
   line that moves left, and the card in the middle is always raised as the hero.
   Works out everything from the scroll position, so it needs no library.
   Visitors who prefer reduced motion, and very short screens, get the plain grid.
   ========================================================================== */
(function () {
  'use strict';

  const strip = document.getElementById('furniture');
  const rail = document.getElementById('fnCards');
  const pager = document.getElementById('fnPager');
  if (!strip || !rail || !pager) return;

  const D = window.AAYREK_DATA;
  const cards = Array.from(rail.children);
  const last = cards.length - 1;
  const allowed = window.matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 540px)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  pager.innerHTML = D.furniture
    .map((f) => `<button type="button" class="fn-tick" aria-label="Show ${f.name}"><span>${f.name}</span></button>`)
    .join('');
  const ticks = Array.from(pager.children);
  strip.style.setProperty('--items', cards.length);

  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const ease = (t) => t * t * (3 - 2 * t);

  let pos = 0;            /* which card is in the middle: 0 = first, 1.5 = halfway from second to third */
  let open = 0;           /* 0 = cards stacked behind the hero, 1 = fully fanned out */
  let tilt = { x: 0, y: 0 };
  let pointer = { x: 0, y: 0 };
  let lastScroll = 0;
  let lastFrame = 0;
  let frame = 0;
  let near = false;

  /* Where the scroll position puts the line */
  function read() {
    const box = strip.getBoundingClientRect();
    const view = window.innerHeight;
    return {
      raw: clamp(-box.top / Math.max(1, box.height - view), 0, 1) * last,
      open: ease(clamp((view - box.top) / view, 0, 1)),
    };
  }

  /* Each card holds the middle for a while, then hands over to the next.
     When scrolling stops part-way, the nearest card takes the middle. */
  function targetFor(raw, now) {
    if (now - lastScroll > 150) return Math.round(raw);
    const i = Math.floor(raw);
    return i + ease(clamp((raw - i - 0.18) / 0.64, 0, 1));
  }

  function draw() {
    cards.forEach((card, i) => {
      /* The line is a loop, so there is always a card on both sides of the hero */
      let d = i - pos;
      if (d > cards.length / 2) d -= cards.length;
      if (d < -cards.length / 2) d += cards.length;

      const side = Math.sign(d);
      const away = Math.abs(d);
      const step = Math.min(away, 1);
      const beyond = Math.max(away - 1, 0);
      const hero = 1 - ease(step);

      const x = side * (step * 117 + beyond * 134) * (0.35 + 0.65 * open);
      const z = -(step * 0.62 + beyond * 0.2);
      const turn = -side * (step * 32 + Math.min(beyond, 1) * 6) * open + tilt.x * 7 * hero;

      card.style.transform =
        `translate3d(calc(-50% + ${x.toFixed(2)}%), calc(var(--h) * var(--drop) * ${(1 - hero).toFixed(4)}), calc(var(--w) * ${z.toFixed(4)})) ` +
        `rotateY(${turn.toFixed(2)}deg) rotateX(${(-tilt.y * 5 * hero).toFixed(2)}deg)`;
      card.style.setProperty('--hero', hero.toFixed(3));
      card.style.setProperty('--slide', (clamp(d, -1.5, 1.5) * -5).toFixed(2) + '%');

      const seen = clamp((2.9 - away) / 0.6, 0, 1);
      card.style.opacity = seen === 1 ? '' : seen.toFixed(3);
      card.style.visibility = seen ? '' : 'hidden';
      card.style.zIndex = 10 - Math.round(away * 2); /* clicks follow this order, not the 3D depth */
      card.classList.toggle('is-hero', away < 0.5);

      ticks[i].style.setProperty('--on', hero.toFixed(3));
      ticks[i].setAttribute('aria-pressed', String(away < 0.5));
    });
  }

  function jump() {
    const now = read();
    pos = Math.round(now.raw);
    open = now.open;
    draw();
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    lastFrame = now;
    const at = read();
    const target = targetFor(at.raw, now);
    const follow = 1 - Math.exp(-dt * 9);

    pos += (target - pos) * follow;
    open += (at.open - open) * follow;
    tilt.x += (pointer.x - tilt.x) * follow;
    tilt.y += (pointer.y - tilt.y) * follow;

    const still =
      now - lastScroll > 400 &&
      Math.abs(target - pos) < 0.001 &&
      Math.abs(at.open - open) < 0.001 &&
      Math.abs(pointer.x - tilt.x) + Math.abs(pointer.y - tilt.y) < 0.004;
    if (still) {
      pos = target;
      open = at.open;
    }
    draw();
    frame = still || !near ? 0 : requestAnimationFrame(tick);
  }

  function wake() {
    if (frame || !near || !strip.classList.contains('is-stage')) return;
    lastFrame = performance.now();
    frame = requestAnimationFrame(tick);
  }

  /* Scroll the page to the point where this card is the hero */
  function show(i) {
    const run = strip.offsetHeight - window.innerHeight;
    const top = Math.round(window.scrollY + strip.getBoundingClientRect().top + (clamp(i, 0, last) / last) * run);
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.scrollTo(top, 0);
    else window.scrollTo({ top, behavior: 'smooth' });
  }

  function setMode() {
    const on = allowed.matches;
    strip.classList.toggle('is-stage', on);
    pager.hidden = !on;
    if (on) {
      jump();
      return;
    }
    cards.forEach((card) => {
      card.removeAttribute('style');
      card.classList.remove('is-hero');
    });
  }

  window.addEventListener('scroll', () => {
    lastScroll = performance.now();
    wake();
  }, { passive: true });
  window.addEventListener('resize', wake);

  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    if (!strip.classList.contains('is-stage')) return;
    if (near && !frame) jump();
    wake();
  }, { rootMargin: '30% 0px' }).observe(strip);

  /* Coming back to this page: put the right card in the middle before the first frame */
  window.addEventListener('pagereveal', () => strip.classList.contains('is-stage') && jump(), { capture: true });

  ticks.forEach((button, i) => button.addEventListener('click', () => show(i)));
  rail.addEventListener('focusin', (e) => {
    const card = e.target.closest('.fn-card');
    if (card && card.matches(':focus-visible') && strip.classList.contains('is-stage')) show(cards.indexOf(card));
  });

  /* The hero leans gently towards the pointer */
  if (finePointer) {
    rail.addEventListener('pointermove', (e) => {
      const box = rail.getBoundingClientRect();
      pointer.x = clamp(((e.clientX - box.left) / box.width - 0.5) * 2, -1, 1);
      pointer.y = clamp(((e.clientY - box.top) / box.height - 0.5) * 2, -1, 1);
      wake();
    });
    rail.addEventListener('pointerleave', () => {
      pointer = { x: 0, y: 0 };
      wake();
    });
  }

  /* On a phone, a sideways swipe also moves the line */
  let touch = null;
  rail.addEventListener('touchstart', (e) => { touch = e.changedTouches[0]; }, { passive: true });
  rail.addEventListener('touchend', (e) => {
    if (!touch || !strip.classList.contains('is-stage')) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) show(Math.round(pos) - Math.sign(dx));
  }, { passive: true });

  allowed.addEventListener('change', setMode);
  setMode();
})();
