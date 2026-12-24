/* ==========================================================================
   AAYREK INTERIORS — Quote calculator (v6)
   Home -> Rooms -> Package -> Wardrobes -> Your details -> Estimate
   "See my estimate" sends every answer to the backend (/api/leads) first. The estimate is shown
   only after the lead is saved, so each estimate a customer sees is in the admin panel under Leads.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.AAYREK_DATA;
  if (!D || !D.calculator) return;

  const C = D.calculator;
  const LEADS = window.AAYREK_LEADS;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof window.gsap !== 'undefined' && !reduceMotion;

  const qs = (s, ctx = document) => ctx.querySelector(s);
  const qsa = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  const viewport = qs('#cpViewport');
  const stepper = qs('#cpStepper');
  const progressFill = qs('#cpProgressFill');
  const footer = qs('#cpFooter');
  const backBtn = qs('#cpBack');
  const nextBtn = qs('#cpNext');
  const contextLabel = qs('#cpContextLabel');
  const contextSub = qs('#cpContextSub');

  if (!viewport) return;

  /* Preset package from URL (?pkg=aadi|aarav|anant) */
  const presetPkg = new URLSearchParams(window.location.search).get('pkg');

  const state = {
    step: 'home', // an id from STEPS
    direction: 1, // +1 forward, -1 back (for directional slide animation)
    bhkId: '2bhk',
    sizeId: 'small',
    rooms: { living: 1, kitchen: 1, bedroom: 2, bathroom: 2, dining: 1 },
    packageId: D.packages.some((p) => p.id === presetPkg) ? presetPkg : 'aarav',
    name: '',
    email: '',
    phone: '',
    whatsappOptIn: true,
    city: 'Hyderabad',
    wardrobeCount: 2,
    wardrobeHeightId: '7ft',
    wardrobeTypeId: 'sliding',
    finishId: 'laminate',
    finishLook: '',
    coreId: 'hdhmr',
    handle: '',
    accessories: [],
    quoteId: null, // kept while the customer changes answers, so they stay one lead
    sending: false,
    record: null, // the saved quote shown on the estimate screen
  };

  /* Helpers */
  const getBhk = () => C.bhkTypes.find((b) => b.id === state.bhkId) || C.bhkTypes[1];
  const getPkg = () => D.packages.find((p) => p.id === state.packageId) || D.packages[1];
  const getHeight = () => C.wardrobeHeights.find((h) => h.id === state.wardrobeHeightId) || C.wardrobeHeights[2];
  const getWType = () => C.wardrobeTypes.find((w) => w.id === state.wardrobeTypeId) || C.wardrobeTypes[0];
  const getFinish = () => C.wardrobeFinishes.find((f) => f.id === state.finishId) || C.wardrobeFinishes[0];
  const getCore = () => C.coreMaterials.find((m) => m.id === state.coreId) || C.coreMaterials[0];
  const escapeAttr = (str) => String(str || '').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function formatINR(amount) {
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} L`;
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
  const roomSummary = (rooms) => `${rooms.bedroom} bed · ${rooms.bathroom} bath · ${rooms.kitchen} kitchen`;
  const whatsAppLink = (text) => `https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(text)}`;

  /* Wardrobes are part of the quote for larger homes (3 BHK and above) */
  const wardrobesRequired = () => getBhk().rooms.bedroom >= C.wardrobesRequiredFrom;
  const getWardrobeMin = () => (wardrobesRequired() ? 1 : 0);
  const getRoomMin = (roomId) => (roomId === 'bedroom' ? getWardrobeMin() : 0);

  function getRoomMax(roomId) {
    const bhk = getBhk();
    const base = Number(bhk.rooms[roomId] ?? 0);
    /* Bedrooms are capped at the BHK count (a villa has its own limit);
       all other rooms allow up to +1 extra for utility / powder / second lounge needs. */
    return roomId === 'bedroom' ? bhk.maxBedrooms || base : base + 1;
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

  /* The steps in order. "group" is the label in the progress bar; "when" leaves out steps that don't apply. */
  const hasWardrobes = () => state.wardrobeCount > 0;
  const STEPS = [
    { id: 'home', group: 'Home', view: homeView },
    { id: 'rooms', group: 'Rooms', view: roomsView },
    { id: 'package', group: 'Package', view: packageView, wide: true },
    { id: 'wardrobes', group: 'Wardrobes', view: wardrobesView, when: () => state.rooms.bedroom > 0 },
    { id: 'doors', group: 'Wardrobes', view: doorsView, wide: true, when: hasWardrobes },
    { id: 'finish', group: 'Wardrobes', view: finishView, wide: true, when: hasWardrobes },
    { id: 'board', group: 'Wardrobes', view: boardView, wide: true, when: hasWardrobes },
    { id: 'extras', group: 'Wardrobes', view: extrasView, wide: true, when: hasWardrobes },
    { id: 'details', group: 'Your details', view: detailsView },
    { id: 'estimate', group: 'Estimate', view: estimateView },
  ];
  const GROUPS = [...new Set(STEPS.map((s) => s.group))];
  const activeSteps = () => STEPS.filter((s) => !s.when || s.when());

  /* ---- Pricing ---- */
  function computeEstimate() {
    const cityMul = C.cityMultiplier[state.city] || 1.0;
    const sqft = getSizeSqft();
    const factor = getPkg().roomFactor * (sqft / getBhk().defaultSqft) * cityMul;

    let kitchenCost = 0;
    let homeRoomsCost = 0;
    C.roomDefs.forEach((r) => {
      const line = (state.rooms[r.id] || 0) * r.baseRate * factor;
      if (r.id === 'kitchen') kitchenCost += line;
      else homeRoomsCost += line;
    });
    const wardrobeCost = Math.round(
      state.wardrobeCount * getHeight().widthSqft * getFinish().ratePerSqft * getWType().multiplier * getCore().multiplier * cityMul
    );

    const total = Math.round(homeRoomsCost + kitchenCost) + wardrobeCost;
    const low = Math.round((total * 0.92) / 5000) * 5000;
    const high = Math.round((total * 1.1) / 5000) * 5000;
    return {
      sizeSqft: sqft,
      homeRoomsCost: Math.round(homeRoomsCost),
      kitchenCost: Math.round(kitchenCost),
      wardrobeCost,
      estimateRange: `${formatINR(low)} – ${formatINR(high)}`,
    };
  }

  /* ---- The lead: every answer the customer gave ---- */

  /* Optional wardrobe choices, stored on the lead as [label, value] pairs */
  function getSpecs() {
    if (!hasWardrobes()) return [];
    const extras = C.wardrobeAccessories.filter((a) => state.accessories.includes(a.id)).map((a) => a.label);
    return [
      [getFinish().looksTitle, state.finishLook],
      ['Handles', state.handle],
      ['Accessories', extras.join(', ')],
    ].filter(([, value]) => value);
  }

  function buildRecord() {
    const wardrobes = hasWardrobes();
    state.quoteId = state.quoteId || LEADS.newRef('AAY');
    return {
      quoteId: state.quoteId,
      source: 'calculator',
      stage: wardrobes ? 'COMPLETE' : 'HOME_ONLY',
      submitted: true,
      dateLabel: new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' }),
      name: state.name,
      email: state.email,
      phone: state.phone,
      whatsappOptIn: state.whatsappOptIn,
      city: state.city,
      bhkLabel: getBhkLabel(),
      rooms: { ...state.rooms },
      packageName: getPkg().name,
      packagePriceMark: getPkg().priceMark,
      wardrobeCount: state.wardrobeCount,
      wardrobeHeight: wardrobes ? getHeight().label : '',
      wardrobeType: wardrobes ? getWType().label : '',
      finishLabel: wardrobes ? getFinish().label : '',
      coreLabel: wardrobes ? getCore().label : '',
      looksTitle: getFinish().looksTitle,
      specs: getSpecs(),
      ...computeEstimate(),
    };
  }

  const roomsText = (rooms) =>
    C.roomDefs
      .filter((r) => rooms[r.id] > 0)
      .map((r) => `${r.label} ${rooms[r.id]}`)
      .join(', ');

  const wardrobeText = (rec) =>
    rec.wardrobeCount > 0
      ? `${plural(rec.wardrobeCount, 'wardrobe')} (${rec.wardrobeHeight}, ${rec.wardrobeType.toLowerCase()} doors, ${rec.finishLabel} on ${rec.coreLabel})`
      : 'Wardrobes (none)';

  function buildAnswersText(rec) {
    return [
      `Name: ${rec.name}`,
      `Phone: ${rec.phone}`,
      rec.email ? `Email: ${rec.email}` : '',
      `City: ${rec.city}`,
      `Home: ${rec.bhkLabel}, about ${rec.sizeSqft} sq ft`,
      `Rooms: ${roomsText(rec.rooms)}`,
      `Package: ${rec.packageName}`,
      `Wardrobes: ${rec.wardrobeCount > 0 ? wardrobeText(rec) : 'None'}`,
      ...rec.specs.map(([label, value]) => `${label}: ${value}`),
    ]
      .filter(Boolean)
      .join('\n');
  }

  function buildQuoteText(rec) {
    return [
      `AAYREK Interiors: my estimate`,
      `Ref: ${rec.quoteId}, ${rec.dateLabel}`,
      '',
      buildAnswersText(rec),
      '',
      `Rooms: ${formatINR(rec.homeRoomsCost)}`,
      `Modular kitchen: ${formatINR(rec.kitchenCost)}`,
      `Wardrobes: ${formatINR(rec.wardrobeCost)}`,
      `Estimated total: ${rec.estimateRange}`,
    ].join('\n');
  }

  /* ---- Progress bar, footer and buttons ---- */
  function syncChrome() {
    const steps = activeSteps();
    const index = steps.findIndex((s) => s.id === state.step);
    const groupIndex = GROUPS.indexOf(steps[index].group);

    progressFill.style.transform = `scaleX(${((index + 1) / steps.length).toFixed(3)})`;
    stepper.innerHTML = GROUPS.map((name, i) => {
      const cls = i < groupIndex ? 'is-done' : i === groupIndex ? 'is-active' : '';
      return `
        <div class="cp-step-node ${cls}" ${i === groupIndex ? 'aria-current="step"' : ''}>
          <span class="cp-step-dot">${i < groupIndex ? '✓' : i + 1}</span>
          <span class="cp-step-text">${name}</span>
        </div>`;
    }).join('');

    footer.style.display = state.step === 'estimate' ? 'none' : 'block';
    backBtn.classList.toggle('is-hidden', index === 0);
    syncSendButton();

    contextLabel.textContent = getBhkLabel();
    contextSub.textContent =
      steps[index].group === 'Wardrobes'
        ? `${plural(state.wardrobeCount, 'wardrobe')} · ${getHeight().label}`
        : `${index > 1 ? `${getPkg().name} · ` : ''}${roomSummary(state.rooms)}`;
  }

  function syncSendButton() {
    nextBtn.disabled = state.sending;
    backBtn.disabled = state.sending;
    nextBtn.textContent = state.sending ? 'Sending…' : state.step === 'details' ? 'See my estimate →' : 'Next →';
  }

  /* Smooth Directional Render */
  function animateStepIn() {
    if (!hasGsap) return;
    window.gsap.fromTo(
      viewport,
      { opacity: 0, x: state.direction >= 0 ? 32 : -32 },
      { opacity: 1, x: 0, duration: 0.32, ease: 'power3.out', clearProps: 'transform' }
    );
    const items = viewport.querySelectorAll('.cp-option-card, .cp-extra, .cp-room-row, .cp-pick-card, .cp-field, .cp-result-hero, .cp-breakdown__row');
    if (items.length) {
      window.gsap.fromTo(
        items,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.3, stagger: 0.025, ease: 'power3.out', delay: 0.03, clearProps: 'transform' }
      );
    }
  }

  /* Re-render after a choice on the same step: keep the scroll position and keyboard focus */
  function renderInPlace() {
    const y = window.scrollY;
    const { dataset } = document.activeElement || {};
    const key = dataset && Object.keys(dataset)[0];
    const value = key && dataset[key];
    const delta = dataset && dataset.delta;
    render(true);
    window.scrollTo({ top: y, behavior: 'auto' });
    if (!key) return;
    const match = qsa('button', viewport).find((b) => b.dataset[key] === value && b.dataset.delta === delta);
    if (match) match.focus({ preventScroll: true });
  }

  function render(skipAnim = false) {
    syncChrome();
    const step = STEPS.find((s) => s.id === state.step);
    viewport.classList.toggle('cp-viewport--wide', Boolean(step.wide));
    viewport.innerHTML = step.view();
    window.scrollTo({ top: 0, behavior: 'auto' });
    bindEvents();
    if (!skipAnim) animateStepIn();
  }

  /* ---- Screens ---- */
  function homeView() {
    return `
      <p class="cp-kicker">Step 1 of 5</p>
      <h1 class="cp-title">What size is your home?</h1>
      <p class="cp-sub">Pick the option closest to your home. You can change the rooms next.</p>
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
                  <span class="cp-radio-meta">${b.maxBedrooms ? 'Choose your rooms next' : roomSummary(b.rooms)}</span>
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

  function roomsView() {
    return `
      <p class="cp-kicker">Step 2 of 5</p>
      <h1 class="cp-title">Which rooms should we design?</h1>
      <p class="cp-sub">We have filled in the usual rooms for a <strong>${getBhkLabel()}</strong>. Use − and + to change them.</p>
      <div class="cp-stack">
        ${C.roomDefs
          .map((r) => {
            const min = getRoomMin(r.id);
            const max = getRoomMax(r.id);
            const count = Math.min(max, Math.max(0, state.rooms[r.id] ?? 0));
            return `
              <div class="cp-room-row ${count === 0 ? 'is-zero' : ''} ${count === max ? 'is-at-max' : ''}">
                <div class="cp-room-info">
                  <strong>
                    ${r.label}
                    <span class="cp-cap-tag">Up to ${max}</span>
                  </strong>
                  <span>${r.note}</span>
                </div>
                <div class="cp-counter">
                  <button type="button" data-room="${r.id}" data-delta="-1" aria-label="Remove one ${r.label}" ${count <= min ? 'disabled' : ''}>−</button>
                  <output data-room-out="${r.id}" aria-live="polite">${count}</output>
                  <button type="button" data-room="${r.id}" data-delta="1" aria-label="Add one ${r.label}" ${count >= max ? 'disabled' : ''}>+</button>
                </div>
              </div>`;
          })
          .join('')}
      </div>
      <p class="cp-err" id="cpErr" role="alert"></p>`;
  }

  function packageView() {
    return `
      <p class="cp-kicker">Step 3 of 5</p>
      <h1 class="cp-title">Choose a package</h1>
      <p class="cp-sub">Pick the one that suits your budget. You can change it later.</p>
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

  function wardrobesView() {
    const min = getWardrobeMin();
    const maxBeds = state.rooms.bedroom;
    return `
      <p class="cp-kicker">Step 4 of 5 · Wardrobes 1 of 5</p>
      <h1 class="cp-title">How many wardrobes, and how tall?</h1>
      <p class="cp-sub">The usual choice is one 7 ft wardrobe for each bedroom.</p>

      <div class="cp-room-row is-at-max" style="margin-bottom:1.15rem;">
        <div class="cp-room-info">
          <strong>
            Number of wardrobes
            <span class="cp-cap-tag">Up to ${maxBeds}</span>
          </strong>
          <span>${min ? 'One for each bedroom. At least one is included in this quote.' : "One for each bedroom. Set it to 0 if you don't need any."}</span>
        </div>
        <div class="cp-counter">
          <button type="button" data-wcount="-1" aria-label="Decrease wardrobe count" ${state.wardrobeCount <= min ? 'disabled' : ''}>−</button>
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

  function doorsView() {
    return `
      <p class="cp-kicker">Step 4 of 5 · Wardrobes 2 of 5</p>
      <h1 class="cp-title">Sliding or swing doors?</h1>
      <p class="cp-sub">This applies to all of your wardrobes.</p>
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

  function finishView() {
    return `
      <p class="cp-kicker">Step 4 of 5 · Wardrobes 3 of 5</p>
      <h1 class="cp-title">Choose the outside finish</h1>
      <p class="cp-sub">This is the surface you see on the wardrobe doors.</p>
      <div class="cp-grid-2 cp-grid-2--compact">
        ${C.wardrobeFinishes
          .map((f) => {
            const sel = f.id === state.finishId;
            return `
              <button type="button" class="cp-pick-card ${sel ? 'is-selected' : ''}" data-finish="${f.id}" aria-pressed="${sel}">
                <div class="cp-pick-head">
                  <span class="cp-dot" aria-hidden="true"></span>
                  <span class="cp-pick-title">${f.label}</span>
                  <span class="cp-pick-tier">${f.tier}</span>
                </div>
                <div class="cp-pick-img cp-pick-img--material"><img src="${f.image}" alt="${f.alt}" /></div>
                <div class="cp-pick-body">
                  <p>${f.proTip}</p>
                </div>
              </button>`;
          })
          .join('')}
      </div>
      <fieldset class="cp-chips">
        <legend>${getFinish().looksTitle} <span>(optional)</span></legend>
        ${['', ...getFinish().looks]
          .map(
            (look) => `
            <button type="button" class="cp-chip ${look === state.finishLook ? 'is-selected' : ''}" data-look="${look}" aria-pressed="${look === state.finishLook}">${look || 'Help me decide'}</button>`
          )
          .join('')}
      </fieldset>
      <p class="cp-err" id="cpErr" role="alert"></p>`;
  }

  function boardView() {
    const fin = getFinish();
    const allowed = C.coreMaterials.filter((m) => fin.allowedCores.includes(m.id));
    const credits = C.corePhotoCredits.filter(([label]) => allowed.some((m) => m.label.startsWith(label.split(' ')[0])));
    return `
      <p class="cp-kicker">Step 4 of 5 · Wardrobes 4 of 5</p>
      <h1 class="cp-title">Choose the board inside</h1>
      <p class="cp-sub">This is the material under the finish. It decides how strong and moisture-resistant your wardrobe is. These are the boards that suit your ${fin.label} finish.</p>
      <div class="${allowed.length === 4 ? 'cp-grid-2 cp-grid-2--compact' : 'cp-grid-3 cp-grid-3--compact'}">
        ${allowed
          .map((m) => {
            const sel = m.id === state.coreId;
            return `
              <button type="button" class="cp-pick-card ${sel ? 'is-selected' : ''}" data-core="${m.id}" aria-pressed="${sel}">
                <div class="cp-pick-head">
                  <span class="cp-dot" aria-hidden="true"></span>
                  <span class="cp-pick-title">${m.label}</span>
                  <span class="cp-pick-tier">${m.tier}</span>
                </div>
                <div class="cp-pick-img cp-pick-img--material"><img src="${m.image}" alt="${m.alt}" /></div>
                <div class="cp-pick-body">
                  <p>${m.desc}</p>
                  <p class="cp-pick-meta">${m.proTip}</p>
                </div>
              </button>`;
          })
          .join('')}
      </div>
      <p class="cp-credit">
        Photos show the type of board. The exact sheet depends on the brand.
        Credits: ${credits
          .map(([label, by, url]) => `${label} by <a href="${url}" target="_blank" rel="noopener noreferrer">${by}</a>`)
          .join(', ')}, cropped, from Wikimedia Commons under
        <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>.
      </p>
      <p class="cp-err" id="cpErr" role="alert"></p>`;
  }

  function extrasView() {
    return `
      <p class="cp-kicker">Step 4 of 5 · Wardrobes 5 of 5</p>
      <h1 class="cp-title">Any handles or extras?</h1>
      <p class="cp-sub">This step is optional. These choices are not in the estimate; we price them in your final quote.</p>
      <fieldset class="cp-chips">
        <legend>Handle style</legend>
        ${['', ...C.wardrobeHandles]
          .map(
            (h) => `
            <button type="button" class="cp-chip ${h === state.handle ? 'is-selected' : ''}" data-handle="${h}" aria-pressed="${h === state.handle}">${h || 'Help me decide'}</button>`
          )
          .join('')}
      </fieldset>
      <h2 class="cp-group-title">Accessories <span>(choose any)</span></h2>
      <div class="cp-extras">
        ${C.wardrobeAccessories
          .map((acc) => {
            const sel = state.accessories.includes(acc.id);
            return `
              <button type="button" class="cp-extra ${sel ? 'is-selected' : ''}" data-extra="${acc.id}" aria-pressed="${sel}">
                <span class="cp-tick" aria-hidden="true">${sel ? '✓' : ''}</span>
                <span><strong>${acc.label}</strong><small>${acc.desc}</small></span>
              </button>`;
          })
          .join('')}
      </div>
      <p class="cp-err" id="cpErr" role="alert"></p>`;
  }

  function detailsView() {
    return `
      <p class="cp-kicker">Step 5 of 5</p>
      <h1 class="cp-title">Where can we reach you?</h1>
      <p class="cp-sub">We send these details to our team, then show your estimate on the next screen.</p>
      <form class="cp-form" id="cpLeadForm" novalidate>
        <div class="cp-field">
          <label for="cpName">Your name *</label>
          <input type="text" id="cpName" value="${escapeAttr(state.name)}" placeholder="Your name" required />
        </div>
        <div class="cp-field">
          <label for="cpPhone">Phone or WhatsApp number *</label>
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
          <label for="cpEmail">Email (optional)</label>
          <input type="email" id="cpEmail" value="${escapeAttr(state.email)}" placeholder="name@example.com" />
        </div>
        <label class="cp-checkbox">
          <input type="checkbox" id="cpWaOpt" ${state.whatsappOptIn ? 'checked' : ''} />
          <span>You can contact me on WhatsApp</span>
        </label>
      </form>
      <p class="cp-err" id="cpErr" role="alert"></p>`;
  }

  function estimateView() {
    const rec = state.record;
    return `
      <h1 class="cp-kicker" id="cpResultTitle" tabindex="-1">Your estimate</h1>
      <div class="cp-result-hero">
        <p class="cp-result-kicker">Estimated cost of your ${rec.wardrobeCount > 0 ? 'home and wardrobes' : 'home interiors'}</p>
        <p class="cp-result-range">${rec.estimateRange}</p>
        <p class="cp-result-note">
          For your <strong>${rec.bhkLabel}</strong> in <strong>${rec.city}</strong>
          · <strong>${rec.packageName}</strong> package. We confirm the final price after a site visit.
        </p>
      </div>

      <div class="cp-breakdown">
        <div class="cp-breakdown__row">
          <span>Rooms (Living ${rec.rooms.living}, Bed ${rec.rooms.bedroom}, Bath ${rec.rooms.bathroom}, Dining ${rec.rooms.dining})</span>
          <strong>${formatINR(rec.homeRoomsCost)}</strong>
        </div>
        <div class="cp-breakdown__row">
          <span>Modular kitchen (${rec.rooms.kitchen})</span>
          <strong>${formatINR(rec.kitchenCost)}</strong>
        </div>
        <div class="cp-breakdown__row">
          <span>${wardrobeText(rec)}</span>
          <strong>${formatINR(rec.wardrobeCost)}</strong>
        </div>
        ${rec.specs
          .map(
            ([label, value]) => `
            <div class="cp-breakdown__row cp-breakdown__row--note">
              <span>${label}: ${value}</span>
              <span>${label === rec.looksTitle ? '' : 'Priced in final quote'}</span>
            </div>`
          )
          .join('')}
        <div class="cp-breakdown__row" style="border-bottom-color:var(--navy);">
          <span><strong>Estimated total</strong></span>
          <strong>${rec.estimateRange}</strong>
        </div>
      </div>

      <div class="cp-send">
        <p class="cp-send__title"><span class="cp-send__tick" aria-hidden="true">✓</span> Your details have been sent</p>
        <p>Thank you, ${escapeAttr(rec.name)}. Our team will contact you on <strong>${escapeAttr(rec.phone)}</strong>.</p>
        <p class="cp-send__ref">Your reference: ${rec.quoteId}</p>
        <div class="cp-btn-row">
          <button type="button" class="cp-btn-primary cp-btn-gold" id="cpPdf">Download as PDF</button>
          <a href="${whatsAppLink(buildQuoteText(rec))}" target="_blank" rel="noopener noreferrer" class="cp-btn-outline">Share on WhatsApp</a>
        </div>
        <p class="cp-err" id="cpErr" role="alert"></p>
      </div>

      <div class="cp-result-actions">
        <div class="cp-btn-row">
          <button type="button" class="cp-text-link" id="cpEdit">Change my answers</button>
          <button type="button" class="cp-text-link" id="cpRecalc">Start again</button>
          <a href="index.html" class="cp-text-link">Back to home page</a>
        </div>
      </div>`;
  }

  function bumpOutput(key) {
    const out = qs(`[data-room-out="${key}"]`, viewport);
    if (!out) return;
    out.classList.remove('is-bumped');
    void out.offsetWidth;
    out.classList.add('is-bumped');
  }

  function bindEvents() {
    /* Building Type */
    qsa('[data-bhk]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.bhkId = btn.dataset.bhk;
        const bhk = getBhk();
        state.sizeId = bhk.sizes ? bhk.sizes[0].id : null;
        state.rooms = { ...bhk.rooms };
        state.wardrobeCount = bhk.rooms.bedroom || 0;
        state.direction = 1;
        renderInPlace();
      })
    );
    qsa('[data-size]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.sizeId = btn.dataset.size;
        renderInPlace();
      })
    );

    /* Capped Rooms */
    qsa('[data-room]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        const id = btn.dataset.room;
        const max = getRoomMax(id);
        const cur = state.rooms[id] ?? 0;
        const next = Math.min(max, Math.max(getRoomMin(id), cur + Number(btn.dataset.delta)));
        state.rooms[id] = next;
        if (id === 'bedroom') state.wardrobeCount = next;
        renderInPlace();
        bumpOutput(id);
      })
    );

    /* Package */
    qsa('[data-pkg]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.packageId = btn.dataset.pkg;
        renderInPlace();
      })
    );

    /* Wardrobe Count (<= selected bedrooms) & Height */
    qsa('[data-wcount]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        const maxBeds = Number(state.rooms.bedroom || 0);
        state.wardrobeCount = Math.min(maxBeds, Math.max(getWardrobeMin(), state.wardrobeCount + Number(btn.dataset.wcount)));
        renderInPlace();
        bumpOutput('wcount');
      })
    );
    qsa('[data-height]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.wardrobeHeightId = btn.dataset.height;
        renderInPlace();
      })
    );

    /* Type */
    qsa('[data-wtype]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.wardrobeTypeId = btn.dataset.wtype;
        renderInPlace();
      })
    );

    /* Finish */
    qsa('[data-finish]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        if (state.finishId !== btn.dataset.finish) state.finishLook = '';
        state.finishId = btn.dataset.finish;
        renderInPlace();
      })
    );
    qsa('[data-look]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.finishLook = btn.dataset.look;
        renderInPlace();
      })
    );

    /* Core Material */
    qsa('[data-core]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.coreId = btn.dataset.core;
        renderInPlace();
      })
    );

    /* Optional extras */
    qsa('[data-handle]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.handle = btn.dataset.handle;
        renderInPlace();
      })
    );
    qsa('[data-extra]', viewport).forEach((btn) =>
      btn.addEventListener('click', () => {
        const id = btn.dataset.extra;
        state.accessories = state.accessories.includes(id)
          ? state.accessories.filter((x) => x !== id)
          : [...state.accessories, id];
        renderInPlace();
      })
    );

    /* Estimate screen */
    const on = (id, handler) => {
      const el = qs(id, viewport);
      if (el) el.addEventListener('click', handler);
    };
    on('#cpPdf', downloadPdf);
    on('#cpEdit', () => goTo('home', -1));
    on('#cpRecalc', () => {
      Object.assign(state, { quoteId: null, record: null, finishLook: '', handle: '', accessories: [] });
      goTo('home', -1);
    });
  }

  async function downloadPdf(e) {
    const btn = e.currentTarget;
    const err = qs('#cpErr', viewport);
    btn.disabled = true;
    btn.textContent = 'Preparing…';
    err.textContent = '';
    try {
      await window.AAYREK_PDF.download(state.record, { rooms: roomsText(state.record.rooms), wardrobes: wardrobeText(state.record) });
    } catch {
      err.textContent = 'The PDF could not be created. Please check your connection and try again.';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Download as PDF';
    }
  }

  /* ---- Moving between steps ---- */
  function goTo(id, direction) {
    state.step = id;
    state.direction = direction;
    render();
  }

  function goNext() {
    if (state.sending) return;
    const err = qs('#cpErr', viewport);
    if (state.step === 'rooms' && !Object.values(state.rooms).some((n) => n > 0)) {
      err.textContent = 'Please keep at least one room selected to continue.';
      return;
    }
    if (state.step === 'details') {
      sendAndShowEstimate(err);
      return;
    }
    /* A board that does not suit the chosen finish is replaced with one that does */
    if (state.step === 'finish' && !getFinish().allowedCores.includes(state.coreId)) state.coreId = getFinish().allowedCores[0];
    const steps = activeSteps();
    goTo(steps[steps.findIndex((s) => s.id === state.step) + 1].id, 1);
  }

  function goBack() {
    if (state.sending) return;
    readDetails();
    const steps = activeSteps();
    const index = steps.findIndex((s) => s.id === state.step);
    if (index > 0) goTo(steps[index - 1].id, -1);
  }

  /* Keep what was typed on the details screen, also when going back */
  function readDetails() {
    if (state.step !== 'details') return;
    state.name = qs('#cpName').value.trim();
    state.phone = qs('#cpPhone').value.trim();
    state.city = qs('#cpCity').value;
    state.email = qs('#cpEmail').value.trim();
    state.whatsappOptIn = qs('#cpWaOpt').checked;
  }

  /* The estimate is shown only after the backend confirms that the lead is saved */
  async function sendAndShowEstimate(err) {
    readDetails();
    const fail = (message, field) => {
      err.textContent = message;
      qs(field, viewport).focus();
    };
    const digits = state.phone.replace(/\D/g, '').length;
    if (!state.name) return fail('Please enter your name.', '#cpName');
    if (digits < 10 || digits > 15) return fail('Please enter a valid phone or WhatsApp number.', '#cpPhone');
    if (state.email && !qs('#cpEmail').checkValidity()) return fail('Please check your email address.', '#cpEmail');

    const record = buildRecord();
    err.textContent = '';
    state.sending = true;
    syncSendButton();
    let saved = true;
    try {
      await LEADS.send(record);
    } catch {
      saved = false;
    }
    state.sending = false;

    if (saved) {
      state.record = record;
      goTo('estimate', 1);
      qs('#cpResultTitle').focus({ preventScroll: true });
      return;
    }
    syncSendButton();
    nextBtn.textContent = 'Try again';
    const text = `Hello AAYREK Interiors, I would like an estimate.\n\n${buildAnswersText(record)}`;
    err.innerHTML = `Your details were not sent. Please check your connection and try again, or <a href="${whatsAppLink(text)}" target="_blank" rel="noopener noreferrer">send them on WhatsApp</a>.`;
  }

  backBtn.addEventListener('click', goBack);
  nextBtn.addEventListener('click', goNext);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !['BUTTON', 'A'].includes(e.target.tagName) && state.step !== 'estimate') {
      e.preventDefault();
      goNext();
    }
  });

  render();
})();
