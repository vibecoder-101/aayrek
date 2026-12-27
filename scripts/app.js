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

  /* 4. Hero Cover Plates (Dynamic from Backend API with static fallback) */
  const heroStack = qs('#heroStack');
  const heroPager = qs('#heroPager');
  const heroName = qs('#heroPlateName');
  const heroMeta = qs('#heroPlateMeta');
  let activeSlides = D.heroSlides.slice();
  let hIdx = 0;
  let hTimer = null;

  function setHero(i) {
    if (!activeSlides.length) return;
    hIdx = (i + activeSlides.length) % activeSlides.length;
    qsa('.hero__slide', heroStack).forEach((el, n) => el.classList.toggle('is-active', n === hIdx));
    qsa('.hero__step', heroPager).forEach((el, n) => {
      const on = n === hIdx;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-pressed', String(on));
    });
    const s = activeSlides[hIdx];
    heroName.textContent = s.title || '';
    heroMeta.textContent = s.meta || '';
  }

  const restartHero = () => {
    clearInterval(hTimer);
    if (activeSlides.length > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      hTimer = setInterval(() => setHero(hIdx + 1), 6500);
    }
  };

  function renderHeroSlides(slides) {
    if (!Array.isArray(slides) || !slides.length) return;
    const signature = (list) => JSON.stringify(list.map((s) => [s.image || s.image_url, s.title, s.meta]));
    if (heroStack.children.length && signature(slides) === signature(activeSlides)) return;
    activeSlides = slides.map((s, idx) => ({
      index: s.index || String(idx + 1).padStart(2, '0'),
      image: s.image || s.image_url,
      alt: s.alt || s.alt_text || s.title || 'AAYREK Interiors Showcase',
      title: s.title || '',
      meta: s.meta || '',
    }));

    /* The site's own hero photos have a smaller copy for phones; photos uploaded in the admin panel do not */
    const source = (s, i) => {
      const small = /^assets\/images\/hero\/[\w-]+\.webp$/.test(s.image) ? s.image.replace('.webp', '-1600.webp') : '';
      const later = i === 0 ? '' : 'data-';
      return `${small ? `${later}srcset="${small} 1600w, ${s.image} 2560w" sizes="(max-width: 760px) 500px, 100vw" ` : ''}${later}src="${s.image}"`;
    };

    heroStack.innerHTML = activeSlides
      .map(
        (s, i) =>
          `<div class="hero__slide ${i === 0 ? 'is-active' : ''}"><img ${source(s, i)} alt="${s.alt.replace(/"/g, '&quot;')}" ${i === 0 ? 'fetchpriority="high"' : 'decoding="async"'} /></div>`
      )
      .join('');

    heroPager.innerHTML = activeSlides
      .map(
        (s, i) =>
          `<button type="button" class="hero__step ${i === 0 ? 'is-active' : ''}" data-i="${i}" aria-pressed="${i === 0}">${s.index}</button>`
      )
      .join('');

    qsa('.hero__step', heroPager).forEach((b) =>
      b.addEventListener('click', () => {
        setHero(Number(b.dataset.i));
        restartHero();
      })
    );
    setHero(0);
    restartHero();

    /* The first photo loads right away; the rest wait until the page is ready */
    const loadRest = () => qsa('img[data-src]', heroStack).forEach((img) => {
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    });
    if (document.readyState === 'complete') loadRest();
    else window.addEventListener('load', loadRest, { once: true });
  }

  renderHeroSlides(D.heroSlides);

  fetch('/api/hero-slides', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && Array.isArray(data.slides) && data.slides.length > 0) {
        renderHeroSlides(data.slides);
      }
      if (data && data.packages) showPackagePoints(data.packages);
    })
    .catch(() => {
      /* Static fallback already rendered */
    });

  /* 5. Selected Works / Monograph / Before-After / Reviews removed per client direction.
     (Only escape-key close for mobileSheet remains active here.) */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileSheet.classList.contains('is-open')) {
      toggleMenu(false);
    }
  });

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
        <span class="disc-row__title">${d.title}</span>
        <span class="label label--muted">${d.timeline}</span>
        <span class="disc-row__detail">${d.summary}</span>
      </button>
      ${d.link ? `<div class="disc-more"><a href="${d.link.href}" class="text-action">${d.link.label} →</a></div>` : ''}`
    )
    .join('');

  discPlate.innerHTML = D.disciplines
    .map((d, i) => `<img src="${d.image}" alt="${d.title}" class="${i === 0 ? 'is-active' : ''}"${d.focus ? ` style="object-position: ${d.focus}"` : ''} loading="lazy" />`)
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
              <span class="pkg-card__price">${pkg.priceMark}</span>
              <span class="pkg-card__tier">${pkg.code}</span>
            </div>
            <h3 class="pkg-card__name">${pkg.name}</h3>
            <p class="pkg-card__sub">${pkg.subtitle}</p>
            <ul class="pkg-card__list">
              ${pkg.highlights.map((item) => `<li>${item}</li>`).join('')}
            </ul>
            <div class="pkg-card__foot">
              <p class="pkg-card__for">Best for ${pkg.idealFor}</p>
              <a href="calculator.html?pkg=${pkg.id}" class="pkg-card__btn" aria-label="Get an estimate for ${pkg.name}">
                Get an estimate <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </article>`
      )
      .join('');
  }

  /* The points the admin wrote in Admin -> Quotation Builder, e.g. { aadi: ['…', '…'] } */
  function showPackagePoints(points) {
    D.packages.forEach((pkg, i) => {
      const list = pkgGrid && pkgGrid.children[i] && qs('.pkg-card__list', pkgGrid.children[i]);
      if (!list || !Array.isArray(points[pkg.id]) || !points[pkg.id].length) return;
      list.replaceChildren(...points[pkg.id].map((text) => Object.assign(document.createElement('li'), { textContent: text })));
    });
  }

  /* 9C. Render 6-Step Illustrated & Animated Design Journey */
  if (window.AAYREK_JOURNEY) {
    window.AAYREK_JOURNEY.render();
  }

  /* 11. Contact Form */
  const brief = { step: 1, space: '', locality: '', time: '', budget: '', name: '', phone: '', channel: 'WhatsApp', note: '', ref: '' };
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
    briefStepText.textContent = `Step ${brief.step} of 4`;
    briefBack.hidden = brief.step === 1;
    briefNext.textContent = brief.step === 4 ? 'Send my details' : 'Next →';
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

  function showBriefStatus(status) {
    const copy = {
      sending: ['Sending your details…', ''],
      sent: ['Your details have been sent', `Thank you, ${brief.name}. Our team will contact you on ${brief.phone}.`],
      error: ['Your details were not sent', 'Please check your connection and try again, or share them with us on WhatsApp.'],
    }[status];
    qs('#briefDoneTitle').textContent = copy[0];
    qs('#briefDoneText').textContent = copy[1];
    qs('#briefRetry').hidden = status !== 'error';
    qs('#briefReset').hidden = status === 'sending';
    briefForm.style.display = 'none';
    briefDone.classList.add('is-active');
  }

  async function sendBrief() {
    const loc = brief.locality || 'Hyderabad';
    const lines = [
      `Name: ${brief.name}`,
      `Phone: ${brief.phone}`,
      `Project: ${brief.space} (${loc})`,
      `Start: ${brief.time}`,
      `Budget: ${brief.budget}`,
      `Contact by: ${brief.channel}`,
      brief.note ? `Notes: ${brief.note}` : '',
    ].filter(Boolean);
    briefSummary.textContent = lines.join('\n');
    briefWa.href = `https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(['Hello AAYREK Interiors', ...lines].join('\n'))}`;

    showBriefStatus('sending');
    try {
      const resp = await window.AAYREK_LEADS.send({
        quoteId: brief.ref || '',
        source: 'commission_brief',
        stage: 'BRIEF',
        submitted: true,
        name: brief.name,
        phone: brief.phone,
        city: loc,
        projectType: brief.space,
        timeline: brief.time,
        budget: brief.budget,
        channel: brief.channel,
        note: brief.note,
      });
      if (resp && (resp.quoteId || resp.quote_id)) {
        brief.ref = resp.quoteId || resp.quote_id;
        briefWa.href = `https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(['Hello AAYREK Interiors', `Ref: ${brief.ref}`, ...lines].join('\n'))}`;
      }
      showBriefStatus('sent');
    } catch {
      showBriefStatus('error');
    }
  }
  qs('#briefRetry').addEventListener('click', sendBrief);

  briefNext.addEventListener('click', () => {
    if (brief.step === 1) {
      brief.locality = qs('#inLocality').value.trim();
      if (!brief.space) return (briefErr.textContent = 'Please choose what you need.');
    }
    if (brief.step === 2 && !brief.time) return (briefErr.textContent = 'Please choose when you would like to start.');
    if (brief.step === 3 && !brief.budget) return (briefErr.textContent = 'Please choose a budget.');
    if (brief.step === 4) {
      brief.name = qs('#inName').value.trim();
      brief.phone = qs('#inPhone').value.trim();
      brief.note = qs('#inNote').value.trim();
      if (!brief.name) return (briefErr.textContent = 'Please enter your name.');
      if (brief.phone.replace(/\D/g, '').length < 8) return (briefErr.textContent = 'Please enter a valid phone number.');

      return sendBrief();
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
    Object.assign(brief, { step: 1, space: '', locality: '', time: '', budget: '', name: '', phone: '', channel: 'WhatsApp', note: '', ref: '' });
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
