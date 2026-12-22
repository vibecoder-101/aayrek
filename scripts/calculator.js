/* ==========================================================================
   AAYREK INTERIORS — Livspace-Inspired Quote & Wardrobe Calculator Engine
   + Owner Lead Vault (localStorage persistence + CSV Export + WhatsApp Brief)
   ========================================================================== */
(function () {
  'use strict';

  const D = window.AAYREK_DATA;
  if (!D || !D.calculator) return;

  const C = D.calculator;
  const STORAGE_KEY = 'aayrek_saved_quotes_v1';
  const qs = (s, ctx = document) => ctx.querySelector(s);
  const qsa = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  const modal = qs('#quoteModal');
  const bodyEl = qs('#qmBody');
  const backBtn = qs('#qmBack');
  const nextBtn = qs('#qmNext');
  const closeBtn = qs('#qmClose');
  const footerBar = qs('#qmFooter');
  const phases = qsa('.qm-phase');

  /* Calculator State (steps 1..9 where 9 = final saved estimate breakdown) */
  const state = {
    step: 1,
    bhkId: '2bhk',
    sizeId: 'small',
    rooms: { living: 1, kitchen: 1, bedroom: 2, bathroom: 2, dining: 1 },
    wardrobeCount: 2,
    wardrobeHeightId: '7ft',
    wardrobeTypeId: 'sliding',
    finishId: 'laminate',
    coreId: 'hdf',
    packageId: 'signature',
    name: '',
    email: '',
    phone: '',
    whatsappOptIn: true,
    city: 'Hyderabad',
    lastSaved: null,
  };

  function getBhk() {
    return C.bhkTypes.find((b) => b.id === state.bhkId) || C.bhkTypes[1];
  }

  function getFinish() {
    return C.wardrobeFinishes.find((f) => f.id === state.finishId) || C.wardrobeFinishes[0];
  }

  function getCore() {
    return C.coreMaterials.find((m) => m.id === state.coreId) || C.coreMaterials[1];
  }

  function getPackage() {
    return D.packages.find((p) => p.id === state.packageId) || D.packages[1];
  }

  function getWardrobeType() {
    return C.wardrobeTypes.find((w) => w.id === state.wardrobeTypeId) || C.wardrobeTypes[0];
  }

  function getWardrobeHeight() {
    return C.wardrobeHeights.find((h) => h.id === state.wardrobeHeightId) || C.wardrobeHeights[2];
  }

  function formatINR(amount) {
    if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} L`;
    }
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }

  /* Transparent, Realistic Pricing Formula (Hyderabad / Machilipatnam) */
  function computeEstimate() {
    const bhk = getBhk();
    const pkg = getPackage();
    const cityMul = C.cityMultiplier[state.city] || 1.0;

    // 1. Rooms & Base Interiors (adjusted by BHK size)
    let sizeSqft = bhk.defaultSqft;
    if (bhk.sizes && state.sizeId) {
      const sz = bhk.sizes.find((s) => s.id === state.sizeId);
      if (sz) sizeSqft = sz.sqft;
    }
    const sizeFactor = sizeSqft / bhk.defaultSqft;

    const pkgRoomFactor = pkg.id === 'essential' ? 0.85 : pkg.id === 'signature' ? 1.18 : 1.68;

    let kitchenCost = 0;
    let homeRoomsCost = 0;

    C.roomDefs.forEach((r) => {
      const count = state.rooms[r.id] || 0;
      const line = count * r.baseRate * pkgRoomFactor * sizeFactor;
      if (r.id === 'kitchen') kitchenCost += line;
      else homeRoomsCost += line;
    });

    // 2. Modular Wardrobes Line Item
    let wardrobeCost = 0;
    if (state.wardrobeCount > 0) {
      const h = getWardrobeHeight();
      const wt = getWardrobeType();
      const f = getFinish();
      const core = getCore();
      wardrobeCost =
        state.wardrobeCount * h.widthSqft * f.ratePerSqft * wt.multiplier * core.multiplier;
    }

    const subtotal = (homeRoomsCost + kitchenCost + wardrobeCost) * cityMul;
    const low = Math.round((subtotal * 0.92) / 5000) * 5000;
    const high = Math.round((subtotal * 1.1) / 5000) * 5000;

    return {
      homeRoomsCost: Math.round(homeRoomsCost * cityMul),
      kitchenCost: Math.round(kitchenCost * cityMul),
      wardrobeCost: Math.round(wardrobeCost * cityMul),
      subtotal: Math.round(subtotal),
      low,
      high,
      sizeSqft,
      rangeLabel: `${formatINR(low)} – ${formatINR(high)}`,
    };
  }

  /* Map 8 detailed steps into 6 clean top stepper phases */
  function syncStepper() {
    let activePhase = 0; // 0: BHK, 1: Rooms, 2: Wardrobe, 3: Finish & Core, 4: Package, 5: Estimate
    if (state.step === 1) activePhase = 0;
    else if (state.step === 2) activePhase = 1;
    else if (state.step === 3 || state.step === 4) activePhase = 2;
    else if (state.step === 5 || state.step === 6) activePhase = 3;
    else if (state.step === 7) activePhase = 4;
    else activePhase = 5;

    phases.forEach((p, idx) => {
      p.classList.toggle('is-done', idx < activePhase);
      p.classList.toggle('is-active', idx === activePhase);
    });

    if (footerBar) {
      footerBar.style.display = state.step === 9 ? 'none' : 'flex';
    }
    if (backBtn) backBtn.style.visibility = state.step === 1 ? 'hidden' : 'visible';
    if (nextBtn) {
      nextBtn.textContent = state.step === 8 ? 'Get My Estimate →' : 'Next →';
    }
  }

  function renderStep() {
    syncStepper();
    let html = '';

    /* Step 1: BHK Type */
    if (state.step === 1) {
      html = `
        <div class="qm-container">
          <h2 class="qm-title">Select your BHK type</h2>
          <p class="qm-sub">Choose your home configuration to pre-fill rooms and wardrobe counts automatically.</p>
          <div class="qm-stack">
            ${C.bhkTypes
              .map((b) => {
                const selected = b.id === state.bhkId;
                return `
                  <div class="qm-option-card ${selected ? 'is-selected' : ''}">
                    <button type="button" class="qm-radio-row" data-bhk="${b.id}" aria-pressed="${selected}">
                      <span class="qm-radio-left">
                        <span class="qm-dot" aria-hidden="true"></span>
                        <span class="qm-radio-label">${b.label}</span>
                      </span>
                      <span class="mono mono--muted">~${b.defaultSqft} sq ft</span>
                    </button>
                    ${
                      selected && b.sizes
                        ? `
                          <div class="qm-sub-options">
                            ${b.sizes
                              .map(
                                (sz) => `
                                <button
                                  type="button"
                                  class="qm-sub-btn ${state.sizeId === sz.id ? 'is-selected' : ''}"
                                  data-size="${sz.id}"
                                  aria-pressed="${state.sizeId === sz.id}"
                                >
                                  <span>
                                    <strong>${sz.label}</strong>
                                    <small>${sz.sub}</small>
                                  </span>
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
          <p class="qm-err" id="qmErr" role="alert"></p>
        </div>`;
    }

    /* Step 2: Rooms to Design */
    else if (state.step === 2) {
      html = `
        <div class="qm-container">
          <h2 class="qm-title">Select the rooms you’d like us to design</h2>
          <p class="qm-sub">Pre-filled for your ${getBhk().label}. Adjust any room count below.</p>
          <div class="qm-stack">
            ${C.roomDefs
              .map((r) => {
                const count = state.rooms[r.id] || 0;
                return `
                  <div class="qm-stepper-row">
                    <div class="qm-room-info">
                      <strong>${r.label}</strong>
                      <span>${r.note}</span>
                    </div>
                    <div class="qm-counter">
                      <button type="button" data-room="${r.id}" data-delta="-1" aria-label="Decrease ${r.label}" ${count <= 0 ? 'disabled' : ''}>−</button>
                      <output aria-live="polite">${count}</output>
                      <button type="button" data-room="${r.id}" data-delta="1" aria-label="Increase ${r.label}" ${count >= 8 ? 'disabled' : ''}>+</button>
                    </div>
                  </div>`;
              })
              .join('')}
          </div>
          <p class="qm-err" id="qmErr" role="alert"></p>
        </div>`;
    }

    /* Step 3: Wardrobe Height & Count */
    else if (state.step === 3) {
      html = `
        <div class="qm-container">
          <h2 class="qm-title">What is the height of your wardrobe?</h2>
          <p class="qm-sub">Because a ${getBhk().label} typically includes modular wardrobes, we capture exact size details here.</p>
          <div class="qm-notice">Standard 7 ft size has been set for your convenience</div>

          <div class="qm-stepper-row" style="margin-bottom:1.25rem;border-color:var(--navy);">
            <div class="qm-room-info">
              <strong>Number of Wardrobes</strong>
              <span>Synced with your ${state.rooms.bedroom || 0} bedroom(s). Set to 0 to skip wardrobe estimate.</span>
            </div>
            <div class="qm-counter">
              <button type="button" data-wardrobe-count="-1" aria-label="Decrease wardrobe count" ${state.wardrobeCount <= 0 ? 'disabled' : ''}>−</button>
              <output aria-live="polite">${state.wardrobeCount}</output>
              <button type="button" data-wardrobe-count="1" aria-label="Increase wardrobe count" ${state.wardrobeCount >= 8 ? 'disabled' : ''}>+</button>
            </div>
          </div>

          <div class="qm-stack" style="${state.wardrobeCount === 0 ? 'opacity:0.45;pointer-events:none;' : ''}">
            ${C.wardrobeHeights
              .map((h) => {
                const selected = h.id === state.wardrobeHeightId;
                return `
                  <div class="qm-option-card ${selected ? 'is-selected' : ''}">
                    <button type="button" class="qm-radio-row" data-height="${h.id}" aria-pressed="${selected}">
                      <span class="qm-radio-left">
                        <span class="qm-dot" aria-hidden="true"></span>
                        <span class="qm-radio-label">${h.label}</span>
                      </span>
                      <span class="mono mono--muted">${h.note}${h.standard ? ' · Standard' : ''}</span>
                    </button>
                  </div>`;
              })
              .join('')}
          </div>
          <p class="qm-err" id="qmErr" role="alert"></p>
        </div>`;
    }

    /* Step 4: Wardrobe Type (Sliding vs Swing) */
    else if (state.step === 4) {
      html = `
        <div class="qm-container qm-container--wide">
          <h2 class="qm-title">Select the type of wardrobe</h2>
          <p class="qm-sub">Applying across ${state.wardrobeCount} wardrobe(s) · ${getWardrobeHeight().label} height.</p>
          <div class="qm-cards-2">
            ${C.wardrobeTypes
              .map((wt) => {
                const selected = wt.id === state.wardrobeTypeId;
                return `
                  <button type="button" class="qm-pick-card ${selected ? 'is-selected' : ''}" data-wtype="${wt.id}" aria-pressed="${selected}">
                    <div class="qm-pick-card__head">
                      <span class="qm-dot" aria-hidden="true"></span>
                      <span class="qm-pick-card__title">${wt.label}</span>
                    </div>
                    <div class="qm-pick-card__img">
                      <img src="${wt.image}" alt="${wt.alt}" />
                    </div>
                    <div class="qm-pick-card__body">
                      <p>${wt.desc}</p>
                      <p class="mono mono--muted" style="margin-top:0.25rem;">${wt.tip}</p>
                    </div>
                  </button>`;
              })
              .join('')}
          </div>
          <p class="qm-err" id="qmErr" role="alert"></p>
        </div>`;
    }

    /* Step 5: Preferred Finish */
    else if (state.step === 5) {
      html = `
        <div class="qm-container qm-container--wide">
          <h2 class="qm-title">Select your preferred finish</h2>
          <p class="qm-sub">Choose how your wardrobe and modular shutters should look and wear.</p>
          <div class="qm-cards-3">
            ${C.wardrobeFinishes
              .map((f) => {
                const selected = f.id === state.finishId;
                return `
                  <button type="button" class="qm-pick-card ${selected ? 'is-selected' : ''}" data-finish="${f.id}" aria-pressed="${selected}">
                    <div class="qm-pick-card__head">
                      <span class="qm-dot" aria-hidden="true"></span>
                      <span class="qm-pick-card__title" style="font-size:1.25rem;">${f.label}</span>
                    </div>
                    <div class="qm-pick-card__img">
                      <img src="${f.image}" alt="${f.label}" />
                    </div>
                    <div class="qm-pick-card__body">
                      <div class="qm-pick-meta"><span>Price Tier</span><span>${f.tier}</span></div>
                      <p>${f.proTip}</p>
                    </div>
                  </button>`;
              })
              .join('')}
          </div>
          <p class="qm-err" id="qmErr" role="alert"></p>
        </div>`;
    }

    /* Step 6: Core Material (Filtered cleanly by selected Finish!) */
    else if (state.step === 6) {
      const fin = getFinish();
      const allowed = C.coreMaterials.filter((m) => fin.allowedCores.includes(m.id));
      if (!fin.allowedCores.includes(state.coreId)) {
        state.coreId = allowed[0].id;
      }

      html = `
        <div class="qm-container qm-container--wide">
          <h2 class="qm-title">Select your preferred core material</h2>
          <div class="qm-notice">Core options shown are matched for ${fin.label}</div>
          <div class="${allowed.length === 2 ? 'qm-cards-2' : 'qm-cards-3'}">
            ${allowed
              .map((m) => {
                const selected = m.id === state.coreId;
                return `
                  <button type="button" class="qm-pick-card ${selected ? 'is-selected' : ''}" data-core="${m.id}" aria-pressed="${selected}">
                    <div class="qm-pick-card__head">
                      <span class="qm-dot" aria-hidden="true"></span>
                      <span class="qm-pick-card__title" style="font-size:1.3rem;">${m.label}</span>
                    </div>
                    <div class="qm-pick-card__img">
                      <img src="${m.image}" alt="${m.label}" />
                    </div>
                    <div class="qm-pick-card__body">
                      <p>${m.desc}</p>
                      <div class="qm-pick-meta"><span>Price Tier</span><span>${m.tier}</span></div>
                      <p class="mono mono--muted">${m.proTip}</p>
                    </div>
                  </button>`;
              })
              .join('')}
          </div>
          <p class="qm-err" id="qmErr" role="alert"></p>
        </div>`;
    }

    /* Step 7: Pick Package */
    else if (state.step === 7) {
      html = `
        <div class="qm-container qm-container--wide">
          <h2 class="qm-title">Pick your package</h2>
          <p class="qm-sub">Compare our three transparent finish and specification levels.</p>
          <div class="qm-cards-3">
            ${D.packages
              .map((pkg) => {
                const selected = pkg.id === state.packageId;
                return `
                  <button type="button" class="qm-pick-card ${selected ? 'is-selected' : ''}" data-pkg="${pkg.id}" aria-pressed="${selected}">
                    <div class="qm-pick-card__head">
                      <span class="qm-dot" aria-hidden="true"></span>
                      <span class="qm-pick-card__title">${pkg.name} <span class="mono mono--muted" style="font-size:0.78rem;">(${pkg.priceMark})</span></span>
                    </div>
                    <div class="qm-pick-card__img">
                      <img src="${pkg.image}" alt="${pkg.alt}" />
                    </div>
                    <div class="qm-pick-card__body">
                      <p>${pkg.subtitle}</p>
                      <ul class="qm-check-list">
                        ${pkg.highlights.slice(0, 3).map((h) => `<li>${h}</li>`).join('')}
                      </ul>
                      <p class="mono mono--muted" style="margin-top:0.4rem;">${pkg.warranty}</p>
                    </div>
                  </button>`;
              })
              .join('')}
          </div>
          <p class="qm-err" id="qmErr" role="alert"></p>
        </div>`;
    }

    /* Step 8: Lead Capture (Owner receives complete configuration) */
    else if (state.step === 8) {
      html = `
        <div class="qm-container">
          <h2 class="qm-title">Your estimate is almost ready</h2>
          <p class="qm-sub">Enter your details to view your instant breakdown and save this brief for our design team.</p>
          <form class="qm-form-grid" id="qmLeadForm" novalidate>
            <div class="qm-field">
              <label for="qmName">Full Name *</label>
              <input type="text" id="qmName" value="${escapeAttr(state.name)}" placeholder="Your name" required />
            </div>
            <div class="qm-field">
              <label for="qmEmail">Email ID (Optional)</label>
              <input type="email" id="qmEmail" value="${escapeAttr(state.email)}" placeholder="name@example.com" />
            </div>
            <div class="qm-field">
              <label for="qmPhone">Phone / WhatsApp Number (+91) *</label>
              <input type="tel" id="qmPhone" value="${escapeAttr(state.phone)}" placeholder="+91 98XXX XXXXX" required />
            </div>
            <label class="qm-checkbox">
              <input type="checkbox" id="qmWaOpt" ${state.whatsappOptIn ? 'checked' : ''} />
              <span>Send me estimate updates &amp; site visit slots on WhatsApp</span>
            </label>
            <div class="qm-field">
              <label for="qmCity">Select City *</label>
              <select id="qmCity">
                ${D.brand.cities
                  .map((city) => `<option value="${city}" ${state.city === city ? 'selected' : ''}>${city}</option>`)
                  .join('')}
              </select>
            </div>
            <p style="font-size:0.74rem;color:var(--ink-meta);line-height:1.55;">
              Your selection (${getBhk().label}, ${state.wardrobeCount} wardrobe(s), ${getPackage().name})
              will be saved locally and prepared for direct handoff to AAYREK Interiors.
            </p>
          </form>
          <p class="qm-err" id="qmErr" role="alert"></p>
        </div>`;
    }

    /* Step 9: Instant Estimate Result + Saved Confirmation */
    else if (state.step === 9 && state.lastSaved) {
      const rec = state.lastSaved;
      const waMsg = buildWhatsAppBrief(rec);
      const mailHref = `mailto:${D.brand.email}?subject=${encodeURIComponent(`AAYREK Quote Brief ${rec.quoteId} — ${rec.name} (${rec.city})`)}&body=${encodeURIComponent(waMsg)}`;

      html = `
        <div class="qm-container">
          <div class="qm-result-hero">
            <p class="mono mono--gold">Estimate Saved · Ref ${rec.quoteId}</p>
            <p class="qm-result-range">${rec.estimateRange}</p>
            <p style="font-size:0.86rem;color:var(--ivory-body);max-width:54ch;margin-inline:auto;">
              Indicative turnkey range for your <strong>${rec.bhkLabel}</strong> in <strong>${rec.city}</strong>
              under the <strong>${rec.packageName}</strong> package. Final line-item BOQ is confirmed after your complimentary home visit.
            </p>
          </div>

          <div class="qm-breakdown">
            <div class="qm-breakdown__row">
              <span>Home Rooms (Living, Bedrooms, Dining, Bath)</span>
              <strong>${formatINR(rec.homeRoomsCost)}</strong>
            </div>
            <div class="qm-breakdown__row">
              <span>Modular Kitchen (${rec.rooms.kitchen || 0} unit)</span>
              <strong>${formatINR(rec.kitchenCost)}</strong>
            </div>
            <div class="qm-breakdown__row">
              <span>Wardrobes (${rec.wardrobeCount} × ${rec.wardrobeHeight} · ${rec.wardrobeType} · ${rec.finishLabel} · ${rec.coreLabel})</span>
              <strong>${formatINR(rec.wardrobeCost)}</strong>
            </div>
            <div class="qm-breakdown__row" style="border-bottom-color:var(--navy);">
              <span><strong>Indicative Total Range</strong></span>
              <strong>${rec.estimateRange}</strong>
            </div>
          </div>

          <div class="qm-result-actions">
            <a
              href="https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(waMsg)}"
              target="_blank"
              rel="noopener noreferrer"
              class="action-flat"
              style="background:var(--navy);color:var(--ivory);"
            >Send Full Quote on WhatsApp →</a>
            <button type="button" class="action-flat" id="qmDownloadBtn">Download Summary (.txt)</button>
            <a href="${mailHref}" class="action-outline" style="color:var(--navy);border-color:var(--rule-strong);">Email Brief</a>
            <button type="button" class="text-action" style="color:var(--navy);margin-inline:0.5rem;" id="qmRestartBtn">Recalculate</button>
          </div>
        </div>`;
    }

    bodyEl.innerHTML = html;
    bodyEl.scrollTop = 0;
    bindStepEvents();
  }

  function escapeAttr(str) {
    return String(str || '').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  function bindStepEvents() {
    /* Step 1 */
    qsa('[data-bhk]', bodyEl).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.bhkId = btn.dataset.bhk;
        const bhk = getBhk();
        state.sizeId = bhk.sizes ? bhk.sizes[0].id : null;
        state.rooms = { ...bhk.rooms };
        state.wardrobeCount = bhk.rooms.bedroom || 1;
        renderStep();
      })
    );
    qsa('[data-size]', bodyEl).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.sizeId = btn.dataset.size;
        renderStep();
      })
    );

    /* Step 2 */
    qsa('[data-room]', bodyEl).forEach((btn) =>
      btn.addEventListener('click', () => {
        const id = btn.dataset.room;
        const next = Math.max(0, Math.min(8, (state.rooms[id] || 0) + Number(btn.dataset.delta)));
        state.rooms[id] = next;
        if (id === 'bedroom') {
          state.wardrobeCount = next;
        }
        renderStep();
      })
    );

    /* Step 3 */
    qsa('[data-wardrobe-count]', bodyEl).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.wardrobeCount = Math.max(0, Math.min(8, state.wardrobeCount + Number(btn.dataset.wardrobeCount)));
        renderStep();
      })
    );
    qsa('[data-height]', bodyEl).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.wardrobeHeightId = btn.dataset.height;
        renderStep();
      })
    );

    /* Step 4 */
    qsa('[data-wtype]', bodyEl).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.wardrobeTypeId = btn.dataset.wtype;
        renderStep();
      })
    );

    /* Step 5 */
    qsa('[data-finish]', bodyEl).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.finishId = btn.dataset.finish;
        renderStep();
      })
    );

    /* Step 6 */
    qsa('[data-core]', bodyEl).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.coreId = btn.dataset.core;
        renderStep();
      })
    );

    /* Step 7 */
    qsa('[data-pkg]', bodyEl).forEach((btn) =>
      btn.addEventListener('click', () => {
        state.packageId = btn.dataset.pkg;
        renderStep();
      })
    );

    /* Step 9 Result Actions */
    const dlBtn = qs('#qmDownloadBtn', bodyEl);
    if (dlBtn && state.lastSaved) {
      dlBtn.addEventListener('click', () => {
        const blob = new Blob([buildWhatsAppBrief(state.lastSaved)], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${state.lastSaved.quoteId}-AAYREK-Estimate.txt`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }
    const restartBtn = qs('#qmRestartBtn', bodyEl);
    if (restartBtn) {
      restartBtn.addEventListener('click', () => {
        state.step = 1;
        renderStep();
      });
    }
  }

  function buildWhatsAppBrief(rec) {
    return [
      `AAYREK Interiors — Instant Quote Brief`,
      `Ref: ${rec.quoteId} | ${rec.createdAtLabel}`,
      `--------------------------------`,
      `Client: ${rec.name}`,
      `Phone: ${rec.phone}`,
      rec.email ? `Email: ${rec.email}` : '',
      `City: ${rec.city}`,
      `WhatsApp Updates: ${rec.whatsappOptIn ? 'Yes' : 'No'}`,
      `--------------------------------`,
      `Home Type: ${rec.bhkLabel} (~${rec.sizeSqft} sq ft)`,
      `Rooms: Living ${rec.rooms.living}, Kitchen ${rec.rooms.kitchen}, Bedroom ${rec.rooms.bedroom}, Bath ${rec.rooms.bathroom}, Dining ${rec.rooms.dining}`,
      `Wardrobes: ${rec.wardrobeCount} unit(s)`,
      rec.wardrobeCount > 0
        ? `Wardrobe Specs: ${rec.wardrobeHeight} · ${rec.wardrobeType} · ${rec.finishLabel} · Core: ${rec.coreLabel}`
        : `Wardrobe Specs: Skipped`,
      `Selected Package: ${rec.packageName} (${rec.packagePriceMark})`,
      `--------------------------------`,
      `Indicative Range: ${rec.estimateRange}`,
      `(Home Rooms: ${formatINR(rec.homeRoomsCost)} | Kitchen: ${formatINR(rec.kitchenCost)} | Wardrobes: ${formatINR(rec.wardrobeCost)})`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  function loadQuotes() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function saveQuoteRecord(rec) {
    const list = loadQuotes();
    list.unshift(rec);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* ignore quota errors */
    }
    updateVaultCount();
  }

  function updateVaultCount() {
    const el = qs('#vaultCount');
    if (el) el.textContent = String(loadQuotes().length);
  }

  function goNext() {
    const err = qs('#qmErr', bodyEl);
    if (state.step === 2) {
      const total = Object.values(state.rooms).reduce((a, b) => a + b, 0);
      if (total === 0) {
        if (err) err.textContent = 'Select at least one room to continue.';
        return;
      }
    }
    if (state.step === 3 && state.wardrobeCount === 0) {
      // Clean skip over wardrobe type/finish/core straight to package
      state.step = 7;
      renderStep();
      return;
    }
    if (state.step === 8) {
      state.name = (qs('#qmName')?.value || '').trim();
      state.email = (qs('#qmEmail')?.value || '').trim();
      state.phone = (qs('#qmPhone')?.value || '').trim();
      state.whatsappOptIn = Boolean(qs('#qmWaOpt')?.checked);
      state.city = qs('#qmCity')?.value || 'Hyderabad';

      if (!state.name) {
        if (err) err.textContent = 'Please enter your name.';
        return;
      }
      if (state.phone.replace(/\D/g, '').length < 8) {
        if (err) err.textContent = 'Please enter a valid phone or WhatsApp number.';
        return;
      }

      const est = computeEstimate();
      const now = new Date();
      const quoteId = `AAY-${now.getFullYear()}-${String(1000 + (Date.now() % 9000))}`;
      const bhk = getBhk();
      const szObj = bhk.sizes ? bhk.sizes.find((s) => s.id === state.sizeId) : null;
      const pkg = getPackage();

      const record = {
        quoteId,
        createdAt: now.toISOString(),
        createdAtLabel: now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
        name: state.name,
        email: state.email,
        phone: state.phone,
        whatsappOptIn: state.whatsappOptIn,
        city: state.city,
        bhkLabel: szObj ? `${bhk.label} (${szObj.label})` : bhk.label,
        sizeSqft: est.sizeSqft,
        rooms: { ...state.rooms },
        wardrobeCount: state.wardrobeCount,
        wardrobeHeight: getWardrobeHeight().label,
        wardrobeType: getWardrobeType().label,
        finishLabel: getFinish().label,
        coreLabel: getCore().label,
        packageName: pkg.name,
        packagePriceMark: pkg.priceMark,
        homeRoomsCost: est.homeRoomsCost,
        kitchenCost: est.kitchenCost,
        wardrobeCost: est.wardrobeCost,
        estimateRange: est.rangeLabel,
      };
      state.lastSaved = record;
      saveQuoteRecord(record);
      state.step = 9;
      renderStep();
      return;
    }

    if (state.step < 9) {
      state.step += 1;
      renderStep();
    }
  }

  function goBack() {
    if (state.step === 7 && state.wardrobeCount === 0) {
      state.step = 3;
    } else if (state.step > 1) {
      state.step -= 1;
    }
    renderStep();
  }

  /* Open / Close Calculator */
  function openCalculator(presetPackageId) {
    if (presetPackageId && D.packages.some((p) => p.id === presetPackageId)) {
      state.packageId = presetPackageId;
    }
    if (state.step === 9) state.step = 1;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.pause();
    renderStep();
    if (closeBtn) closeBtn.focus();
  }

  function closeCalculator() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.resume();
  }

  if (nextBtn) nextBtn.addEventListener('click', goNext);
  if (backBtn) backBtn.addEventListener('click', goBack);
  if (closeBtn) closeBtn.addEventListener('click', closeCalculator);

  /* Global triggers: [data-open-quote] anywhere in DOM */
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-open-quote]');
    if (trigger) {
      e.preventDefault();
      // Close mobile sheet if open
      const mobileSheet = qs('#mobileSheet');
      if (mobileSheet && mobileSheet.classList.contains('is-open')) {
        mobileSheet.classList.remove('is-open');
        const menuBtn = qs('#menuBtn');
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
      }
      openCalculator(trigger.dataset.presetPkg || null);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modal.classList.contains('is-open')) closeCalculator();
      if (vaultModal && vaultModal.classList.contains('is-open')) closeVault();
    }
  });

  /* ------------------------------------------------------------------------
     Owner Saved Quotes Vault (view + export CSV + clear)
     ------------------------------------------------------------------------ */
  const vaultModal = qs('#vaultModal');
  const vaultBody = qs('#vaultBody');
  const vaultScrim = qs('#vaultScrim');
  const vaultClose = qs('#vaultClose');
  const vaultOpen = qs('#openVaultBtn');
  const vaultCsv = qs('#vaultExportCsv');
  const vaultClear = qs('#vaultClearAll');

  function renderVault() {
    const list = loadQuotes();
    if (!vaultBody) return;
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
            <span class="mono mono--muted">${rec.quoteId}</span>
          </div>
          <p class="mono mono--muted">${rec.createdAtLabel} · ${rec.phone}${rec.email ? ` · ${rec.email}` : ''}</p>
          <p>${rec.bhkLabel} · ${rec.packageName} (${rec.estimateRange})</p>
          <p style="color:var(--ink-meta);font-size:0.8rem;">
            Wardrobes: ${rec.wardrobeCount} ${rec.wardrobeCount > 0 ? `(${rec.wardrobeHeight}, ${rec.wardrobeType}, ${rec.finishLabel}, ${rec.coreLabel})` : '(None)'}
          </p>
        </div>`
      )
      .join('');
  }

  function openVault() {
    renderVault();
    vaultModal.classList.add('is-open');
    vaultModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.pause();
  }

  function closeVault() {
    vaultModal.classList.remove('is-open');
    vaultModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    if (window.AAYREK_MOTION) window.AAYREK_MOTION.resume();
  }

  if (vaultOpen) vaultOpen.addEventListener('click', openVault);
  if (vaultClose) vaultClose.addEventListener('click', closeVault);
  if (vaultScrim) vaultScrim.addEventListener('click', closeVault);
  if (vaultCsv) {
    vaultCsv.addEventListener('click', () => {
      const list = loadQuotes();
      if (!list.length) return;
      const headers = ['QuoteID', 'Timestamp', 'Name', 'Phone', 'Email', 'City', 'BHK', 'Package', 'Wardrobes', 'Height', 'Type', 'Finish', 'Core', 'EstimateRange'];
      const rows = list.map((r) =>
        [r.quoteId, r.createdAtLabel, r.name, r.phone, r.email, r.city, r.bhkLabel, r.packageName, r.wardrobeCount, r.wardrobeHeight, r.wardrobeType, r.finishLabel, r.coreLabel, r.estimateRange]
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

  updateVaultCount();
  window.AAYREK_CALC = { open: openCalculator, close: closeCalculator, loadQuotes };
})();
