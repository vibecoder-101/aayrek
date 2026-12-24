/* ==========================================================================
   AAYREK INTERIORS — Material cards (home page) and material guide (materials.html)
   Content lives in data.js: materialGuide and brandsWeWorkWith.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.AAYREK_DATA;
  const byId = (id) => document.getElementById(id);

  /* Photos under CC BY-SA must name the photographer wherever they are shown */
  const creditLine = ([by, url]) => `
    <p class="photo-credit">Plywood photo by <a href="${url}" target="_blank" rel="noopener noreferrer">${by}</a>, cropped,
      <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a></p>`;

  const cards = byId('matCards');
  if (cards) {
    cards.innerHTML = D.materialGuide
      .map(
        (group) => `
        <a class="mat-card" href="materials.html#${group.id}">
          <span class="mat-card__photo"><img src="${group.image}" alt="${group.alt}" loading="lazy" /></span>
          <span class="mat-card__name">${group.name}</span>
          <span class="mat-card__text">${group.summary}</span>
        </a>`
      )
      .join('');
    cards.insertAdjacentHTML('afterend', D.materialGuide.filter((g) => g.credit).map((g) => creditLine(g.credit)).join(''));
  }

  const brands = byId('brandGroups');
  if (brands) {
    brands.innerHTML = D.brandsWeWorkWith
      .map(([type, names]) => `<div><p class="label label--gold">${type}</p><p class="brand-groups__names">${names.join(', ')}</p></div>`)
      .join('');
  }

  const tabs = byId('mgTabs');
  const body = byId('mgBody');
  if (!tabs || !body) return;

  tabs.innerHTML = D.materialGuide.map((group) => `<a href="#${group.id}">${group.name}</a>`).join('');
  body.innerHTML = D.materialGuide
    .map(
      (group) => `
      <section class="mg-group" id="${group.id}" aria-labelledby="${group.id}-title">
        <div class="mg-group__intro">
          <div class="mg-group__photo"><img src="${group.image}" alt="${group.alt}" /></div>
          <h2 class="heading" id="${group.id}-title">${group.name}</h2>
          <p>${group.summary}</p>
          ${group.credit ? creditLine(group.credit) : ''}
        </div>
        <div>
          <dl class="mg-list">
            ${group.rows.map(([name, detail]) => `<div><dt>${name}</dt><dd>${detail}</dd></div>`).join('')}
          </dl>
          ${group.note ? `<p class="mg-note">${group.note}</p>` : ''}
        </div>
      </section>`
    )
    .join('');

  /* The sections are drawn by this script, so a link such as materials.html#hardware needs a nudge */
  const target = window.location.hash && byId(window.location.hash.slice(1));
  if (target) requestAnimationFrame(() => target.scrollIntoView());

  /* Highlight the group being read */
  const links = Array.from(tabs.children);
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((link) => {
          const on = link.hash === `#${entry.target.id}`;
          link.classList.toggle('is-active', on);
          if (on) tabs.scrollTo({ left: link.offsetLeft - 24, behavior: 'smooth' });
        });
      });
    },
    { rootMargin: '-35% 0px -60% 0px' }
  );
  body.querySelectorAll('.mg-group').forEach((section) => observer.observe(section));
})();
