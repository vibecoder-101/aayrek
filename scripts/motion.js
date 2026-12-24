/* ==========================================================================
   AAYREK INTERIORS — Awwwards-Grade Architectural Motion Engine
   Stack: Lenis smooth inertia + GSAP 3.12 + ScrollTrigger
   Principles: Weighted physics, aperture clip-path reveals, internal parallax,
               masked typographic lines, drafting hairlines, zero CLS, and
               full reduced-motion support.
   ========================================================================== */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const hasLenis = typeof window.Lenis !== 'undefined';

  let lenis = null;

  /* Safe public bridge consumed by app.js */
  const bridge = {
    pause() {
      if (lenis) lenis.stop();
    },
    resume() {
      if (lenis) lenis.start();
    },
    scrollTo(target, offset = -68) {
      if (lenis && !reduceMotion) {
        lenis.scrollTo(target, { offset, duration: 1.25, easing: expOut });
      } else {
        const el = typeof target === 'string' ? document.querySelector(target) : target;
        if (typeof target === 'number') window.scrollTo({ top: target, behavior: target ? 'smooth' : 'auto' });
        else if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    },
    refresh() {
      if (hasGsap) {
        window.ScrollTrigger.refresh();
      }
    },
  };
  window.AAYREK_MOTION = bridge;

  /* Custom weighted architectural deceleration curve */
  function expOut(t) {
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  /* Guarantee visibility if reduced-motion or CDN fallback */
  function revealAllStatic() {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'));
  }

  if (reduceMotion || !hasGsap) {
    revealAllStatic();
    return;
  }

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add('has-motion');

  /* Disable legacy CSS reveal fade on elements GSAP choreographs */
  document.querySelectorAll('.reveal').forEach((el) => {
    el.classList.add('is-visible');
    el.style.transition = 'none';
  });

  /* ------------------------------------------------------------------------
     1. Lenis Smooth Inertia Scroll (Desktop/Precision Pointer)
     ------------------------------------------------------------------------ */
  if (hasLenis && !isTouch) {
    document.documentElement.classList.add('lenis-active');
    lenis = new window.Lenis({
      duration: 1.18,
      easing: expOut,
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.5,
    });

    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* Intercept in-page anchor links cleanly */
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      if (href === '#top') {
        e.preventDefault();
        bridge.scrollTo(0, 0);
        return;
      }
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        bridge.scrollTo(target, -64);
      }
    });
  });

  /* ------------------------------------------------------------------------
     2. Header Brass Reading-Elevation Hairline Progress
     ------------------------------------------------------------------------ */
  const progressBar = document.getElementById('scrollProgress');
  if (progressBar) {
    gsap.fromTo(
      progressBar,
      { scaleX: 0 },
      {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.15,
        },
      }
    );
  }

  /* ------------------------------------------------------------------------
     3. Active Section Nav Underline Tracking
     ------------------------------------------------------------------------ */
  const navMap = [
    { sel: '#top', link: '.nav-links > a[href="#top"]' },
    { sel: '#packages', link: '.nav-links > a[href="#packages"]' },
    { sel: '#services', link: '.nav-trigger' },
    { sel: '#materials', link: '.nav-links > a[href="materials.html"]' },
    { sel: '#journey', link: '.nav-links > a[href="#journey"]' },
    { sel: '#about', link: '.nav-links > a[href="about.html"]' },
    { sel: '#consultation', link: '.nav-links > a[href="#consultation"]' },
  ];
  const allNavLinks = document.querySelectorAll('.nav-links > a, .nav-trigger');

  navMap.forEach(({ sel, link }) => {
    const sec = document.querySelector(sel);
    const a = document.querySelector(link);
    if (!sec || !a) return;
    ScrollTrigger.create({
      trigger: sec,
      start: 'top 46%',
      end: 'bottom 46%',
      onToggle: (self) => {
        if (self.isActive) {
          allNavLinks.forEach((n) => n.classList.remove('is-current'));
          a.classList.add('is-current');
        }
      },
    });
  });

  /* Clear active underline inside Hero/Studio */
  const heroSec = document.getElementById('top');
  if (heroSec) {
    ScrollTrigger.create({
      trigger: heroSec,
      start: 'top top',
      end: 'bottom 40%',
      onEnter: () => allNavLinks.forEach((n) => n.classList.remove('is-current')),
      onEnterBack: () => allNavLinks.forEach((n) => n.classList.remove('is-current')),
    });
  }

  /* ------------------------------------------------------------------------
     4. Masked Line Reveal Utility (Descender-safe, zero opacity float!)
     ------------------------------------------------------------------------ */
  function wrapMaskLine(el) {
    if (!el || el.dataset.masked) return null;
    el.dataset.masked = 'true';
    const wrapper = document.createElement('span');
    wrapper.className = 'mask-line';
    const inner = document.createElement('span');
    inner.className = 'mask-inner';
    while (el.firstChild) inner.appendChild(el.firstChild);
    wrapper.appendChild(inner);
    el.appendChild(wrapper);
    return inner;
  }

  /* ------------------------------------------------------------------------
     5. Hero Cover Opening Choreography + Scroll Parallax Exit
     ------------------------------------------------------------------------ */
  const heroH1 = document.querySelector('.hero__h1');
  const heroMetaRow = document.querySelector('.hero__meta-row');
  const heroPlateInfo = document.querySelector('.hero__plate-info');
  const heroStack = document.getElementById('heroStack');
  const heroInner = document.querySelector('.hero__inner');

  const h1Inner = wrapMaskLine(heroH1);
  const introTl = gsap.timeline({ defaults: { ease: 'power4.out' }, paused: true });

  if (heroStack) {
    introTl.fromTo(heroStack, { scale: 1.07 }, { scale: 1.0, duration: 1.45, ease: 'power3.out' }, 0);
  }
  if (h1Inner) {
    introTl.fromTo(h1Inner, { yPercent: 108 }, { yPercent: 0, duration: 1.05 }, 0.14);
  }
  if (heroMetaRow) {
    introTl.fromTo(heroMetaRow, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.85 }, 0.34);
  }
  if (heroPlateInfo) {
    introTl.fromTo(heroPlateInfo, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.85 }, 0.42);
  }

  /* Synchronize hero reveal with the pure-SVG intro curtain exit */
  if (window.AAYREK_INTRO && window.AAYREK_INTRO.active) {
    window.addEventListener(
      'aayrek:intro-exit',
      () => {
        introTl.play(0);
      },
      { once: true }
    );
  } else {
    introTl.play(0);
  }

  /* Scrubbed Hero Parallax Depth as user scrolls into #studio */
  if (heroSec && heroStack && !isTouch) {
    gsap.to(heroStack, {
      yPercent: 16,
      scale: 1.05,
      ease: 'none',
      scrollTrigger: {
        trigger: heroSec,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
      },
    });
  }
  if (heroSec && heroInner && !isTouch) {
    gsap.to(heroInner, {
      y: -48,
      opacity: 0.25,
      ease: 'none',
      scrollTrigger: {
        trigger: heroSec,
        start: 'top top',
        end: 'bottom 20%',
        scrub: true,
      },
    });
  }

  /* ------------------------------------------------------------------------
     6. Editorial Display Headlines — Masked Line Reveals on Scroll
     ------------------------------------------------------------------------ */
  const displaySelectors = [
    '.studio-spread__statement',
    '#materialsHeading',
    '#packagesHeading',
    '#disciplinesHeading',
    '#journeyHeading',
    '.commission__title',
  ];

  displaySelectors.forEach((sel) => {
    const el = document.querySelector(sel);
    const inner = wrapMaskLine(el);
    if (!inner) return;
    gsap.fromTo(
      inner,
      { yPercent: 106 },
      {
        yPercent: 0,
        duration: 0.95,
        ease: 'power4.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 88%',
          once: true,
        },
      }
    );
  });

  /* ------------------------------------------------------------------------
     7. Aperture Clip-Path Reveals + Continuous Internal Image Parallax
     ------------------------------------------------------------------------ */
  const apertureContainers = gsap.utils.toArray(
    '.studio-spread__plate figure, .disc-plate'
  );

  apertureContainers.forEach((wrap) => {
    const img = wrap.querySelector('img');
    // Shutter wipe reveal
    gsap.fromTo(
      wrap,
      { clipPath: 'inset(12% 0% 0% 0%)' },
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        duration: 1.05,
        ease: 'power4.out',
        scrollTrigger: {
          trigger: wrap,
          start: 'top 90%',
          once: true,
        },
      }
    );

    if (img && !wrap.classList.contains('disc-plate')) {
      gsap.set(img, { scale: 1.14 });
      // Weighted internal parallax on desktop (1.14 scale gives 7% bleed top/bottom — zero edge gaps!)
      if (!isTouch) {
        gsap.fromTo(
          img,
          { yPercent: -5, scale: 1.18 },
          {
            yPercent: 5,
            scale: 1.14,
            ease: 'none',
            scrollTrigger: {
              trigger: wrap,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6,
            },
          }
        );
      } else {
        gsap.fromTo(
          img,
          { scale: 1.12 },
          {
            scale: 1.0,
            duration: 1.2,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: wrap,
              start: 'top 90%',
              once: true,
            },
          }
        );
      }
    }
  });

  /* ------------------------------------------------------------------------
     8. Drafting-Line Hairline Drawing + Staggered Ruled Ledgers
     ------------------------------------------------------------------------ */
  const ruleTargets = gsap.utils.toArray('.fig-caption, .disc-list');
  ruleTargets.forEach((el) => {
    el.classList.add('rule-animate');
    ScrollTrigger.create({
      trigger: el,
      start: 'top 92%',
      once: true,
      onEnter: () => el.classList.add('is-drawn'),
    });
  });

  function staggerGroup(parentSel, childSel, y = 18, stagger = 0.065) {
    const parent = document.querySelector(parentSel);
    if (!parent) return;
    const kids = parent.querySelectorAll(childSel);
    if (!kids.length) return;
    gsap.fromTo(
      kids,
      { y, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.72,
        stagger,
        ease: 'power3.out',
        clearProps: 'transform,opacity', /* leaves hover effects to the stylesheet */
        scrollTrigger: {
          trigger: parent,
          start: 'top 86%',
          once: true,
        },
      }
    );
  }

  staggerGroup('.packages-grid', '.pkg-card', 24, 0.09);
  staggerGroup('.mat-cards', '.mat-card', 14, 0.055);
  staggerGroup('.disc-list', '.disc-row', 16, 0.055);
  staggerGroup('.commission__contact', ':scope > div', 12, 0.06);

  /* ------------------------------------------------------------------------
     9. Subtle Plate Velocity Refresh After Fonts / Images Settle
     ------------------------------------------------------------------------ */
  window.addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
