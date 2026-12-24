/* ==========================================================================
   AAYREK INTERIORS — About Page Interactions & Scroll Choreography (v8)
   ========================================================================== */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const hasLenis = typeof window.Lenis !== 'undefined';

  /* Year & Top Button */
  const yearEl = document.getElementById('yearNow');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* Mobile Menu Sheet */
  const menuBtn = document.getElementById('menuBtn');
  const mobileSheet = document.getElementById('mobileSheet');
  const menuClose = document.getElementById('menuClose');
  let lenis = null;

  function toggleMenu(open) {
    if (!mobileSheet || !menuBtn) return;
    mobileSheet.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('no-scroll', open);
    if (lenis) open ? lenis.stop() : lenis.start();
  }

  if (menuBtn) menuBtn.addEventListener('click', () => toggleMenu(true));
  if (menuClose) menuClose.addEventListener('click', () => toggleMenu(false));
  if (mobileSheet) {
    mobileSheet.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => toggleMenu(false)));
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileSheet && mobileSheet.classList.contains('is-open')) {
      toggleMenu(false);
    }
  });

  const topBtn = document.getElementById('topBtn');
  if (topBtn) {
    topBtn.addEventListener('click', () => {
      if (lenis && !reduceMotion) lenis.scrollTo(0, { duration: 1.15 });
      else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  if (reduceMotion || !hasGsap) return;

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  const expOut = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

  /* Smooth Inertial Scroll on Desktop */
  if (hasLenis && !isTouch) {
    document.documentElement.classList.add('lenis-active');
    lenis = new window.Lenis({
      duration: 1.15,
      easing: expOut,
      smoothWheel: true,
      wheelMultiplier: 0.92,
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* Brass Reading-Elevation Hairline */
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

  /* Hero Entrance */
  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  intro
    .fromTo('.ab-hero__copy > *', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.72, stagger: 0.08 })
    .fromTo('.ab-hero__media figure', { clipPath: 'inset(10% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.95 }, 0.08);

  /* Aperture Clip-Path Wipe & Bleed-Protected Parallax */
  document.querySelectorAll('.ab-aperture').forEach((fig) => {
    const img = fig.querySelector('img');
    if (fig.closest('.ab-hero') === null) {
      gsap.fromTo(
        fig,
        { clipPath: 'inset(12% 0% 0% 0%)' },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 0.95,
          ease: 'power4.out',
          scrollTrigger: { trigger: fig, start: 'top 90%', once: true },
        }
      );
    }
    if (img && !isTouch) {
      gsap.fromTo(
        img,
        { scale: 1.14, yPercent: -4 },
        {
          scale: 1.14,
          yPercent: 4,
          ease: 'none',
          scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
        }
      );
    }
  });

  /* Staggered Section Groups */
  const staggerGroups = [
    ['.ab-services-grid', '.ab-service-row'],
    ['.ab-check-ledger', 'li'],
    ['.ab-pillars', '.ab-pillar'],
    ['.ab-vm-grid', '.ab-vm-col'],
    ['.mg-list', ':scope > div'],
    ['.fn-others .fn-cards', '.fn-card'],
  ];
  staggerGroups.forEach(([parentSel, childSel]) => {
    document.querySelectorAll(parentSel).forEach((parent) => {
      gsap.fromTo(
        parent.querySelectorAll(childSel),
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.68,
          stagger: 0.06,
          ease: 'power3.out',
          scrollTrigger: { trigger: parent, start: 'top 86%', once: true },
        }
      );
    });
  });

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
