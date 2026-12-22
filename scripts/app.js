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

  /* 5. Selected Works / Monograph / Before-After / Reviews removed per client direction.
     (Only escape-key close for mobileSheet remains active here.) */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileSheet.classList.contains('is-open')) {
      toggleMenu(false);
    }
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
              <a href="calculator.html?pkg=${pkg.id}" class="pkg-card__btn" style="text-align:center;display:block;">
                Calculate with ${pkg.name} →
              </a>
            </div>
          </div>
        </article>`
      )
      .join('');
  }

  /* 9C. Render 6-Step Illustrated & Animated Design Journey */
  if (window.AAYREK_JOURNEY) {
    window.AAYREK_JOURNEY.render();
  }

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

  /* 12. Owner Saved Quotes Vault (reads leads written by calculator.html) */
  const STORAGE_KEY = 'aayrek_saved_quotes_v1';
  const vaultModal = qs('#vaultModal');
  const vaultBody = qs('#vaultBody');
  const vaultScrim = qs('#vaultScrim');
  const vaultClose = qs('#vaultClose');
  const vaultOpen = qs('#openVaultBtn');
  const vaultCsv = qs('#vaultExportCsv');
  const vaultClear = qs('#vaultClearAll');
  const vaultCount = qs('#vaultCount');

  function loadQuotes() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function updateVaultCount() {
    if (vaultCount) vaultCount.textContent = String(loadQuotes().length);
  }

  function renderVault() {
    if (!vaultBody) return;
    const list = loadQuotes();
    if (!list.length) {
      vaultBody.innerHTML = `<p style="color:var(--ink-meta);font-size:0.9rem;">No saved quotes yet. Complete the Quote Calculator to store leads here for CSV export or WhatsApp follow-up.</p>`;
      return;
    }
    vaultBody.innerHTML = list
      .map(
        (rec) => `
        <div class="vault-entry">
          <div style="display:flex;justify-content:space-between;gap:1rem;">
            <strong style="color:var(--navy);">${rec.name} · ${rec.city}</strong>
            <span class="mono mono--muted">${rec.quoteId} · ${rec.stage === 'COMPLETE' ? 'HOME + WARDROBE' : 'HOME ONLY'}</span>
          </div>
          <p class="mono mono--muted">${rec.updatedAtLabel || rec.createdAtLabel} · ${rec.phone}${rec.email ? ` · ${rec.email}` : ''}</p>
          <p>${rec.bhkLabel} · ${rec.packageName} (${rec.estimateRange || rec.homeEstimateRange})</p>
          <p style="color:var(--ink-meta);font-size:0.8rem;">
            Wardrobes: ${rec.wardrobeCount > 0 ? `${rec.wardrobeCount} (${rec.wardrobeHeight}, ${rec.wardrobeType}, ${rec.finishLabel}, ${rec.coreLabel})` : 'Pending / None'}
          </p>
        </div>`
      )
      .join('');
  }

  function openVault() {
    if (!vaultModal) return;
    renderVault();
    vaultModal.classList.add('is-open');
    vaultModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.pause();
  }

  function closeVault() {
    if (!vaultModal) return;
    vaultModal.classList.remove('is-open');
    vaultModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.resume();
  }

  if (vaultOpen) vaultOpen.addEventListener('click', openVault);
  if (vaultClose) vaultClose.addEventListener('click', closeVault);
  if (vaultScrim) vaultScrim.addEventListener('click', closeVault);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && vaultModal && vaultModal.classList.contains('is-open')) closeVault();
  });
  if (vaultCsv) {
    vaultCsv.addEventListener('click', () => {
      const list = loadQuotes();
      if (!list.length) return;
      const headers = ['QuoteID', 'Stage', 'Timestamp', 'Name', 'Phone', 'Email', 'City', 'BHK', 'Package', 'Wardrobes', 'Height', 'Type', 'Finish', 'Core', 'EstimateRange'];
      const rows = list.map((r) =>
        [r.quoteId, r.stage || 'COMPLETE', r.updatedAtLabel || r.createdAtLabel, r.name, r.phone, r.email, r.city, r.bhkLabel, r.packageName, r.wardrobeCount, r.wardrobeHeight, r.wardrobeType, r.finishLabel, r.coreLabel, r.estimateRange || r.homeEstimateRange]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      );
      const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AAYREK-Saved-Quotes.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }
  if (vaultClear) {
    vaultClear.addEventListener('click', () => {
      localStorage.removeItem(STORAGE_KEY);
      updateVaultCount();
      renderVault();
    });
  }
  window.addEventListener('storage', updateVaultCount);
  updateVaultCount();
})();
