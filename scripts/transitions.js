/* ==========================================================================
   AAYREK INTERIORS — Page transitions
   The browser animates every page change (styles/transitions.css). This file
   tells it which way the visitor is moving, and which furniture photo to carry
   from one page to the next. It must load in <head>, before the first paint.
   ========================================================================== */
(function () {
  'use strict';

  const PHOTO_KEY = 'aayrek-photo';

  const itemIn = (url) => new URL(url).searchParams.get('item');
  const isHome = (url) => /\/(index\.html)?$/.test(new URL(url).pathname);
  const isFurniture = (url) => /\/furniture(\.html)?$/.test(new URL(url).pathname);
  const depth = (url) => (isHome(url) ? 0 : itemIn(url) ? 2 : 1);

  /* The item's photo on this page (its main photo or its card), if it is on screen */
  function photoOf(item) {
    const card = Array.from(document.querySelectorAll('.fn-card')).find((a) => itemIn(a.href) === item);
    const photo =
      itemIn(window.location.href) === item
        ? document.querySelector('.fn-hero figure img')
        : card && card.querySelector('.fn-card__img');
    if (!photo) return null;
    const { top, bottom } = photo.getBoundingClientRect();
    return bottom > 0 && top < window.innerHeight ? photo : null;
  }

  function nameDuring(transition, el, name) {
    el.style.viewTransitionName = name;
    const clear = () => { el.style.viewTransitionName = ''; };
    transition.finished.then(clear, clear);
  }

  /* On the home page the raised card also has a name plate in front of its photo */
  function namePhoto(transition, photo) {
    nameDuring(transition, photo, 'furniture-photo');
    const hero = photo.closest('.is-stage .fn-card.is-hero');
    if (hero) nameDuring(transition, hero.querySelector('.fn-card__body'), 'furniture-plate');
  }

  /* Leaving this page */
  window.addEventListener('pageswap', (e) => {
    sessionStorage.removeItem(PHOTO_KEY);
    if (!e.viewTransition) return;

    const to = e.activation.entry.url;
    const showsCards = isFurniture(to) || (isHome(to) && e.activation.navigationType === 'traverse');
    const item = itemIn(to) || (showsCards && itemIn(window.location.href));
    const photo = item && photoOf(item);
    if (photo) {
      namePhoto(e.viewTransition, photo);
      sessionStorage.setItem(PHOTO_KEY, item);
    }

    /* The phone menu is still closing when a link in it is tapped */
    const menu = document.getElementById('mobileSheet');
    if (menu && Number(getComputedStyle(menu).opacity) > 0) nameDuring(e.viewTransition, menu, 'page-menu');
  });

  /* Arriving on this page */
  window.addEventListener('pagereveal', (e) => {
    const item = sessionStorage.getItem(PHOTO_KEY);
    sessionStorage.removeItem(PHOTO_KEY);
    if (!e.viewTransition) return;

    const photo = item && photoOf(item);
    if (photo) {
      namePhoto(e.viewTransition, photo);
      e.viewTransition.types.add('photo');
      return;
    }
    const { from, entry, navigationType } = window.navigation.activation;
    const back = navigationType === 'traverse' ? entry.index < from.index : depth(entry.url) < depth(from.url);
    e.viewTransition.types.add(back ? 'back' : 'forward');
  });
})();
