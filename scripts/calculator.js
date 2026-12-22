/* ==========================================================================
   AAYREK INTERIORS — Two-Stage Quote & Wardrobe Calculator Engine (v5)
   Stage 1 (Home Interiors): Building -> Rooms (Capped) -> Package -> Details -> Home Quote
   Stage 2 (Wardrobes):      Size/Count (<= Beds) -> Type -> Finish -> Core -> Final Quote
   Saves leads to localStorage ('aayrek_saved_quotes_v1') for Owner Lead Vault.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.AAYREK_DATA;
  if (!D || !D.calculator) return;

  const C = D.calculator;
  const STORAGE_KEY = 'aayrek_saved_quotes_v1';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof window.gsap !== 'undefined' && !reduceMotion;

  const qs = (s, ctx = document) => ctx.querySelector(s);
  const qsa = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  const viewport = qs('#cpViewport');
  const stepper = qs('#cpStepper');
  const progressFill = qs('#cpProgressFill');
  const stageBadge = qs('#cpStageBadge');
  const footer = qs('#cpFooter');
  const backBtn = qs('#cpBack');
  const nextBtn = qs('#cpNext');
  const contextLabel = qs('#cpContextLabel');
  const contextSub = qs('#cpContextSub');
  const veil = qs('#cpTransitionVeil');
  const veilSub = qs('#cpVeilSub');

  if (!viewport) return;

  /* Preset package from URL (?pkg=essential|signature|atelier) */
  const params = new URLSearchParams(window.location.search);
  const presetPkg = params.get('pkg');
  const validPreset = presetPkg && D.packages.some((p) => p.id === presetPkg) ? presetPkg : 'signature';

  /* Initial State */
  const state = {
    step: 1, // 1..5 = Stage 1 (Home), 6..10 = Stage 2 (Wardrobes)
    direction: 1, // +1 forward, -1 back (for directional slide animation)
    bhkId: '2bhk',
    sizeId: 'small',
    rooms: { living: 1, kitchen: 1, bedroom: 2, bathroom: 2, dining: 1 },
    packageId: validPreset,
    name: '',
    email: '',
    phone: '',
    whatsappOptIn: true,
    city: 'Hyderabad',
    wardrobeCount: 2,
    wardrobeHeightId: '7ft',
    wardrobeTypeId: 'sliding',
    finishId: 'laminate',
    coreId: 'hdf',
    quoteId: null,
    homeRecord: null,
    finalRecord: null,
  };

  /* Helpers */
  const getBhk = () => C.bhkTypes.find((b) => b.id === state.bhkId) || C.bhkTypes[1];
  const getPkg = () => D.packages.find((p) => p.id === state.packageId) || D.packages[1];
  const getHeight = () => C.wardrobeHeights.find((h) => h.id === state.wardrobeHeightId) || C.wardrobeHeights[2];
  const getWType = () => C.wardrobeTypes.find((w) => w.id === state.wardrobeTypeId) || C.wardrobeTypes[0];
  const getFinish = () => C.wardrobeFinishes.find((f) => f.id === state.finishId) || C.wardrobeFinishes[0];
  const getCore = () => C.coreMaterials.find((m) => m.id === state.coreId) || C.coreMaterials[1];
  const escapeAttr = (str) => String(str || '').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  function formatINR(amount) {
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} L`;
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }

  function getRoomMax(roomId) {
    const bhk = getBhk();
    const base = Number(bhk.rooms[roomId] ?? 0);
    /* Bedrooms are strictly capped at the selected BHK count;
       all other rooms allow up to +1 extra for utility / powder / second lounge needs. */
    return roomId === 'bedroom' ? base : base + 1;
  }

  function getBhkLabel() {
    const bhk = getBhk();
    const sz = bhk.sizes ? bhk.sizes.find((s) => s.id === state.sizeId) : null;
    return sz ? `${bhk.label} (${sz.label})` : bhk.label;
  }

  function getSizeSqft() {
    const bhk = getBhk();
    if (bhk.sizes && state.sizeId) {
      const sz = bhk.sizes.find((s) => s.id === state.sizeId);
      if (sz) return sz.sqft;
    }
    return bhk.defaultSqft;
  }

  function clampRoomsToBhk() {
    const bhk = getBhk();
    C.roomDefs.forEach((r) => {
      const def = Number(bhk.rooms[r.id] ?? 0);
      const max = getRoomMax(r.id);
      state.rooms[r.id] = Math.min(max, Math.max(0, state.rooms[r.id] ?? def));
    });
    const maxBeds = Number(state.rooms.bedroom || 0);
    state.wardrobeCount = Math.min(maxBeds, Math.max(0, state.wardrobeCount));
  }

  /* Pricing Math */
  function computeHomeEstimate() {
    const bhk = getBhk();
    const pkg = getPkg();
    const cityMul = C.cityMultiplier[state.city] || 1.0;
    const sqft = getSizeSqft();
    const sizeFactor = sqft / bhk.defaultSqft;
    const pkgRoomFactor = pkg.id === 'essential' ? 0.85 : pkg.id === 'signature' ? 1.18 : 1.68;

    let kitchenCost = 0;
    let homeRoomsCost = 0;
    C.roomDefs.forEach((r) => {
      const count = Math.min(getRoomMax(r.id), state.rooms[r.id] || 0);
      const line = count * r.baseRate * pkgRoomFactor * sizeFactor;
      if (r.id === 'kitchen') kitchenCost += line;
      else homeRoomsCost += line;
    });

    const subtotal = (homeRoomsCost + kitchenCost) * cityMul;
    const low = Math.round((subtotal * 0.92) / 5000) * 5000;
    const high = Math.round((subtotal * 1.1) / 5000) * 5000;

    return {
      sqft,
      homeRoomsCost: Math.round(homeRoomsCost * cityMul),
      kitchenCost: Math.round(kitchenCost * cityMul),
      subtotal: Math.round(subtotal),
      low,
      high,
      rangeLabel: `${formatINR(low)} – ${formatINR(high)}`,
    };
  }

  function computeWardrobeEstimate() {
    const maxBeds = Number(state.rooms.bedroom || 0);
    const count = Math.min(maxBeds, Math.max(0, state.wardrobeCount));
    if (count === 0) return 0;
    const cityMul = C.cityMultiplier[state.city] || 1.0;
    const h = getHeight();
    const wt = getWType();
    const f = getFinish();
    const core = getCore();
    return Math.round(count * h.widthSqft * f.ratePerSqft * wt.multiplier * core.multiplier * cityMul);
  }

  function computeCombined() {
    const home = computeHomeEstimate();
    const wardrobeCost = computeWardrobeEstimate();
    const total = home.subtotal + wardrobeCost;
    const low = Math.round((total * 0.92) / 5000) * 5000;
    const high = Math.round((total * 1.1) / 5000) * 5000;
    return {
      ...home,
      wardrobeCost,
      combinedTotal: total,
      combinedLow: low,
      combinedHigh: high,
      combinedRange: `${formatINR(low)} – ${formatINR(high)}`,
    };
  }

  /* Local Storage Persistence (Owner Vault) */
  function loadQuotes() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function upsertQuote(record) {
    const list = loadQuotes();
    const existingIdx = list.findIndex((item) => item.quoteId === record.quoteId);
    if (existingIdx >= 0) list[existingIdx] = record;
    else list.unshift(record);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* ignore storage quota issues */
    }
  }

  function buildHomeWhatsAppText(rec) {
    return [
      `AAYREK Interiors — Part 1: Home Interior Brief`,
      `Ref: ${rec.quoteId} | ${rec.createdAtLabel}`,
      `--------------------------------`,
      `Name: ${rec.name}`,
      `Phone: ${rec.phone}`,
      rec.email ? `Email: ${rec.email}` : '',
      `City: ${rec.city}`,
      `WhatsApp Updates: ${rec.whatsappOptIn ? 'Yes' : 'No'}`,
      `--------------------------------`,
      `Building Type: ${rec.bhkLabel} (~${rec.sizeSqft} sq ft)`,
      `Rooms Selected: Living ${rec.rooms.living}, Kitchen ${rec.rooms.kitchen}, Bedroom ${rec.rooms.bedroom}, Bath ${rec.rooms.bathroom}, Dining ${rec.rooms.dining}`,
      `Package Tier: ${rec.packageName} (${rec.packagePriceMark})`,
      `--------------------------------`,
      `Home Estimate: ${rec.homeEstimateRange}`,
      `(Rooms: ${formatINR(rec.homeRoomsCost)} | Kitchen: ${formatINR(rec.kitchenCost)})`,
      `Next: Configuring modular wardrobe details...`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  function buildFullWhatsAppText(rec) {
    return [
      `AAYREK Interiors — Complete Home + Wardrobe Quote`,
      `Ref: ${rec.quoteId} | ${rec.updatedAtLabel || rec.createdAtLabel}`,
      `--------------------------------`,
      `Name: ${rec.name}`,
      `Phone: ${rec.phone}`,
      rec.email ? `Email: ${rec.email}` : '',
      `City: ${rec.city}`,
      `WhatsApp Updates: ${rec.whatsappOptIn ? 'Yes' : 'No'}`,
      `--------------------------------`,
      `Building Type: ${rec.bhkLabel} (~${rec.sizeSqft} sq ft)`,
      `Rooms Selected: Living ${rec.rooms.living}, Kitchen ${rec.rooms.kitchen}, Bedroom ${rec.rooms.bedroom}, Bath ${rec.rooms.bathroom}, Dining ${rec.rooms.dining}`,
      `Package Tier: ${rec.packageName} (${rec.packagePriceMark})`,
      rec.wardrobeCount > 0
        ? `Wardrobes: ${rec.wardrobeCount} unit(s) · ${rec.wardrobeHeight} · ${rec.wardrobeType} · ${rec.finishLabel} · Core: ${rec.coreLabel}`
        : `Wardrobes: Not required (0 units)`,
      `--------------------------------`,
      `Home Rooms: ${formatINR(rec.homeRoomsCost)}`,
      `Modular Kitchen: ${formatINR(rec.kitchenCost)}`,
      `Wardrobes: ${formatINR(rec.wardrobeCost)}`,
      `Combined Indicative Range: ${rec.estimateRange}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  /* Stepper & Chrome Sync */
  const STAGE_1_LABELS = ['Building', 'Rooms', 'Package', 'Details', 'Home Quote'];
  const STAGE_2_LABELS = ['Size', 'Type', 'Finish', 'Core', 'Final Quote'];

  function syncChrome() {
    const isWardrobe = state.step >= 6;
    const labels = isWardrobe ? STAGE_2_LABELS : STAGE_1_LABELS;
    const localIdx = isWardrobe ? state.step - 6 : state.step - 1;

    stageBadge.textContent = isWardrobe ? 'Part 2 · Wardrobes' : 'Part 1 · Home Interiors';
    stageBadge.classList.toggle('is-wardrobe', isWardrobe);

    const overallFrac = Math.min(1, state.step / 10);
    progressFill.style.transform = `scaleX(${overallFrac.toFixed(3)})`;

    stepper.innerHTML = labels
      .map((name, i) => {
        const cls = i < localIdx ? 'is-done' : i === localIdx ? 'is-active' : '';
        return `
          <div class="cp-step-node ${cls}">
            <span class="cp-step-dot">${i < localIdx ? '✓' : `0${i + 1}`}</span>
            <span class="cp-step-text">${name}</span>
          </div>`;
      })
      .join('');

    /* Sticky footer visibility & labels */
    const hideFooter = state.step === 5 || state.step === 10;
    footer.style.display = hideFooter ? 'none' : 'block';

    backBtn.classList.toggle('is-hidden', state.step === 1);
    if (state.step === 4) nextBtn.textContent = 'View Home Estimate →';
    else if (state.step === 9) nextBtn.textContent = 'See Combined Estimate →';
    else nextBtn.textContent = 'Next →';

    /* Footer Context Summary */
    const bhk = getBhk();
    contextLabel.textContent = getBhkLabel();
    if (!isWardrobe) {
      const caps = [
        bhk.rooms.bedroom ? `Max ${bhk.rooms.bedroom} beds` : '',
        bhk.rooms.bathroom ? `${bhk.rooms.bathroom} baths` : '',
        bhk.rooms.kitchen ? `${bhk.rooms.kitchen} kitchen` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      contextSub.textContent = state.step >= 3 ? `${getPkg().name} · ${caps}` : caps;
    } else {
      contextSub.textContent = `${state.wardrobeCount} of ${state.rooms.bedroom} bedroom wardrobe(s) · ${getHeight().label}`;
    }
  }

  /* Smooth Directional Render */
  function animateStepIn() {
    if (!hasGsap) return;
    const xStart = state.direction >= 0 ? 32 : -32;
    window.gsap.fromTo(
      viewport,
      { opacity: 0, x: xStart },
      { opacity: 1, x: 0, duration: 0.32, ease: 'power3.out', clearProps: 'transform' }
    );
    const items = viewport.querySelectorAll('.cp-option-card, .cp-room-row, .cp-pick-card, .cp-field, .cp-result-hero, .cp-breakdown__row');
    if (items.length) {
      window.gsap.fromTo(
        items,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.3, stagger: 0.025, ease: 'power3.out', delay: 0.03, clearProps: 'transform' }
      );
    }
  }

  function transitionToWardrobes() {
    const maxBeds = Number(state.rooms.bedroom || 0);
    state.wardrobeCount = maxBeds;
    state.direction = 1;
    state.step = 6;

    if (!hasGsap || !veil) {
      render();
      return;
    }

    if (veilSub) {
      veilSub.textContent = `Configuring up to ${maxBeds} wardrobe(s) for your ${getBhkLabel()}`;
    }
    const tl = window.gsap.timeline();
    tl.to(veil, { opacity: 1, duration: 0.36, ease: 'power2.out', onStart: () => (veil.style.pointerEvents = 'auto') })
      .add(() => {
        render(true);
      })
      .to(veil, { opacity: 0, duration: 0.5, ease: 'power2.inOut', delay: 0.55, onComplete: () => (veil.style.pointerEvents = 'none') });
  }

  /* Main Step Renderer */
  function render(skipAnim = false) {
    syncChrome();
    const isWide = [3, 7, 8, 9].includes(state.step);
    viewport.classList.toggle('cp-viewport--wide', isWide);

    let html = '';

    /* ---- STAGE 1, STEP 1: BUILDING TYPE ---- */
    if (state.step === 1) {
      html = `
        <p class="cp-kicker">Step 01 of 05 · Home Interiors</p>
        <h1 class="cp-title">Select your building type</h1>
        <p class="cp-sub">Room counts are strictly matched and capped to your chosen home type so your estimate always stays accurate.</p>
        <div class="cp-stack">
          ${C.bhkTypes
            .map((b) => {
              const sel = b.id === state.bhkId;
              return `
                <div class="cp-option-card ${sel ? 'is-selected' : ''}">
                  <button type="button" class="cp-radio-row" data-bhk="${b.id}" aria-pressed="${sel}">
                    <span class="cp-radio-left">
                      <span class="cp-dot" aria-hidden="true"></span>
                      <span class="cp-radio-label">${b.label}</span>
                    </span>
                    <span class="cp-radio-meta">Up to ${b.rooms.bedroom} bed · ${b.rooms.bathroom} bath · ${b.rooms.kitchen} kitchen</span>
                  </button>
                  ${
                    sel && b.sizes
                      ? `
                        <div class="cp-sub-options">
                          ${b.sizes
                            .map(
                              (sz) => `
                              <button type="button" class="cp-sub-btn ${state.sizeId === sz.id ? 'is-selected' : ''}" data-size="${sz.id}" aria-pressed="${state.sizeId === sz.id}">
                                <span>
                                  <strong>${sz.label}</strong>
                                  <small>${sz.sub}</small>
                                </span>
                                <span class="cp-sub-mark" aria-hidden="true"></span>
                              </button>`
                            )
                            .join('')}
                        </div>`
                      : ''
                  }
                </div>`;
            })
            .join('')}
        </div>
        <p class="cp-err" id="cpErr" role="alert"></p>`;
    }

    /* ---- STAGE 1, STEP 2: CAPPED ROOMS ---- */
    else if (state.step === 2) {
      const bhk = getBhk();
      html = `
        <p class="cp-kicker">Step 02 of 05 · Home Interiors</p>
        <h1 class="cp-title">Confirm rooms to design</h1>
        <p class="cp-sub">Pre-set for your <strong>${getBhkLabel()}</strong>. Bedrooms are capped at <strong>${bhk.rooms.bedroom}</strong>; all other rooms allow up to <strong>+1 extra</strong>.</p>
        <div class="cp-stack">
          ${C.roomDefs
            .map((r) => {
              const max = getRoomMax(r.id);
              const count = Math.min(max, Math.max(0, state.rooms[r.id] ?? 0));
              const isBed = r.id === 'bedroom';
              return `
                <div class="cp-room-row ${count === 0 ? 'is-zero' : ''} ${count === max ? 'is-at-max' : ''}">
                  <div class="cp-room-info">
                    <strong>
                      ${r.label}
                      <span class="cp-cap-tag">${isBed ? `Max ${max} · BHK Cap` : `Max ${max}`}</span>
                    </strong>
                    <span>${r.note}</span>
                  </div>
                  <div class="cp-counter">
                    <button type="button" data-room="${r.id}" data-delta="-1" aria-label="Remove one ${r.label}" ${count <= 0 ? 'disabled' : ''}>−</button>
                    <output data-room-out="${r.id}" aria-live="polite">${count}</output>
                    <button type="button" data-room="${r.id}" data-delta="1" aria-label="Add one ${r.label}" ${count >= max ? 'disabled' : ''}>+</button>
                  </div>
                </div>`;
            })
            .join('')}
        </div>
        <p class="cp-limit-note">Bedrooms stay fixed to ${bhk.label} (max ${bhk.rooms.bedroom}). Living, Kitchen, Bathroom &amp; Dining allow +1 over default.</p>
        <p class="cp-err" id="cpErr" role="alert"></p>`;
    }

    /* ---- STAGE 1, STEP 3: PACKAGE TIER ---- */
    else if (state.step === 3) {
      html = `
        <p class="cp-kicker">Step 03 of 05 · Home Interiors</p>
        <h1 class="cp-title">Choose your finish level</h1>
        <p class="cp-sub">Pick the specification tier that matches your vision and budget.</p>
        <div class="cp-grid-3">
          ${D.packages
            .map((pkg) => {
              const sel = pkg.id === state.packageId;
              return `
                <button type="button" class="cp-pick-card ${sel ? 'is-selected' : ''}" data-pkg="${pkg.id}" aria-pressed="${sel}">
                  <div class="cp-pick-head">
                    <span class="cp-dot" aria-hidden="true"></span>
                    <span class="cp-pick-title">${pkg.name}</span>
                    <span class="cp-pick-tier">${pkg.priceMark}</span>
                  </div>
                  <div class="cp-pick-img">
                    <img src="${pkg.image}" alt="${pkg.alt}" />
                  </div>
                  <div class="cp-pick-body">
                    <p>${pkg.subtitle}</p>
                    <ul class="cp-check-list">
                      ${pkg.highlights.slice(0, 3).map((h) => `<li>${h}</li>`).join('')}
                    </ul>
                    <p class="cp-pick-meta">${pkg.warranty}</p>
                  </div>
                </button>`;
            })
            .join('')}
        </div>
        <p class="cp-err" id="cpErr" role="alert"></p>`;
    }

    /* ---- STAGE 1, STEP 4: MINIMAL CLIENT DETAILS ---- */
    else if (state.step === 4) {
      html = `
        <p class="cp-kicker">Step 04 of 05 · Home Interiors</p>
        <h1 class="cp-title">Where should we send your estimate?</h1>
        <p class="cp-sub">Share minimal contact details to unlock your Home Interior estimate, send it directly to our WhatsApp desk, and proceed to Wardrobe sizing.</p>
        <form class="cp-form" id="cpLeadForm" novalidate>
          <div class="cp-field">
            <label for="cpName">Full Name *</label>
            <input type="text" id="cpName" value="${escapeAttr(state.name)}" placeholder="Your name" required />
          </div>
          <div class="cp-field">
            <label for="cpPhone">WhatsApp / Phone Number (+91) *</label>
            <input type="tel" id="cpPhone" value="${escapeAttr(state.phone)}" placeholder="+91 98XXX XXXXX" required />
          </div>
          <div class="cp-field">
            <label for="cpCity">City *</label>
            <select id="cpCity">
              ${D.brand.cities
                .map((city) => `<option value="${city}" ${state.city === city ? 'selected' : ''}>${city}</option>`)
                .join('')}
            </select>
          </div>
          <div class="cp-field">
            <label for="cpEmail">Email (Optional)</label>
            <input type="email" id="cpEmail" value="${escapeAttr(state.email)}" placeholder="name@example.com" />
          </div>
          <label class="cp-checkbox">
            <input type="checkbox" id="cpWaOpt" ${state.whatsappOptIn ? 'checked' : ''} />
            <span>Send estimate &amp; complimentary site visit slots on WhatsApp</span>
          </label>
        </form>
        <p class="cp-err" id="cpErr" role="alert"></p>`;
    }

    /* ---- STAGE 1, STEP 5: HOME ESTIMATE + WHATSAPP HANDOFF -> WARDROBES ---- */
    else if (state.step === 5 && state.homeRecord) {
      const rec = state.homeRecord;
      const waMsg = buildHomeWhatsAppText(rec);
      const waUrl = `https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(waMsg)}`;
      const hasBeds = Number(rec.rooms.bedroom || 0) > 0;

      html = `
        <p class="cp-kicker">Part 1 Complete · Ref ${rec.quoteId}</p>
        <div class="cp-result-hero">
          <p class="cp-result-kicker">Indicative Home Interiors Estimate</p>
          <p class="cp-result-range">${rec.homeEstimateRange}</p>
          <p class="cp-result-note">
            For your <strong>${rec.bhkLabel}</strong> in <strong>${rec.city}</strong> ·
            <strong>${rec.packageName}</strong>. Saved to our desk — share this brief on WhatsApp and continue to configure your modular wardrobes.
          </p>
        </div>

        <div class="cp-breakdown">
          <div class="cp-breakdown__row">
            <span>Home Rooms (Living ${rec.rooms.living} · Bed ${rec.rooms.bedroom} · Bath ${rec.rooms.bathroom} · Dining ${rec.rooms.dining})</span>
            <strong>${formatINR(rec.homeRoomsCost)}</strong>
          </div>
          <div class="cp-breakdown__row">
            <span>Modular Kitchen (${rec.rooms.kitchen} unit)</span>
            <strong>${formatINR(rec.kitchenCost)}</strong>
          </div>
          <div class="cp-breakdown__row" style="border-bottom-color:var(--navy);">
            <span><strong>Part 1 Estimate Range</strong></span>
            <strong>${rec.homeEstimateRange}</strong>
          </div>
        </div>

        <div class="cp-result-actions">
          ${
            hasBeds
              ? `
                <button type="button" class="cp-btn-primary cp-btn-gold" id="cpSendAndWardrobe" data-wa="${escapeAttr(waUrl)}">
                  Send on WhatsApp &amp; Configure Wardrobes →
                </button>
                <div class="cp-btn-row">
                  <button type="button" class="cp-text-link" id="cpOnlyWardrobe">Configure Wardrobes Without WhatsApp</button>
                  <a href="index.html" class="cp-text-link">Skip &amp; Return Home</a>
                </div>`
              : `
                <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="cp-btn-primary cp-btn-gold">
                  Send Brief on WhatsApp →
                </a>
                <a href="index.html" class="cp-text-link">Done — Return Home</a>`
          }
        </div>`;
    }

    /* ---- STAGE 2, STEP 6: WARDROBE COUNT (<= BEDROOMS) & HEIGHT ---- */
    else if (state.step === 6) {
      const maxBeds = Number(state.rooms.bedroom || 0);
      html = `
        <p class="cp-kicker">Step 01 of 05 · Modular Wardrobes</p>
        <h1 class="cp-title">What is the height of your wardrobe?</h1>
        <p class="cp-sub">Pre-synced with your <strong>${maxBeds} bedroom(s)</strong> from Part 1. Choose how many wardrobes to include and their height.</p>
        <div class="cp-notice">Standard 7 ft height has been set for your convenience</div>

        <div class="cp-room-row is-at-max" style="margin-bottom:1.15rem;">
          <div class="cp-room-info">
            <strong>
              Number of Wardrobes
              <span class="cp-cap-tag">Max ${maxBeds}</span>
            </strong>
            <span>Matched to the ${maxBeds} bedroom(s) selected in your ${getBhkLabel()}. Set to 0 to skip wardrobes.</span>
          </div>
          <div class="cp-counter">
            <button type="button" data-wcount="-1" aria-label="Decrease wardrobe count" ${state.wardrobeCount <= 0 ? 'disabled' : ''}>−</button>
            <output data-room-out="wcount" aria-live="polite">${state.wardrobeCount}</output>
            <button type="button" data-wcount="1" aria-label="Increase wardrobe count" ${state.wardrobeCount >= maxBeds ? 'disabled' : ''}>+</button>
          </div>
        </div>

        <div class="cp-stack" style="${state.wardrobeCount === 0 ? 'opacity:0.4;pointer-events:none;' : ''}">
          ${C.wardrobeHeights
            .map((h) => {
              const sel = h.id === state.wardrobeHeightId;
              return `
                <div class="cp-option-card ${sel ? 'is-selected' : ''}">
                  <button type="button" class="cp-radio-row" data-height="${h.id}" aria-pressed="${sel}">
                    <span class="cp-radio-left">
                      <span class="cp-dot" aria-hidden="true"></span>
                      <span class="cp-radio-label">${h.label}</span>
                    </span>
                    <span class="cp-radio-meta">${h.note}${h.standard ? ' · Standard' : ''}</span>
                  </button>
                </div>`;
            })
            .join('')}
        </div>
        <p class="cp-err" id="cpErr" role="alert"></p>`;
    }

    /* ---- STAGE 2, STEP 7: WARDROBE TYPE ---- */
    else if (state.step === 7) {
      html = `
        <p class="cp-kicker">Step 02 of 05 · Modular Wardrobes</p>
        <h1 class="cp-title">Select the type of wardrobe</h1>
        <p class="cp-sub">Applied across <strong>${state.wardrobeCount} wardrobe(s)</strong> · ${getHeight().label} height.</p>
        <div class="cp-grid-2">
          ${C.wardrobeTypes
            .map((wt) => {
              const sel = wt.id === state.wardrobeTypeId;
              return `
                <button type="button" class="cp-pick-card ${sel ? 'is-selected' : ''}" data-wtype="${wt.id}" aria-pressed="${sel}">
                  <div class="cp-pick-head">
                    <span class="cp-dot" aria-hidden="true"></span>
                    <span class="cp-pick-title">${wt.label}</span>
                  </div>
                  <div class="cp-pick-img">
                    <img src="${wt.image}" alt="${wt.alt}" />
                  </div>
                  <div class="cp-pick-body">
                    <p>${wt.desc}</p>
                    <p class="cp-pick-meta">${wt.tip}</p>
                  </div>
                </button>`;
            })
            .join('')}
        </div>
        <p class="cp-err" id="cpErr" role="alert"></p>`;
    }

    /* ---- STAGE 2, STEP 8: PREFERRED FINISH ---- */
    else if (state.step === 8) {
      html = `
        <p class="cp-kicker">Step 03 of 05 · Modular Wardrobes</p>
        <h1 class="cp-title">Select your preferred finish</h1>
        <p class="cp-sub">Choose how your wardrobe shutters look, feel, and resist everyday wear.</p>
        <div class="cp-grid-3">
          ${C.wardrobeFinishes
            .map((f) => {
              const sel = f.id === state.finishId;
              return `
                <button type="button" class="cp-pick-card ${sel ? 'is-selected' : ''}" data-finish="${f.id}" aria-pressed="${sel}">
                  <div class="cp-pick-head">
                    <span class="cp-dot" aria-hidden="true"></span>
                    <span class="cp-pick-title" style="font-size:1.25rem;">${f.label}</span>
                    <span class="cp-pick-tier">${f.tier}</span>
                  </div>
                  <div class="cp-pick-img">
                    <img src="${f.image}" alt="${f.label}" />
                  </div>
                  <div class="cp-pick-body">
                    <p>${f.proTip}</p>
                  </div>
                </button>`;
            })
            .join('')}
        </div>
        <p class="cp-err" id="cpErr" role="alert"></p>`;
    }

    /* ---- STAGE 2, STEP 9: CORE MATERIAL (FILTERED BY FINISH) ---- */
    else if (state.step === 9) {
      const fin = getFinish();
      const allowed = C.coreMaterials.filter((m) => fin.allowedCores.includes(m.id));
      if (!fin.allowedCores.includes(state.coreId)) state.coreId = allowed[0].id;

      html = `
        <p class="cp-kicker">Step 04 of 05 · Modular Wardrobes</p>
        <h1 class="cp-title">Select your preferred core material</h1>
        <div class="cp-notice">Core options shown are matched for ${fin.label}</div>
        <div class="${allowed.length === 2 ? 'cp-grid-2' : 'cp-grid-3'}">
          ${allowed
            .map((m) => {
              const sel = m.id === state.coreId;
              return `
                <button type="button" class="cp-pick-card ${sel ? 'is-selected' : ''}" data-core="${m.id}" aria-pressed="${sel}">
                  <div class="cp-pick-head">
                    <span class="cp-dot" aria-hidden="true"></span>
                    <span class="cp-pick-title" style="font-size:1.3rem;">${m.label}</span>
                    <span class="cp-pick-tier">${m.tier}</span>
                  </div>
                  <div class="cp-pick-img">
                    <img src="${m.image}" alt="${m.label}" />
                  </div>
                  <div class="cp-pick-body">
                    <p>${m.desc}</p>
                    <p class="cp-pick-meta">${m.proTip}</p>
                  </div>
                </button>`;
            })
            .join('')}
        </div>
        <p class="cp-err" id="cpErr" role="alert"></p>`;
    }

    /* ---- STAGE 2, STEP 10: COMBINED FINAL QUOTE ---- */
    else if (state.step === 10 && state.finalRecord) {
      const rec = state.finalRecord;
      const msg = buildFullWhatsAppText(rec);
      const waHref = `https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(msg)}`;
      const mailHref = `mailto:${D.brand.email}?subject=${encodeURIComponent(`AAYREK Complete Quote ${rec.quoteId} — ${rec.name} (${rec.city})`)}&body=${encodeURIComponent(msg)}`;

      html = `
        <p class="cp-kicker">Complete Quote Saved · Ref ${rec.quoteId}</p>
        <div class="cp-result-hero">
          <p class="cp-result-kicker">Combined Home + Wardrobe Estimate</p>
          <p class="cp-result-range">${rec.estimateRange}</p>
          <p class="cp-result-note">
            Prepared for <strong>${rec.name}</strong> · <strong>${rec.bhkLabel}</strong> in <strong>${rec.city}</strong>
            under <strong>${rec.packageName}</strong>. Final line-item BOQ follows your site visit.
          </p>
        </div>

        <div class="cp-breakdown">
          <div class="cp-breakdown__row">
            <span>Home Rooms (Living ${rec.rooms.living} · Bed ${rec.rooms.bedroom} · Bath ${rec.rooms.bathroom} · Dining ${rec.rooms.dining})</span>
            <strong>${formatINR(rec.homeRoomsCost)}</strong>
          </div>
          <div class="cp-breakdown__row">
            <span>Modular Kitchen (${rec.rooms.kitchen} unit)</span>
            <strong>${formatINR(rec.kitchenCost)}</strong>
          </div>
          <div class="cp-breakdown__row">
            <span>${
              rec.wardrobeCount > 0
                ? `Wardrobes (${rec.wardrobeCount} × ${rec.wardrobeHeight} · ${rec.wardrobeType} · ${rec.finishLabel} · ${rec.coreLabel})`
                : 'Wardrobes (Skipped)'
            }</span>
            <strong>${formatINR(rec.wardrobeCost)}</strong>
          </div>
          <div class="cp-breakdown__row" style="border-bottom-color:var(--navy);">
            <span><strong>Indicative Combined Range</strong></span>
            <strong>${rec.estimateRange}</strong>
          </div>
        </div>

        <div class="cp-result-actions">
          <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="cp-btn-primary cp-btn-gold">
            Send Complete Quote on WhatsApp →
          </a>
          <div class="cp-btn-row">
            <button type="button" class="cp-btn-outline" id="cpDownloadTxt">Download Summary (.txt)</button>
            <a href="${mailHref}" class="cp-btn-outline">Email Brief</a>
            <button type="button" class="cp-btn-outline" id="cpRecalc">Recalculate</button>
          </div>
          <a href="index.html" class="cp-text-link">← Return to AAYREK Home</a>
        </div>`;
    }

    viewport.innerHTML = html;
    window.scrollTo({ top: 0, behavior: 'auto' });
    bindEvents();
    if (!skipAnim) animateStepIn();
  }

  function bumpOutput(key) {
    const out = qs(`[data-room-out="${key}"]`, viewport);
    if (!out) return;
    out.classList.remove('is-bumped');
    void out.offsetWidth;
    out.classList.add('is-bumped');
  }

  function bindEvents() {
    /* Step 1: Building Type */
    qsa('[data-bhk]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.bhkId = btn.dataset.bhk;
        const bhk = getBhk();
        state.sizeId = bhk.sizes ? bhk.sizes[0].id : null;
        state.rooms = { ...bhk.rooms };
        state.wardrobeCount = bhk.rooms.bedroom || 0;
        state.direction = 1;
        render(true);
      })
    );
    qsa('[data-size]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.sizeId = btn.dataset.size;
        render(true);
      })
    );

    /* Step 2: Capped Rooms */
    qsa('[data-room]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        const id = btn.dataset.room;
        const max = getRoomMax(id);
        const cur = state.rooms[id] ?? 0;
        const next = Math.min(max, Math.max(0, cur + Number(btn.dataset.delta)));
        state.rooms[id] = next;
        if (id === 'bedroom') state.wardrobeCount = Math.min(next, state.wardrobeCount || next);
        render(true);
        bumpOutput(id);
      })
    );

    /* Step 3: Package */
    qsa('[data-pkg]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.packageId = btn.dataset.pkg;
        render(true);
      })
    );

    /* Step 5: WhatsApp handoff -> Wardrobe flow */
    const sendAndWardrobe = qs('#cpSendAndWardrobe', viewport);
    if (sendAndWardrobe) {
      sendAndWardrobe.addEventListener('click', () => {
        const url = sendAndWardrobe.dataset.wa;
        window.open(url, '_blank', 'noopener,noreferrer');
        transitionToWardrobes();
      });
    }
    const onlyWardrobe = qs('#cpOnlyWardrobe', viewport);
    if (onlyWardrobe) {
      onlyWardrobe.addEventListener('click', () => transitionToWardrobes());
    }

    /* Step 6: Wardrobe Count (<= selected bedrooms) & Height */
    qsa('[data-wcount]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        const maxBeds = Number(state.rooms.bedroom || 0);
        state.wardrobeCount = Math.min(maxBeds, Math.max(0, state.wardrobeCount + Number(btn.dataset.wcount)));
        render(true);
        bumpOutput('wcount');
      })
    );
    qsa('[data-height]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.wardrobeHeightId = btn.dataset.height;
        render(true);
      })
    );

    /* Step 7: Type */
    qsa('[data-wtype]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.wardrobeTypeId = btn.dataset.wtype;
        render(true);
      })
    );

    /* Step 8: Finish */
    qsa('[data-finish]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.finishId = btn.dataset.finish;
        render(true);
      })
    );

    /* Step 9: Core Material */
    qsa('[data-core]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.coreId = btn.dataset.core;
        render(true);
      })
    );

    /* Step 10: Final Actions */
    const dl = qs('#cpDownloadTxt', viewport);
    if (dl && state.finalRecord) {
      dl.addEventListener('click', () => {
        const blob = new Blob([buildFullWhatsAppText(state.finalRecord)], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${state.finalRecord.quoteId}-AAYREK-Complete-Quote.txt`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }
    const recalc = qs('#cpRecalc', viewport);
    if (recalc) {
      recalc.addEventListener('click', () => {
        state.direction = -1;
        state.step = 1;
        state.quoteId = null;
        state.homeRecord = null;
        state.finalRecord = null;
        render();
      });
    }
  }

  /* Save Stage 1 (Home Interiors) & Stage 2 (Combined Home + Wardrobes) */
  function saveHomeQuote() {
    const est = computeHomeEstimate();
    const now = new Date();
    const quoteId = state.quoteId || `AAY-${now.getFullYear()}-${String(1000 + (Date.now() % 9000))}`;
    state.quoteId = quoteId;

    const record = {
      quoteId,
      stage: 'HOME_ONLY',
      createdAt: now.toISOString(),
      createdAtLabel: now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
      name: state.name,
      email: state.email,
      phone: state.phone,
      whatsappOptIn: state.whatsappOptIn,
      city: state.city,
      bhkLabel: getBhkLabel(),
      sizeSqft: est.sqft,
      rooms: { ...state.rooms },
      packageName: getPkg().name,
      packagePriceMark: getPkg().priceMark,
      homeRoomsCost: est.homeRoomsCost,
      kitchenCost: est.kitchenCost,
      homeEstimateRange: est.rangeLabel,
      wardrobeCount: 0,
      wardrobeHeight: '',
      wardrobeType: '',
      finishLabel: '',
      coreLabel: '',
      wardrobeCost: 0,
      estimateRange: est.rangeLabel,
    };
    state.homeRecord = record;
    upsertQuote(record);
  }

  function saveFinalCombinedQuote() {
    const est = computeCombined();
    const now = new Date();
    const base = state.homeRecord || {};
    const record = {
      ...base,
      quoteId: state.quoteId || `AAY-${now.getFullYear()}-${String(1000 + (Date.now() % 9000))}`,
      stage: 'COMPLETE',
      updatedAt: now.toISOString(),
      updatedAtLabel: now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
      name: state.name,
      email: state.email,
      phone: state.phone,
      whatsappOptIn: state.whatsappOptIn,
      city: state.city,
      bhkLabel: getBhkLabel(),
      sizeSqft: est.sqft,
      rooms: { ...state.rooms },
      packageName: getPkg().name,
      packagePriceMark: getPkg().priceMark,
      homeRoomsCost: est.homeRoomsCost,
      kitchenCost: est.kitchenCost,
      wardrobeCount: state.wardrobeCount,
      wardrobeHeight: state.wardrobeCount > 0 ? getHeight().label : '',
      wardrobeType: state.wardrobeCount > 0 ? getWType().label : '',
      finishLabel: state.wardrobeCount > 0 ? getFinish().label : '',
      coreLabel: state.wardrobeCount > 0 ? getCore().label : '',
      wardrobeCost: est.wardrobeCost,
      estimateRange: est.combinedRange,
    };
    state.finalRecord = record;
    upsertQuote(record);
  }

  /* Navigation Controls */
  function goNext() {
    const err = qs('#cpErr', viewport);
    state.direction = 1;

    if (state.step === 1) {
      clampRoomsToBhk();
      state.step = 2;
      return render();
    }

    if (state.step === 2) {
      const totalRooms = Object.values(state.rooms).reduce((a, b) => a + b, 0);
      if (totalRooms === 0) {
        if (err) err.textContent = 'Please keep at least one room selected to continue.';
        return;
      }
      state.step = 3;
      return render();
    }

    if (state.step === 3) {
      state.step = 4;
      return render();
    }

    if (state.step === 4) {
      state.name = (qs('#cpName')?.value || '').trim();
      state.phone = (qs('#cpPhone')?.value || '').trim();
      state.city = qs('#cpCity')?.value || 'Hyderabad';
      state.email = (qs('#cpEmail')?.value || '').trim();
      state.whatsappOptIn = Boolean(qs('#cpWaOpt')?.checked);

      if (!state.name) {
        if (err) err.textContent = 'Please enter your name.';
        return;
      }
      if (state.phone.replace(/\D/g, '').length < 8) {
        if (err) err.textContent = 'Please enter a valid phone or WhatsApp number.';
        return;
      }
      saveHomeQuote();
      state.step = 5;
      return render();
    }

    if (state.step === 6) {
      if (state.wardrobeCount === 0) {
        saveFinalCombinedQuote();
        state.step = 10;
        return render();
      }
      state.step = 7;
      return render();
    }

    if (state.step === 9) {
      saveFinalCombinedQuote();
      state.step = 10;
      return render();
    }

    if (state.step < 10) {
      state.step += 1;
      render();
    }
  }

  function goBack() {
    state.direction = -1;
    if (state.step === 6) state.step = 5;
    else if (state.step > 1) state.step -= 1;
    render();
  }

  backBtn.addEventListener('click', goBack);
  nextBtn.addEventListener('click', goNext);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A' && state.step !== 5 && state.step !== 10) {
      e.preventDefault();
      goNext();
    }
  });

  /* Boot */
  clampRoomsToBhk();
  render();
})();
