/* ==========================================================================
   AAYREK INTERIORS — The designer who presents the six steps
   One drawn figure with moving joints. In every step she walks in, turns to the
   drawing and explains it. Each step has its own pose and something in her hand.
   Angles are in degrees: 0 hangs straight down, negative swings forward (right).
   ========================================================================== */
(function () {
  'use strict';

  const NAVY = '#0B1F3B';
  const FOLD = '#2A4468';
  const GOLD = '#DBB66A';
  const SAND = '#E4CD9C';
  const SAND_FAR = '#CDB27B';
  const IVORY = '#F7F3EB';
  const INK = '#1F1F1F';
  const HAIR = '#2B1D18';
  const SKIN = '#BD8259';
  const SKIN_SHADE = '#A46C46';

  const THIGH = 42;
  const SHIN = 40;
  const HIP = THIGH + SHIN + 6;

  /* ---- Things she holds ---- */
  const CLIPBOARD = `
    <g transform="rotate(-8)">
      <rect x="-17" y="-23" width="20" height="27" fill="${IVORY}" stroke="${NAVY}" stroke-width="1.3"/>
      <rect x="-11.5" y="-25.5" width="9" height="4.5" fill="${GOLD}"/>
      <path d="M-13.5 -16H-0.5M-13.5 -11H-0.5M-13.5 -6H-6" stroke="${NAVY}" stroke-width="1.1"/>
    </g>`;
  const TABLET = `
    <g transform="rotate(-8)">
      <rect x="-17" y="-23" width="20" height="27" fill="${IVORY}" stroke="${GOLD}" stroke-width="1.8"/>
      <rect x="-14" y="-20" width="14" height="9" fill="${GOLD}"/>
      <path d="M-14 -7H0M-14 -3H-6" stroke="${NAVY}" stroke-width="1.2"/>
    </g>`;
  const SWATCHES = `
    <g transform="translate(-1 2)" stroke="${NAVY}" stroke-width="0.9">
      <rect x="-4.5" y="-27" width="9" height="28" fill="#8A93A3" transform="rotate(-46)"/>
      <rect x="-4.5" y="-27" width="9" height="28" fill="${GOLD}" transform="rotate(-20)"/>
      <rect x="-4.5" y="-27" width="9" height="28" fill="${IVORY}" transform="rotate(6)"/>
    </g>`;
  const DRILL = `
    <g transform="translate(4 1) rotate(6)">
      <rect x="-9" y="-14" width="17" height="8.5" rx="1.5" fill="${GOLD}"/>
      <path d="M8 -12.5L13 -11V-8.5L8 -7Z" fill="${INK}"/>
      <path d="M13 -9.7H21" stroke="${INK}" stroke-width="1.5"/>
      <path d="M-7 -6H-1L-2.5 7H-8Z" fill="${NAVY}"/>
      <rect x="-10" y="6" width="10" height="4.5" fill="${GOLD}"/>
    </g>`;
  const KEY = `
    <g transform="translate(0 3)" stroke="${NAVY}" stroke-width="1.1">
      <circle cy="6" r="6.5" fill="${GOLD}"/>
      <circle cy="6" r="2.4" fill="${IVORY}"/>
      <path d="M-1.6 12.4H1.6V29H-1.6Z" fill="${GOLD}"/>
      <path d="M1.6 21H6V24H1.6ZM1.6 26H5V29H1.6Z" fill="${GOLD}"/>
    </g>`;

  /* far = the arm nearest the drawing, near = the arm nearest the visitor: [upper arm, forearm] */
  const POSES = {
    '01': { far: [-74, -22], near: [16, -112], nearHand: CLIPBOARD, wave: true },
    '02': { far: [-82, -14], near: [18, -116], nearHand: TABLET },
    '03': { far: [-66, -34], near: [14, -104], nearHand: SWATCHES },
    '04': { far: [-88, -12], near: [16, -112], nearHand: CLIPBOARD, helmet: true },
    '05': { far: [-82, -10], near: [10, -78], nearHand: DRILL, helmet: true },
    '06': { far: [-70, -14], near: [30, -96], farHand: KEY, farGrip: true },
  };

  /* ---- Drawing ---- */
  const limb = (top, end, length, fill) => {
    const a = top / 2;
    const b = end / 2;
    return `<path d="M${-a} 0L${-b} ${length}A${b} ${b} 0 0 0 ${b} ${length}L${a} 0A${a} ${a} 0 0 0 ${-a} 0Z" fill="${fill}"/>`;
  };

  const joint = (name, x, y, inner) => `<g transform="translate(${x} ${y})"><g data-j="${name}">${inner}</g></g>`;

  const leg = (side, x, fill) =>
    joint(`thigh-${side}`, x, -HIP,
      limb(17, 13, THIGH, fill) +
      joint(`shin-${side}`, 0, THIGH,
        `<path d="M-6.5 0A6.5 6.5 0 0 1 6.5 0L6.3 ${SHIN + 1.5}H-6.3Z" fill="${fill}"/>` +
        joint(`foot-${side}`, 0, SHIN,
          `<path d="M-5.6 1.5L-6 6H14C14 2.6 9.5 1.8 5.6 1.5Z" fill="${NAVY}"/>`)));

  const hand = (grip) =>
    grip
      ? `<path d="M-3.4 0C-4.4 4 -3.6 8.4 0 8.6C3.8 8.4 4.4 4 3.4 0Z" fill="${SKIN}"/>`
      : `<path d="M-3 0C-4 3 -3.6 6.4 -2.4 8L-1.6 15.4A1.35 1.35 0 0 0 1.1 15.4L1 9.4C2.8 9 3.8 6 3 0Z" fill="${SKIN}"/>
         <path d="M2.6 2.4C5 4 5.6 6.4 5 8.4" stroke="${SKIN}" stroke-width="2.2" stroke-linecap="round"/>`;

  /* upright = the arm's angle, taken back out so the thing she holds stands straight */
  const arm = (side, x, y, fill, held, grip, upright = 0) =>
    joint(`arm-${side}`, x, y,
      limb(11.5, 9.4, 28, fill) +
      joint(`fore-${side}`, 0, 28,
        `<g transform="translate(0 25)">${held ? `<g transform="translate(0 4) rotate(${-upright})">${held}</g>` : ''}${hand(grip)}</g>` +
        limb(9.4, 7.4, 21, fill) +
        `<path d="M-3.7 22.6H3.7L3.4 26H-3.4Z" fill="${IVORY}"/>`));

  const head = (helmet) => `
    <path d="M-4 4L-3.6 -9H4.4L4.6 4Z" fill="${SKIN_SHADE}"/>
    <circle cx="-9.4" cy="-13" r="6" fill="${HAIR}"/>
    <path d="M-8.4 -10C-10.6 -24 -5 -31.4 3 -31.4C10 -31.4 13.6 -26 12.6 -18L-2 -10Z" fill="${HAIR}"/>
    <path d="M-5.6 -20C-5 -27 11 -28.6 11.6 -18.6C11.8 -15 11.2 -11.8 9.8 -9.2C8.2 -6.2 5.4 -4 3.2 -4.2C-1 -4.6 -5.8 -10 -5.6 -20Z" fill="${SKIN}"/>
    <path d="M-7.6 -12C-9.6 -22 -6 -31 3 -31.2C9.4 -31.2 13.4 -26.4 12 -19.4C9.8 -20.4 7.4 -22.8 6.4 -26C4 -21.8 -1.4 -20.4 -4.4 -18.6C-4.8 -16 -5.6 -13.4 -7.6 -12Z" fill="${HAIR}"/>
    <ellipse cx="-4.8" cy="-14.6" rx="2" ry="2.7" fill="${SKIN}"/>
    <circle cx="-4.6" cy="-10.6" r="1.3" fill="${GOLD}"/>
    <g data-j="eyes"><ellipse cx="3.6" cy="-16" rx="1.05" ry="1.45" fill="${INK}"/><ellipse cx="9" cy="-16" rx="1" ry="1.45" fill="${INK}"/></g>
    <path d="M1.8 -19.4Q3.6 -20.5 5.2 -19.7M7.8 -19.7Q9.2 -20.4 10.4 -19.4" stroke="${HAIR}" stroke-width="0.95" stroke-linecap="round" fill="none"/>
    <path d="M7 -14.4L8 -11.7L6.4 -11.4" stroke="${SKIN_SHADE}" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M3.6 -8.9Q6.4 -6.5 8.8 -9.2" stroke="#7A3F2E" stroke-width="1.15" stroke-linecap="round" fill="none"/>
    ${helmet ? `
    <path d="M-9.4 -21C-10 -36 13.6 -37.4 14 -21Z" fill="${GOLD}"/>
    <path d="M-1 -32.4C1 -34 5 -34 7 -32.4L6.4 -21H-0.6Z" fill="${IVORY}" fill-opacity="0.45"/>
    <path d="M-10.6 -21.6H18.4L17.6 -18.8H-10.2Z" fill="${GOLD}"/>
    <path d="M-10.2 -18.8H17.6" stroke="${NAVY}" stroke-width="0.9" stroke-opacity="0.5"/>` : ''}`;

  const torso = `
    <path d="M-3 -53H9L8 -26H1Z" fill="${IVORY}"/>
    <path d="M-15 -47C-12 -51 -7 -52.6 -3 -53.4L7 -27L8 -28.5L9 -53.4C12 -52.6 14.4 -50.6 15 -47C14.8 -38 12.6 -30 12 -23C12.6 -11 14.6 0 15.6 11H-15.6C-15.4 -1 -12.6 -12 -12.4 -23C-13 -31 -14.8 -39 -15 -47Z" fill="${NAVY}"/>
    <path d="M-3 -53.4L-7 -46L-3 -42.6L7 -27M9 -53.4L12 -46.6L9 -43L8 -28.5" stroke="${FOLD}" stroke-width="1.2" fill="none" stroke-linejoin="round"/>
    <path d="M7.4 -27L8.6 11" stroke="${FOLD}" stroke-width="1.2"/>
    <circle cx="4.6" cy="-21" r="1.3" fill="${GOLD}"/>
    <circle cx="5" cy="-13" r="1.3" fill="${GOLD}"/>
    <path d="M-10.4 -35.6L-5 -36.6L-4.8 -33.4L-10.2 -32.4Z" fill="${GOLD}"/>`;

  function figure(step) {
    const p = POSES[step];
    return `
      <g class="j-guide" data-step="${step}">
        <ellipse cx="2" cy="1" rx="27" ry="3.4" fill="${NAVY}" fill-opacity="0.12"/>
        <g data-j="body">
          ${leg('far', 5, SAND_FAR)}
          ${leg('near', -3.5, SAND)}
          ${joint('torso', 0, -HIP,
            arm('far', 11.5, -45, '#081730', p.farHand, p.farGrip) +
            torso +
            joint('head', 2, -53, head(p.helmet)) +
            arm('near', -10.5, -45, NAVY, p.nearHand, true, p.near[0] + p.near[1]))}
        </g>
      </g>`;
  }

  /* ---- Movement ---- */
  const clamp01 = (n) => Math.min(1, Math.max(0, n));
  const smooth = (t) => t * t * (3 - 2 * t);
  const settle = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2); /* slight overshoot */
  const mix = (a, b, t) => a + (b - a) * t;
  const deg = (rad) => (rad * 180) / Math.PI;

  const STAND = 68;          /* where she stops */
  const WALK_IN = 126;       /* how far she walks */
  const WALK = 1500;
  const ARRIVE = WALK - 220; /* starts to raise her arm just before she stops */
  const HELLO = 1000;        /* the first step starts with a wave */

  /* Her footsteps, measured from where she stops. Each foot stays on its mark until
     its next step, so it never slides. at = where her body is when the foot lands. */
  const STEPS = {
    near: [{ at: -144, x: -122 }, { at: -60, x: -38, lift: -102 }, { at: 0, x: -5, lift: -20 }],
    far: [{ at: -186, x: -164 }, { at: -102, x: -80, lift: -144 }, { at: -20, x: 7, lift: -60 }],
  };
  const HIPS = { near: -3.5, far: 5 };
  const REACH = THIGH + SHIN - 0.3;

  /* Where a foot is when her body is at x, how high it is lifted, and its tilt */
  function footAt(side, x) {
    const steps = STEPS[side];
    let n = steps.length - 1;
    while (n > 0 && x <= steps[n].lift) n -= 1;
    const { at, lift } = steps[n];
    if (n === 0) return { x: steps[0].x, up: 0, tilt: 0 };
    const go = clamp01(((x - lift) / (at - lift) - 0.06) / 0.88);
    const far = (steps[n].x - steps[n - 1].x) / 84;
    return {
      x: mix(steps[n - 1].x, steps[n].x, smooth(go)),
      up: 10 * far * Math.sin(Math.PI * go),
      tilt: go === 0 || go === 1 ? 0 : 30 * far * Math.sin(Math.PI * 2 * go) * (go < 0.5 ? 1 : 0.4),
    };
  }

  function animate(root, pose) {
    const guide = root.querySelector('.j-guide');
    const joints = {};
    guide.querySelectorAll('[data-j]').forEach((g) => { joints[g.dataset.j] = g; });
    const turn = (name, angle) => joints[name].setAttribute('transform', `rotate(${angle.toFixed(2)})`);
    let lively = 0;

    /* ms = time since she came in. eager = the visitor is pointing at this step. */
    return function draw(ms, eager) {
      const w = clamp01(ms / WALK);
      const path = w < 0.65 ? w * 1.18 : mix(0.767, 1, 1 - Math.pow(1 - (w - 0.65) / 0.35, 1.9));
      const x = (path - 1) * WALK_IN;
      const walking = 1 - smooth(clamp01((path - 0.74) / 0.26));
      const swing = Math.sin((x / 84) * Math.PI * 2 + 1.1) * walking;
      const t = ms / 1000;
      lively += ((eager ? 1 : 0) - lively) * 0.08;

      /* Lower the hips until both feet reach the floor, then bend each knee to fit */
      const feet = ['near', 'far'].map((side) => {
        const foot = footAt(side, x);
        return { side, ...foot, dx: foot.x - x - HIPS[side] };
      });
      const hip = Math.min(...feet.map((f) => Math.sqrt(REACH * REACH - f.dx * f.dx) + f.up));
      feet.forEach(({ side, dx, up, tilt }) => {
        const dy = hip - up;
        const d = Math.min(REACH, Math.hypot(dx, dy));
        const bend = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d));
        const knee = Math.PI - Math.acos((THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN));
        const thigh = deg(-Math.atan2(dx, dy) - bend);
        turn(`thigh-${side}`, thigh);
        turn(`shin-${side}`, deg(knee));
        turn(`foot-${side}`, tilt - thigh - deg(knee));
      });
      joints.body.setAttribute('transform', `translate(0 ${(THIGH + SHIN - hip).toFixed(2)})`);
      guide.setAttribute('transform', `translate(${(STAND + x).toFixed(2)} ${FLOOR})`);
      guide.setAttribute('opacity', clamp01(ms / 260).toFixed(2));

      /* Arms swing while she walks, then she presents the drawing */
      const up = settle(clamp01((ms - ARRIVE) / 620));
      const beat = Math.sin(t * 1.9) * (2.2 + 4 * lively) + Math.sin(t * 5.2) * 3.5 * lively;
      let [farUpper, farFore] = pose.far;
      if (pose.wave) {
        const hello = 1 - smooth(clamp01((ms - WALK - HELLO + 320) / 420));
        farUpper = mix(farUpper, -122, hello);
        farFore = mix(farFore, -40 + Math.sin(t * 13) * 18, hello);
      }
      turn('arm-far', mix(-20 * swing, farUpper + beat * 0.6, up));
      turn('fore-far', mix(-16, farFore - beat * 1.3, up));
      turn('arm-near', pose.near[0] + 5 * swing);
      turn('fore-near', pose.near[1] + Math.sin(t * 1.3) * 1.6);

      /* Breathing, a small nod while she talks, and blinking */
      turn('torso', mix(-1.2, 3.4, walking) + Math.sin(t * 1.6) * 0.5);
      turn('head', mix(4, -2, up) + Math.sin(t * 1.1) * 1.4 + Math.sin(t * 4.3) * 1.6 * lively);
      const blink = ms % 3900 < 130 ? 0.12 : 1;
      joints.eyes.setAttribute('transform', `translate(0 ${(-16 * (1 - blink)).toFixed(2)}) scale(1 ${blink})`);
    };
  }

  const FLOOR = 206;
  const START_ART = 1350;    /* the drawing appears as she points at it */
  const START_TALK = 1950;

  /* Runs one step: she walks in, the drawing appears, then she speaks */
  function perform(card, step, delay) {
    const draw = animate(card, POSES[step]);
    const show = (name) => card.classList.add(name);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(60000, false);
      show('is-presenting');
      show('is-talking');
      return;
    }

    const wait = POSES[step].wave ? HELLO : 0;
    let began = 0;
    let visible = false;
    let running = false;
    let eager = false;
    draw(0, false);
    card.addEventListener('pointerenter', () => { eager = true; });
    card.addEventListener('pointerleave', () => { eager = false; });

    function tick(now) {
      if (!visible) { running = false; return; }
      const ms = now - began;
      if (ms >= 0) draw(ms, eager);
      if (ms > START_ART + wait) show('is-presenting');
      if (ms > START_TALK + wait) show('is-talking');
      requestAnimationFrame(tick);
    }

    /* She only moves while she can be seen */
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible || running) return;
      if (!began && entry.intersectionRatio < 0.35) return;
      if (!began) began = performance.now() + delay;
      running = true;
      requestAnimationFrame(tick);
    }, { threshold: [0, 0.35] }).observe(card.querySelector('.j-art'));
  }

  window.AAYREK_GUIDE = { figure, perform };
})();
