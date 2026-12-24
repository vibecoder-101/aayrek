/* ==========================================================================
   AAYREK INTERIORS — Minimal Editorial Intro
   Shows the company wordmark cleanly on Midnight Navy, then lifts to reveal
   the hero. Plays once per session (?intro=1 or window.AAYREK_INTRO.replay()).
   Click anywhere or press Escape to skip.
   ========================================================================== */
(function () {
  'use strict';

  const SESSION_KEY = 'aayrek_intro_seen_v1';
  const HOLD_MS = 1650;

  const params = new URLSearchParams(window.location.search);
  const forceIntro = params.get('intro') === '1';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let alreadySeen = false;
  try {
    alreadySeen = sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    alreadySeen = false;
  }

  const shouldPlay = !reduceMotion && (forceIntro || !alreadySeen);

  const api = {
    active: shouldPlay,
    replay() {
      try {
        sessionStorage.removeItem(SESSION_KEY);
      } catch {}
      startIntro();
    },
  };
  window.AAYREK_INTRO = api;

  if (!shouldPlay) {
    document.documentElement.classList.remove('intro-active');
    return;
  }

  document.documentElement.classList.add('intro-active');

  let overlay = null;
  let exitTimer = null;
  let removeTimer = null;
  let exited = false;

  function triggerExit() {
    if (exited || !overlay) return;
    exited = true;
    clearTimeout(exitTimer);

    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {}

    api.active = false;
    document.documentElement.classList.remove('intro-active');
    window.dispatchEvent(new CustomEvent('aayrek:intro-exit'));

    overlay.classList.add('is-exiting');
    removeTimer = setTimeout(() => {
      if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
      overlay = null;
    }, 860);
  }

  function startIntro() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    clearTimeout(exitTimer);
    clearTimeout(removeTimer);
    exited = false;
    api.active = true;
    document.documentElement.classList.add('intro-active');

    overlay = document.createElement('div');
    overlay.className = 'ay-intro';
    overlay.id = 'aayrekIntro';
    overlay.setAttribute('aria-label', 'AAYREK');
    overlay.innerHTML = `
      <div class="ay-intro__lockup">
        <div class="ay-intro__mask">
          <span class="ay-intro__wordmark">AAYREK</span>
        </div>
        <span class="ay-intro__rule" aria-hidden="true"></span>
      </div>
    `;

    overlay.addEventListener('click', triggerExit);
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        if (!exited) {
          e.preventDefault();
          triggerExit();
        }
        window.removeEventListener('keydown', onKey);
      }
    };
    window.addEventListener('keydown', onKey);

    document.body.prepend(overlay);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (overlay) overlay.classList.add('is-playing');
      });
    });

    exitTimer = setTimeout(triggerExit, HOLD_MS);
  }

  if (document.body) {
    startIntro();
  } else {
    document.addEventListener('DOMContentLoaded', startIntro, { once: true });
  }
})();
