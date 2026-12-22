/* ==========================================================================
   AAYREK INTERIORS — Monograph Interaction Engine (v2)
   ========================================================================== */
(function () {
  'use strict';

  const D = window.AAYREK_DATA;
  if (!D) return;
  const qs = (s, c = document) => c.querySelector(s);
  const qsa = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* 1. Header Scroll State */
  const header = qs('#siteHeader');
  const syncHeader = () => header && header.classList.toggle('is-scrolled', window.scrollY > 40);
  window.addEventListener('scroll', syncHeader, { passive: true });
  syncHeader();

  /* 2. Mobile Menu */
  const menuBtn = qs('#menuBtn');
  const mobileSheet = qs('#mobileSheet');
  const menuClose = qs('#menuClose');
  const toggleMenu = (open) => {
    mobileSheet.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('no-scroll', open);
    if (window.AAYREK_MOTION) {
      open ? window.AAYREK_MOTION.pause() : window.AAYREK_MOTION.resume();
    }
  };
  menuBtn.addEventListener('click', () => toggleMenu(true));
  menuClose.addEventListener('click', () => toggleMenu(false));
  qsa('a', mobileSheet).forEach((a) => a.addEventListener('click', () => toggleMenu(false)));

  /* 3. Reveal Observer */
  const revEls = qsa('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.04, rootMargin: '0px 0px 40px 0px' }
    );
    revEls.forEach((el) => io.observe(el));
  } else {
    revEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* 4. Hero Cover Plates */
  const heroStack = qs('#heroStack');
  const heroPager = qs('#heroPager');
  const heroName = qs('#heroPlateName');
  const heroMeta = qs('#heroPlateMeta');
  let hIdx = 0;
  let hTimer = null;

  function setHero(i) {
    hIdx = (i + D.heroSlides.length) % D.heroSlides.length;
    qsa('.hero__slide', heroStack).forEach((el, n) => el.classList.toggle('is-active', n === hIdx));
    qsa('.hero__step', heroPager).forEach((el, n) => {
      const on = n === hIdx;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-pressed', String(on));
    });
    const s = D.heroSlides[hIdx];
    heroName.textContent = s.title;
    heroMeta.textContent = s.meta;
  }

  heroStack.innerHTML = D.heroSlides
    .map((s, i) => `<div class="hero__slide ${i === 0 ? 'is-active' : ''}"><img src="${s.image}" alt="${s.alt}" ${i === 0 ? 'fetchpriority="high"' : 'decoding="async"'} /></div>`)
    .join('');

  heroPager.innerHTML = D.heroSlides
    .map((s, i) => `<button type="button" class="hero__step ${i === 0 ? 'is-active' : ''}" data-i="${i}" aria-pressed="${i === 0}">${s.index}</button>`)
    .join('');

  const restartHero = () => {
    clearInterval(hTimer);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      hTimer = setInterval(() => setHero(hIdx + 1), 6500);
    }
  };
  qsa('.hero__step', heroPager).forEach((b) =>
    b.addEventListener('click', () => {
      setHero(Number(b.dataset.i));
      restartHero();
    })
  );
  setHero(0);
  restartHero();

  /* 5. Selected Works — Plates Spread & Swiss Index Table */
  const platesGrid = qs('#platesGrid');
  const indexView = qs('#indexView');
  const indexRows = qs('#indexRows');
  const worksCount = qs('#worksCount');
  const hoverPlate = qs('#hoverPlate');
  const hoverPlateImg = qs('#hoverPlateImg');

  platesGrid.innerHTML = D.projects
    .map(
      (p) => `
      <button type="button" class="plate ${p.plateClass}" data-cat="${p.category}" data-id="${p.id}">
        <div class="plate__img-wrap">
          <img src="${p.image}" alt="${p.alt}" loading="lazy" />
        </div>
        <div class="plate__meta">
          <div class="plate__name-row">
            <span class="mono mono--muted">${p.index}</span>
            <h3 class="plate__title">${p.title}</h3>
          </div>
          <span class="mono mono--muted">${p.year}</span>
        </div>
        <p class="plate__sub mono">${p.location} · ${p.area}</p>
      </button>`
    )
    .join('');

  indexRows.innerHTML = D.projects
    .map(
      (p) => `
      <button type="button" class="index-row" data-cat="${p.category}" data-id="${p.id}" data-img="${p.image}">
        <span class="mono mono--muted">${p.index}</span>
        <span class="index-row__title">${p.title}</span>
        <span class="mono mono--muted index-row__hide-sm">${p.location}</span>
        <span class="mono mono--muted index-row__hide-sm">${p.area}</span>
        <span class="mono mono--muted index-row__hide-sm">${p.categoryLabel}</span>
        <span class="mono mono--muted index-row__hide-sm">${p.year}</span>
        <span class="index-row__arrow" aria-hidden="true">→</span>
      </button>`
    )
    .join('');

  qsa('[data-id]', platesGrid).forEach((b) => b.addEventListener('click', () => openMonograph(b.dataset.id)));
  qsa('.index-row', indexRows).forEach((row) => {
    row.addEventListener('click', () => openMonograph(row.dataset.id));
    row.addEventListener('mouseenter', () => {
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      hoverPlateImg.src = row.dataset.img;
      hoverPlate.classList.add('is-visible');
    });
    row.addEventListener('mouseleave', () => hoverPlate.classList.remove('is-visible'));
    row.addEventListener('mousemove', (e) => {
      hoverPlate.style.left = `${Math.min(e.clientX, window.innerWidth - 340)}px`;
      hoverPlate.style.top = `${e.clientY}px`;
    });
  });

  /* Filters */
  qsa('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.filter;
      qsa('.filter-btn').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      platesGrid.classList.toggle('is-filtered', cat !== 'all');
      let shown = 0;
      qsa('.plate', platesGrid).forEach((el) => {
        const ok = cat === 'all' || el.dataset.cat === cat;
        el.classList.toggle('is-hidden', !ok);
        if (ok) shown += 1;
      });
      qsa('.index-row', indexRows).forEach((el) => {
        el.classList.toggle('is-hidden', !(cat === 'all' || el.dataset.cat === cat));
      });
      worksCount.textContent = `${String(shown).padStart(2, '0')} Project${shown === 1 ? '' : 's'} · 2025—2026`;
      if (window.AAYREK_MOTION) window.AAYREK_MOTION.refresh();
    });
  });

  /* Plates / Index Toggle */
  qsa('.view-toggle button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const isIndex = btn.dataset.view === 'index';
      qsa('.view-toggle button').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      platesGrid.classList.toggle('is-hidden-view', isIndex);
      indexView.classList.toggle('is-active', isIndex);
      hoverPlate.classList.remove('is-visible');
      if (window.AAYREK_MOTION) window.AAYREK_MOTION.refresh();
    });
  });

  /* 6. Monograph Sheet (with Next-Project book traversal!) */
  const monograph = qs('#monograph');
  const monoHead = qs('#monoHead');
  const monoContent = qs('#monoContent');
  const monoClose = qs('#monoClose');
  const monoScrim = qs('#monoScrim');

  function openMonograph(id) {
    const idx = D.projects.findIndex((p) => p.id === id);
    if (idx === -1) return;
    const p = D.projects[idx];
    const nextP = D.projects[(idx + 1) % D.projects.length];

    monoHead.textContent = `Monograph ${p.index} — ${p.location}`;
    const first = p.gallery[0];
    monoContent.innerHTML = `
      <div>
        <div class="mono-main-img"><img id="monoHeroImg" src="${first.src}" alt="${first.caption}" /></div>
        <div class="mono-thumbs">
          ${p.gallery
            .map(
              (g, i) => `<button type="button" class="mono-thumb ${i === 0 ? 'is-active' : ''}" data-src="${g.src}" data-cap="${g.caption}"><img src="${g.src}" alt="${g.caption}" loading="lazy" /></button>`
            )
            .join('')}
        </div>
        <p class="mono mono--muted" id="monoCap" style="margin-top:0.65rem;">${first.caption}</p>
      </div>
      <div>
        <h2 class="serif" style="font-size:var(--fs-h2);margin-bottom:0.85rem;">${p.title}</h2>
        <p style="color:var(--ink-body);max-width:60ch;">${p.summary}</p>
      </div>
      <dl class="mono-specs">
        <div><dt>Locality</dt><dd>${p.location}</dd></div>
        <div><dt>Area</dt><dd>${p.area}</dd></div>
        <div><dt>Duration</dt><dd>${p.timeline}</dd></div>
        <div><dt>Completed</dt><dd>${p.year}</dd></div>
      </dl>
      <div>
        <p class="mono mono--muted" style="margin-bottom:0.35rem;">Principal Materials</p>
        <p class="serif" style="font-size:1.45rem;color:var(--navy);">${p.materials}</p>
      </div>
      <div class="mono-actions">
        <button type="button" class="text-action" style="color:var(--navy);" id="monoNextBtn">Next: ${nextP.title} →</button>
        <button type="button" class="action-flat" style="background:var(--navy);color:var(--ivory);" id="monoBriefBtn">Inquire for Similar Scope →</button>
      </div>
    `;

    const mainImg = qs('#monoHeroImg', monoContent);
    const capEl = qs('#monoCap', monoContent);
    qsa('.mono-thumb', monoContent).forEach((t) =>
      t.addEventListener('click', () => {
        qsa('.mono-thumb', monoContent).forEach((x) => x.classList.remove('is-active'));
        t.classList.add('is-active');
        mainImg.src = t.dataset.src;
        capEl.textContent = t.dataset.cap;
      })
    );
    qs('#monoNextBtn', monoContent).addEventListener('click', () => openMonograph(nextP.id));
    qs('#monoBriefBtn', monoContent).addEventListener('click', () => {
      prefillBrief(p.scopeTag, `Reference: ${p.title} (${p.location})`);
      closeMonograph();
      qs('#consultation').scrollIntoView({ behavior: 'smooth' });
    });

    monograph.classList.add('is-open');
    monograph.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.pause();
    monoClose.focus();
  }

  function closeMonograph() {
    monograph.classList.remove('is-open');
    monograph.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.resume();
  }
  monoClose.addEventListener('click', closeMonograph);
  monoScrim.addEventListener('click', closeMonograph);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (monograph.classList.contains('is-open')) closeMonograph();
      if (mobileSheet.classList.contains('is-open')) toggleMenu(false);
    }
  });

  /* 7. Before / After Curtain Slider */
  const curtain = qs('#curtain');
  const curtainRange = qs('#curtainRange');
  curtainRange.addEventListener('input', (e) => {
    curtain.style.setProperty('--split', `${e.target.value}%`);
  });

  /* 8. Material Specification Library */
  const matIndex = qs('#matIndex');
  const matOrigin = qs('#matOrigin');
  const matSuit = qs('#matSuitability');
  const matUse = qs('#matUse');

  function setMat(id) {
    const m = D.materials.find((x) => x.id === id);
    if (!m) return;
    qsa('.mat-btn', matIndex).forEach((b) => {
      const on = b.dataset.id === id;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    matOrigin.textContent = m.origin;
    matSuit.textContent = m.suitability;
    matUse.textContent = m.use;
  }

  matIndex.innerHTML = D.materials
    .map(
      (m, i) => `
      <button type="button" class="mat-btn ${i === 0 ? 'is-active' : ''}" data-id="${m.id}" aria-pressed="${i === 0}">
        <span class="mono mono--ivory">${m.code}</span>
        <span class="mat-btn__swatch" style="background:${m.swatch};"></span>
        <span class="mat-btn__name">${m.name}</span>
        <span class="mono mono--ivory mat-btn__group">${m.group}</span>
      </button>`
    )
    .join('');
  qsa('.mat-btn', matIndex).forEach((b) => b.addEventListener('click', () => setMat(b.dataset.id)));
  setMat(D.materials[0].id);

  /* 9. Disciplines Ledger */
  const discList = qs('#discList');
  const discPlate = qs('#discPlate');
  const setDisc = (idx) => {
    qsa('.disc-row', discList).forEach((r, i) => {
      const on = i === idx;
      r.classList.toggle('is-active', on);
      r.setAttribute('aria-expanded', String(on));
    });
    qsa('img', discPlate).forEach((img, i) => img.classList.toggle('is-active', i === idx));
  };

  discList.innerHTML = D.disciplines
    .map(
      (d, i) => `
      <button type="button" class="disc-row ${i === 0 ? 'is-active' : ''}" aria-expanded="${i === 0}">
        <span class="mono mono--muted">${d.index}</span>
        <span class="disc-row__title">${d.title}</span>
        <span class="mono mono--muted">${d.timeline}</span>
        <span class="disc-row__detail">${d.summary}<span class="disc-row__deliv mono">${d.deliverables}</span></span>
      </button>`
    )
    .join('');

  discPlate.innerHTML = D.disciplines
    .map((d, i) => `<img src="${d.image}" alt="${d.title}" class="${i === 0 ? 'is-active' : ''}" loading="lazy" />`)
    .join('');

  qsa('.disc-row', discList).forEach((r, i) => {
    r.addEventListener('click', () => setDisc(i));
    r.addEventListener('mouseenter', () => {
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) setDisc(i);
    });
  });

  /* Dropdown service jump hooks */
  qsa('[data-disc-jump]').forEach((link) => {
    link.addEventListener('click', () => setDisc(Number(link.dataset.discJump)));
  });

  /* 9B. Render 3 Signature Package Cards */
  const pkgGrid = qs('#packagesGrid');
  if (pkgGrid && D.packages) {
    pkgGrid.innerHTML = D.packages
      .map(
        (pkg) => `
        <article class="pkg-card ${pkg.featured ? 'pkg-card--featured' : ''}">
          <div class="pkg-card__img">
            <img src="${pkg.image}" alt="${pkg.alt}" loading="lazy" />
          </div>
          <div class="pkg-card__body">
            <div class="pkg-card__top">
              <span class="pkg-card__tier">${pkg.code}</span>
              <span class="pkg-card__price">${pkg.priceMark}</span>
            </div>
            <h3 class="pkg-card__name">${pkg.name}</h3>
            <p class="pkg-card__sub">${pkg.subtitle}</p>
            <ul class="pkg-card__list">
              ${pkg.highlights.map((item) => `<li>${item}</li>`).join('')}
            </ul>
            <div class="pkg-card__foot">
              <span class="mono" style="font-size:0.62rem;opacity:0.72;">${pkg.idealFor} · ${pkg.warranty}</span>
              <button type="button" class="pkg-card__btn" data-open-quote data-preset-pkg="${pkg.id}">
                Calculate with ${pkg.name} →
              </button>
            </div>
          </div>
        </article>`
      )
      .join('');
  }

  /* 9C. Render 6-Step Design Journey */
  const journeyGrid = qs('#journeyGrid');
  if (journeyGrid && D.journeySteps) {
    journeyGrid.innerHTML = D.journeySteps
      .map(
        (step) => `
        <article>
          <div class="phase__head">
            <span class="mono" style="color:var(--navy);">${step.num}</span>
            <span class="mono mono--muted">${step.tag}</span>
          </div>
          <h3 class="phase__title">${step.title}</h3>
          <p class="phase__copy">${step.summary}</p>
        </article>`
      )
      .join('');
  }

  /* 10. Client Reflections Split */
  let rIdx = 0;
  const refImg = qs('#refImg');
  const refCount = qs('#refCount');
  const refQuote = qs('#refQuote');
  const refAuthor = qs('#refAuthor');
  const refMeta = qs('#refMeta');

  function showRef(i) {
    rIdx = (i + D.reflections.length) % D.reflections.length;
    const r = D.reflections[rIdx];
    refImg.src = r.image;
    refImg.alt = r.alt;
    refCount.textContent = `Client Note · ${String(rIdx + 1).padStart(2, '0')} / ${String(D.reflections.length).padStart(2, '0')}`;
    refQuote.textContent = `“${r.quote}”`;
    refAuthor.textContent = r.author;
    refMeta.textContent = r.meta;
  }
  qs('#refPrev').addEventListener('click', () => showRef(rIdx - 1));
  qs('#refNext').addEventListener('click', () => showRef(rIdx + 1));
  showRef(0);

  /* 11. Printed-Dossier Commission Brief */
  const brief = { step: 1, space: '', locality: '', time: '', budget: '', name: '', phone: '', channel: 'WhatsApp', note: '' };
  const briefForm = qs('#briefForm');
  const briefBars = qsa('.brief-bar');
  const briefStepText = qs('#briefStepText');
  const briefBack = qs('#briefBack');
  const briefNext = qs('#briefNext');
  const briefErr = qs('#briefErr');
  const briefDone = qs('#briefDone');
  const briefSummary = qs('#briefSummary');
  const briefWa = qs('#briefWa');

  const syncBrief = () => {
    qsa('.brief-step', briefForm).forEach((s) => s.classList.toggle('is-active', Number(s.dataset.step) === brief.step));
    briefBars.forEach((b, i) => b.classList.toggle('is-done', i < brief.step));
    briefStepText.textContent = `0${brief.step} / 04`;
    briefBack.hidden = brief.step === 1;
    briefNext.textContent = brief.step === 4 ? 'Prepare Brief →' : 'Continue →';
    briefErr.textContent = '';
  };

  const bindOpts = (sel, key) => {
    const grp = qs(sel);
    qsa('.option-row', grp).forEach((b) =>
      b.addEventListener('click', () => {
        qsa('.option-row', grp).forEach((x) => {
          x.classList.remove('is-selected');
          x.setAttribute('aria-pressed', 'false');
        });
        b.classList.add('is-selected');
        b.setAttribute('aria-pressed', 'true');
        brief[key] = b.dataset.val;
        briefErr.textContent = '';
      })
    );
  };
  bindOpts('#optSpace', 'space');
  bindOpts('#optTime', 'time');
  bindOpts('#optBudget', 'budget');
  bindOpts('#optChannel', 'channel');

  function prefillBrief(spaceVal, noteVal) {
    const match = qs(`#optSpace .option-row[data-val="${spaceVal}"]`);
    if (match) match.click();
    if (noteVal) {
      qs('#inNote').value = noteVal;
      brief.note = noteVal;
    }
    briefDone.classList.remove('is-active');
    briefForm.style.display = 'block';
    brief.step = 1;
    syncBrief();
  }

  briefNext.addEventListener('click', () => {
    if (brief.step === 1) {
      brief.locality = qs('#inLocality').value.trim();
      if (!brief.space) return (briefErr.textContent = 'Select a project type.');
    }
    if (brief.step === 2 && !brief.time) return (briefErr.textContent = 'Select a timeline.');
    if (brief.step === 3 && !brief.budget) return (briefErr.textContent = 'Select an estimated range.');
    if (brief.step === 4) {
      brief.name = qs('#inName').value.trim();
      brief.phone = qs('#inPhone').value.trim();
      brief.note = qs('#inNote').value.trim();
      if (!brief.name) return (briefErr.textContent = 'Enter your name.');
      if (brief.phone.replace(/\D/g, '').length < 8) return (briefErr.textContent = 'Enter a valid phone number.');

      briefForm.style.display = 'none';
      const loc = brief.locality || 'Hyderabad';
      briefSummary.innerHTML = `${brief.name} · ${brief.phone}<br />${brief.space} (${loc})<br />${brief.time} · ${brief.budget} · Via ${brief.channel}${brief.note ? `<br />${brief.note}` : ''}`;
      const msg = [`Hello AAYREK Interiors — Commission Brief`, `Name: ${brief.name}`, `Phone: ${brief.phone}`, `Project: ${brief.space} (${loc})`, `Timeline: ${brief.time}`, `Budget: ${brief.budget}`, `Channel: ${brief.channel}`, brief.note ? `Notes: ${brief.note}` : ''].filter(Boolean).join('\n');
      briefWa.href = `https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(msg)}`;
      return briefDone.classList.add('is-active');
    }
    brief.step += 1;
    syncBrief();
  });

  briefBack.addEventListener('click', () => {
    if (brief.step > 1) {
      brief.step -= 1;
      syncBrief();
    }
  });

  qs('#briefReset').addEventListener('click', () => {
    Object.assign(brief, { step: 1, space: '', locality: '', time: '', budget: '', name: '', phone: '', channel: 'WhatsApp', note: '' });
    qsa('.option-row').forEach((b) => {
      b.classList.remove('is-selected');
      b.setAttribute('aria-pressed', 'false');
    });
    qs('#optChannel .option-row[data-val="WhatsApp"]').click();
    ['#inLocality', '#inName', '#inPhone', '#inNote'].forEach((s) => (qs(s).value = ''));
    briefDone.classList.remove('is-active');
    briefForm.style.display = 'block';
    syncBrief();
  });

  syncBrief();

  qs('#topBtn').addEventListener('click', () => {
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.scrollTo(0, 0);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  qs('#yearNow').textContent = new Date().getFullYear();
})();
