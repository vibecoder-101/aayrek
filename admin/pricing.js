/* ==========================================================================
   AAYREK INTERIORS — Admin Pricing Management Studio
   Powers both /admin -> Pricing tab and standalone /admin/pricing.html
   ========================================================================== */
(function () {
  'use strict';

  const formatINR = (num) => {
    const n = Number(num || 0);
    if (n >= 10000000) return `₹${(n / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
    if (n >= 100000) return `₹${(n / 100000).toFixed(2).replace(/\.00$/, '')} L`;
    return `₹${Math.round(n).toLocaleString('en-IN')}`;
  };

  const pctBadge = (factor) => {
    const diff = Math.round((Number(factor || 1) - 1) * 100);
    if (diff === 0) return 'Base (0%)';
    return diff > 0 ? `+${diff}%` : `${diff}%`;
  };

  const esc = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const clone = (v) => JSON.parse(JSON.stringify(v));

  const LABELS = {
    packages: { aadi: 'AADI', aarav: 'AARAV', anant: 'ANANT' },
    layouts: { l: 'L-shaped (Sides A, B)', straight: 'Straight (Side A)', u: 'U-shaped (Sides A, B, C)', parallel: 'Parallel (Sides A, B)' },
    hardware: {
      tandem: 'Tandem drawers',
      'spice-rack': 'Spice rack',
      'wicker-basket': 'Wicker basket',
      'bottle-shutter': 'Bottle shutter',
    },
    finishes: {
      laminate: 'Laminate',
      acrylic: 'Acrylic',
      veneer: 'Veneer',
      paint: 'PU / Duco paint',
    },
    doors: { sliding: 'Sliding doors', swing: 'Swing (hinged) doors' },
    boards: {
      mdf: 'MDF',
      mr: 'MR plywood',
      hdhmr: 'HDHMR',
      bwr: 'BWR plywood',
      bwp: 'BWP marine plywood',
    },
    heights: { '4ft': '4 ft height', '6ft': '6 ft height', '7ft': '7 ft height (standard)', '9ft': '9 ft height (with loft)' },
    widths: { '4ft': '4 ft width', '6ft': '6 ft width (standard)', '8ft': '8 ft width', '10ft': '10 ft width' },
    ceilings: {
      plain: 'Plain gypsum',
      cove: 'Cove lighting',
      tray: 'Layered (tray)',
      profile: 'Profile lights',
      wood: 'Wood finish',
    },
    cities: ['Hyderabad', 'Machilipatnam', 'Vijayawada', 'Guntur', 'Other'],
  };

  function setPath(obj, path, value) {
    const keys = path.split('.');
    let cur = obj;
    for (let i = 0; i < keys.length - 1; i += 1) {
      cur = cur[keys[i]];
    }
    cur[keys[keys.length - 1]] = value;
  }

  function getPath(obj, path) {
    return path.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
  }

  function computePreview(p, pkgId, city) {
    const kBase = 14 * Number(p.kitchen.ratePerFt || 0) * Number(p.kitchen.packageFactors[pkgId] || 1);
    const wBase =
      2 *
      Number(p.wardrobe.heightSqft['7ft'] || 44) *
      (Number(p.wardrobe.widthFt['6ft'] || 6) / 6) *
      Number(p.wardrobe.finishRates[pkgId === 'anant' ? 'veneer' : 'laminate'] || 1450) *
      Number(p.wardrobe.doorMultipliers.sliding || 1) *
      Number(p.wardrobe.boardMultipliers[pkgId === 'aadi' ? 'bwr' : 'hdhmr'] || 1);
    const cBase = 500 * Number(p.ceiling.designRates[pkgId === 'aadi' ? 'plain' : pkgId === 'anant' ? 'tray' : 'cove'] || 185);

    const cityMul = Number(p.totals.cityMultipliers[city] || 1);
    const discountMul = 1 - Number(p.totals.discountPct || 0) / 100;
    const gstMul = 1 + Number(p.totals.gstPct || 0) / 100;
    const roundStep = Math.max(1, Number(p.totals.roundStep || 5000));
    const roundTo = (v) => Math.round(v / roundStep) * roundStep;

    const kCost = kBase * cityMul * discountMul * gstMul;
    const wCost = wBase * cityMul * discountMul * gstMul;
    const cCost = cBase * cityMul * discountMul * gstMul;
    const fee = Number(p.totals.designFee || 0) * gstMul;
    const sub = kCost + wCost + cCost + fee;
    const low = roundTo(sub * Number(p.totals.rangeLowFactor || 0.92));
    const high = roundTo(sub * Number(p.totals.rangeHighFactor || 1.1));
    return { kCost, wCost, cCost, fee, sub, range: `${formatINR(low)} – ${formatINR(high)}` };
  }

  function createStudio(container, options = {}) {
    const {
      apiFetch,
      onToast = () => {},
      standalone = false,
    } = options;

    const state = {
      pricing: null,
      defaults: null,
      updatedAt: '',
      updatedBy: '',
      tab: 'kitchen',
      dirty: false,
      saving: false,
      previewPkg: 'aarav',
      previewCity: 'Hyderabad',
    };

    const numField = ({ label, path, step = '1', min = '0', suffix = '', hint = '', id = '' }) => {
      const val = getPath(state.pricing, path);
      return `
        <div class="pr-field">
          <label ${id ? `for="${id}"` : ''}>
            <span>${esc(label)}</span>
            ${hint ? `<em class="pr-hint" data-hint-for="${esc(path)}">${esc(hint)}</em>` : ''}
          </label>
          <div class="pr-input-wrap">
            ${suffix === '₹' ? `<span class="pr-prefix">₹</span>` : ''}
            <input
              type="number"
              ${id ? `id="${id}"` : ''}
              data-pr-path="${esc(path)}"
              value="${esc(val)}"
              step="${esc(step)}"
              min="${esc(min)}"
            />
            ${suffix && suffix !== '₹' ? `<span class="pr-suffix">${esc(suffix)}</span>` : ''}
          </div>
        </div>`;
    };

    function renderKitchen() {
      const k = state.pricing.kitchen;
      return `
        <div class="pr-grid">
          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Base Kitchen Rate &amp; Limits</h3>
              <p>Cost per running foot before package multiplier and city/discount rules.</p>
            </div>
            <div class="pr-fields">
              ${numField({ label: 'Base rate per running ft', path: 'kitchen.ratePerFt', step: '100', min: '0', suffix: '₹', hint: `${formatINR(k.ratePerFt)}/ft` })}
              <div class="pr-two">
                ${numField({ label: 'Min wall length', path: 'kitchen.minFt', step: '1', min: '1', suffix: 'ft' })}
                ${numField({ label: 'Max wall length', path: 'kitchen.maxFt', step: '1', min: '5', suffix: 'ft' })}
              </div>
            </div>
          </div>

          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Package Multipliers</h3>
              <p>Adjust cost factor per package (e.g., 0.85 = −15% cost cutting, 1.18 = +18%).</p>
            </div>
            <div class="pr-fields">
              ${Object.entries(LABELS.packages)
                .map(([id, name]) => {
                  const f = k.packageFactors[id];
                  const eff = Math.round(k.ratePerFt * f);
                  return numField({
                    label: `${name} factor`,
                    path: `kitchen.packageFactors.${id}`,
                    step: '0.01',
                    min: '0.1',
                    suffix: '×',
                    hint: `${pctBadge(f)} · ₹${eff.toLocaleString('en-IN')}/ft`,
                  });
                })
                .join('')}
            </div>
          </div>

          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Default Layout Measurements</h3>
              <p>Pre-filled standard lengths (in ft) shown to clients when they pick a kitchen shape.</p>
            </div>
            <div class="pr-fields">
              ${Object.entries(LABELS.layouts)
                .map(([lid, name]) => {
                  const sides = k.layoutSides[lid] || [];
                  const names = ['A', 'B', 'C'];
                  return `
                    <div class="pr-layout-row">
                      <span class="pr-layout-name">${esc(name)}</span>
                      <div class="pr-layout-inputs">
                        ${sides
                          .map(
                            (ft, i) => `
                            <div class="pr-mini-input">
                              <span>${names[i]}</span>
                              <input type="number" data-pr-path="kitchen.layoutSides.${lid}.${i}" value="${esc(ft)}" min="1" max="60" step="1" aria-label="${esc(name)} side ${names[i]}" />
                            </div>`
                          )
                          .join('')}
                      </div>
                    </div>`;
                })
                .join('')}
            </div>
          </div>

          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Kitchen Hardware Add-On Prices</h3>
              <p>Optional fixed cost per selected hardware item (set 0 to quote separately after site visit).</p>
            </div>
            <div class="pr-fields">
              ${Object.entries(LABELS.hardware)
                .map(([hid, name]) =>
                  numField({
                    label: name,
                    path: `kitchen.hardwarePrices.${hid}`,
                    step: '500',
                    min: '0',
                    suffix: '₹',
                    hint: Number(k.hardwarePrices[hid] || 0) > 0 ? `+${formatINR(k.hardwarePrices[hid])}` : 'Included / quote later',
                  })
                )
                .join('')}
            </div>
          </div>
        </div>`;
    }

    function renderWardrobe() {
      const w = state.pricing.wardrobe;
      return `
        <div class="pr-grid">
          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Finish Rates (per sq ft)</h3>
              <p>Base rate per square foot based on the outside shutter finish.</p>
            </div>
            <div class="pr-fields">
              ${Object.entries(LABELS.finishes)
                .map(([fid, name]) =>
                  numField({
                    label: name,
                    path: `wardrobe.finishRates.${fid}`,
                    step: '50',
                    min: '0',
                    suffix: '₹',
                    hint: `₹${Number(w.finishRates[fid] || 0).toLocaleString('en-IN')}/sq ft`,
                  })
                )
                .join('')}
            </div>
          </div>

          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Door Type &amp; Core Board Multipliers</h3>
              <p>Multipliers applied to wardrobe area cost based on door mechanism and internal board.</p>
            </div>
            <div class="pr-fields">
              ${Object.entries(LABELS.doors)
                .map(([did, name]) =>
                  numField({
                    label: name,
                    path: `wardrobe.doorMultipliers.${did}`,
                    step: '0.01',
                    min: '0.1',
                    suffix: '×',
                    hint: pctBadge(w.doorMultipliers[did]),
                  })
                )
                .join('')}
              <div class="pr-sep"></div>
              ${Object.entries(LABELS.boards)
                .map(([bid, name]) =>
                  numField({
                    label: name,
                    path: `wardrobe.boardMultipliers.${bid}`,
                    step: '0.01',
                    min: '0.1',
                    suffix: '×',
                    hint: pctBadge(w.boardMultipliers[bid]),
                  })
                )
                .join('')}
            </div>
          </div>

          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Height Base Areas &amp; Width Choices</h3>
              <p>Effective sq ft for a standard 6 ft wide wardrobe at each height, plus width scaling values.</p>
            </div>
            <div class="pr-fields">
              ${Object.entries(LABELS.heights)
                .map(([hid, name]) =>
                  numField({
                    label: name,
                    path: `wardrobe.heightSqft.${hid}`,
                    step: '1',
                    min: '1',
                    suffix: 'sq ft',
                  })
                )
                .join('')}
              <div class="pr-sep"></div>
              <div class="pr-two">
                ${Object.entries(LABELS.widths)
                  .map(([wid, name]) =>
                    numField({
                      label: name,
                      path: `wardrobe.widthFt.${wid}`,
                      step: '0.5',
                      min: '1',
                      suffix: 'ft',
                    })
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Wardrobe Hardware Add-On Prices</h3>
              <p>Optional fixed cost per wardrobe hardware item selected in the quotation flow.</p>
            </div>
            <div class="pr-fields">
              ${Object.entries(LABELS.hardware)
                .map(([hid, name]) =>
                  numField({
                    label: name,
                    path: `wardrobe.hardwarePrices.${hid}`,
                    step: '500',
                    min: '0',
                    suffix: '₹',
                    hint: Number(w.hardwarePrices[hid] || 0) > 0 ? `+${formatINR(w.hardwarePrices[hid])}` : 'Included / quote later',
                  })
                )
                .join('')}
            </div>
          </div>
        </div>`;
    }

    function renderCeiling() {
      const c = state.pricing.ceiling;
      return `
        <div class="pr-grid">
          <div class="panel pr-card pr-card--span">
            <div class="pr-card__head">
              <h3>False Ceiling Design Rates (per sq ft)</h3>
              <p>Total ceiling cost equals the measured room area (sum of Length A × Width B) multiplied by the chosen design rate.</p>
            </div>
            <div class="pr-fields pr-fields--grid2">
              ${Object.entries(LABELS.ceilings)
                .map(([did, name]) => {
                  const rate = Number(c.designRates[did] || 0);
                  return numField({
                    label: name,
                    path: `ceiling.designRates.${did}`,
                    step: '5',
                    min: '0',
                    suffix: '₹',
                    hint: `500 sq ft ≈ ${formatINR(rate * 500)}`,
                  });
                })
                .join('')}
            </div>
          </div>

          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Room Dimension Limits</h3>
              <p>Minimum and maximum feet allowed in the Length (A) &amp; Width (B) dropdowns.</p>
            </div>
            <div class="pr-fields">
              <div class="pr-two">
                ${numField({ label: 'Minimum room side', path: 'ceiling.minFt', step: '1', min: '1', suffix: 'ft' })}
                ${numField({ label: 'Maximum room side', path: 'ceiling.maxFt', step: '1', min: '6', suffix: 'ft' })}
              </div>
            </div>
          </div>
        </div>`;
    }

    function renderTotals() {
      const t = state.pricing.totals;
      return `
        <div class="pr-grid">
          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Discounts, Cost Cuttings &amp; Fees</h3>
              <p>Global adjustments applied to the combined quote subtotal across all categories.</p>
            </div>
            <div class="pr-fields">
              ${numField({
                label: 'Global discount / cost cutting',
                path: 'totals.discountPct',
                step: '0.5',
                min: '0',
                suffix: '%',
                hint: Number(t.discountPct || 0) > 0 ? `−${t.discountPct}% off subtotal` : 'No discount applied',
              })}
              ${numField({
                label: 'Design / handling fee (flat)',
                path: 'totals.designFee',
                step: '500',
                min: '0',
                suffix: '₹',
                hint: Number(t.designFee || 0) > 0 ? `+${formatINR(t.designFee)}` : 'None (₹0)',
              })}
              ${numField({
                label: 'GST / tax rate',
                path: 'totals.gstPct',
                step: '1',
                min: '0',
                suffix: '%',
                hint: Number(t.gstPct || 0) > 0 ? `+${t.gstPct}% tax included` : 'Pre-tax estimate',
              })}
            </div>
          </div>

          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Estimate Range Band</h3>
              <p>Controls the low–high price range shown to clients on the final quote and PDF.</p>
            </div>
            <div class="pr-fields">
              ${numField({
                label: 'Low range factor',
                path: 'totals.rangeLowFactor',
                step: '0.01',
                min: '0.5',
                suffix: '×',
                hint: pctBadge(t.rangeLowFactor),
              })}
              ${numField({
                label: 'High range factor',
                path: 'totals.rangeHighFactor',
                step: '0.01',
                min: '1.0',
                suffix: '×',
                hint: pctBadge(t.rangeHighFactor),
              })}
              ${numField({
                label: 'Round estimate to nearest',
                path: 'totals.roundStep',
                step: '500',
                min: '1',
                suffix: '₹',
                hint: `₹${Number(t.roundStep || 5000).toLocaleString('en-IN')}`,
              })}
            </div>
          </div>

          <div class="panel pr-card pr-card--span">
            <div class="pr-card__head">
              <h3>City Multipliers</h3>
              <p>Adjust regional pricing up or down per city (e.g., 0.94 = 6% lower than Hyderabad base rate).</p>
            </div>
            <div class="pr-fields pr-fields--grid2">
              ${LABELS.cities
                .map((city) =>
                  numField({
                    label: city,
                    path: `totals.cityMultipliers.${city}`,
                    step: '0.01',
                    min: '0.25',
                    suffix: '×',
                    hint: pctBadge(t.cityMultipliers[city]),
                  })
                )
                .join('')}
            </div>
          </div>
        </div>`;
    }

    function updateHintsAndPreview() {
      const p = state.pricing;
      if (!p) return;
      const preview = computePreview(p, state.previewPkg, state.previewCity);
      const setTxt = (sel, txt) => {
        const el = container.querySelector(sel);
        if (el) el.textContent = txt;
      };
      setTxt('[data-prev="kitchen"]', formatINR(preview.kCost));
      setTxt('[data-prev="wardrobe"]', formatINR(preview.wCost));
      setTxt('[data-prev="ceiling"]', formatINR(preview.cCost));
      setTxt('[data-prev="total"]', preview.range);

      /* Refresh helper hints cleanly without stealing focus */
      const updateHint = (path, txt) => {
        const el = container.querySelector(`[data-hint-for="${path}"]`);
        if (el) el.textContent = txt;
      };
      updateHint('kitchen.ratePerFt', `${formatINR(p.kitchen.ratePerFt)}/ft`);
      Object.keys(LABELS.packages).forEach((id) => {
        const f = p.kitchen.packageFactors[id];
        updateHint(`kitchen.packageFactors.${id}`, `${pctBadge(f)} · ₹${Math.round(p.kitchen.ratePerFt * f).toLocaleString('en-IN')}/ft`);
      });
      Object.keys(LABELS.hardware).forEach((hid) => {
        const kv = Number(p.kitchen.hardwarePrices[hid] || 0);
        const wv = Number(p.wardrobe.hardwarePrices[hid] || 0);
        updateHint(`kitchen.hardwarePrices.${hid}`, kv > 0 ? `+${formatINR(kv)}` : 'Included / quote later');
        updateHint(`wardrobe.hardwarePrices.${hid}`, wv > 0 ? `+${formatINR(wv)}` : 'Included / quote later');
      });
      Object.keys(LABELS.finishes).forEach((fid) => {
        updateHint(`wardrobe.finishRates.${fid}`, `₹${Number(p.wardrobe.finishRates[fid] || 0).toLocaleString('en-IN')}/sq ft`);
      });
      Object.keys(LABELS.doors).forEach((did) => updateHint(`wardrobe.doorMultipliers.${did}`, pctBadge(p.wardrobe.doorMultipliers[did])));
      Object.keys(LABELS.boards).forEach((bid) => updateHint(`wardrobe.boardMultipliers.${bid}`, pctBadge(p.wardrobe.boardMultipliers[bid])));
      Object.keys(LABELS.ceilings).forEach((did) => {
        updateHint(`ceiling.designRates.${did}`, `500 sq ft ≈ ${formatINR(Number(p.ceiling.designRates[did] || 0) * 500)}`);
      });
      updateHint('totals.discountPct', Number(p.totals.discountPct || 0) > 0 ? `−${p.totals.discountPct}% off subtotal` : 'No discount applied');
      updateHint('totals.designFee', Number(p.totals.designFee || 0) > 0 ? `+${formatINR(p.totals.designFee)}` : 'None (₹0)');
      updateHint('totals.gstPct', Number(p.totals.gstPct || 0) > 0 ? `+${p.totals.gstPct}% tax included` : 'Pre-tax estimate');
      updateHint('totals.rangeLowFactor', pctBadge(p.totals.rangeLowFactor));
      updateHint('totals.rangeHighFactor', pctBadge(p.totals.rangeHighFactor));
      updateHint('totals.roundStep', `₹${Number(p.totals.roundStep || 5000).toLocaleString('en-IN')}`);
      LABELS.cities.forEach((city) => updateHint(`totals.cityMultipliers.${city}`, pctBadge(p.totals.cityMultipliers[city])));

      const badge = container.querySelector('#prDirtyBadge');
      if (badge) {
        badge.textContent = state.dirty ? 'Unsaved changes' : state.updatedAt ? `Saved · ${new Date(state.updatedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Default rates active';
        badge.classList.toggle('is-dirty', state.dirty);
      }
      const saveBtn = container.querySelector('#prSaveBtn');
      if (saveBtn) {
        saveBtn.disabled = state.saving;
        saveBtn.textContent = state.saving ? 'Saving…' : 'Save Pricing Changes';
      }
    }

    function render() {
      if (!state.pricing) {
        container.innerHTML = `<div class="panel" style="padding:2rem;text-align:center;color:var(--ink-2);">Loading pricing configuration…</div>`;
        return;
      }
      const preview = computePreview(state.pricing, state.previewPkg, state.previewCity);
      const tabBody =
        state.tab === 'kitchen'
          ? renderKitchen()
          : state.tab === 'wardrobe'
            ? renderWardrobe()
            : state.tab === 'ceiling'
              ? renderCeiling()
              : renderTotals();

      container.innerHTML = `
        <div class="pr-topbar">
          <div class="pr-topbar__meta">
            <span class="pr-status ${state.dirty ? 'is-dirty' : ''}" id="prDirtyBadge">
              ${state.dirty ? 'Unsaved changes' : state.updatedAt ? `Saved · ${new Date(state.updatedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Default rates active'}
            </span>
            ${state.updatedBy ? `<span class="pr-updated-by">by @${esc(state.updatedBy)}</span>` : ''}
          </div>
          <div class="pr-topbar__actions">
            ${
              standalone
                ? `<a href="/admin/" class="btn btn--ghost">← Admin Console</a>`
                : `<a href="/admin/pricing.html" target="_blank" rel="noopener noreferrer" class="btn btn--ghost">Open Pricing Page ↗</a>`
            }
            <button type="button" class="btn btn--ghost" id="prResetBtn">Reset Defaults</button>
            <button type="button" class="btn btn--primary" id="prSaveBtn" ${state.saving ? 'disabled' : ''}>${state.saving ? 'Saving…' : 'Save Pricing Changes'}</button>
          </div>
        </div>

        <div class="pr-preview panel">
          <div class="pr-preview__head">
            <div>
              <strong>Live Quote Preview</strong>
              <span>Sample 2 BHK estimate (14 ft L-kitchen · 2 sliding wardrobes · 500 sq ft ceiling)</span>
            </div>
            <div class="pr-preview__controls">
              <select id="prPrevPkg" aria-label="Preview package">
                ${Object.entries(LABELS.packages)
                  .map(([id, name]) => `<option value="${id}" ${state.previewPkg === id ? 'selected' : ''}>${name}</option>`)
                  .join('')}
              </select>
              <select id="prPrevCity" aria-label="Preview city">
                ${LABELS.cities.map((c) => `<option value="${c}" ${state.previewCity === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="pr-preview__grid">
            <div class="pr-kpi"><span>Kitchen</span><strong data-prev="kitchen">${formatINR(preview.kCost)}</strong></div>
            <div class="pr-kpi"><span>Wardrobes</span><strong data-prev="wardrobe">${formatINR(preview.wCost)}</strong></div>
            <div class="pr-kpi"><span>False ceiling</span><strong data-prev="ceiling">${formatINR(preview.cCost)}</strong></div>
            <div class="pr-kpi pr-kpi--total"><span>Estimated total range</span><strong data-prev="total">${preview.range}</strong></div>
          </div>
        </div>

        <div class="pr-tabs" role="tablist" aria-label="Pricing categories">
          <button type="button" class="pr-tab ${state.tab === 'kitchen' ? 'is-active' : ''}" data-pr-tab="kitchen">Kitchen</button>
          <button type="button" class="pr-tab ${state.tab === 'wardrobe' ? 'is-active' : ''}" data-pr-tab="wardrobe">Wardrobe</button>
          <button type="button" class="pr-tab ${state.tab === 'ceiling' ? 'is-active' : ''}" data-pr-tab="ceiling">False Ceiling</button>
          <button type="button" class="pr-tab ${state.tab === 'totals' ? 'is-active' : ''}" data-pr-tab="totals">Total &amp; Cost Cuttings</button>
        </div>

        <div class="pr-body">${tabBody}</div>
      `;
    }

    async function load() {
      const data = await apiFetch('/api/admin/pricing');
      state.pricing = clone(data.pricing);
      state.defaults = clone(data.defaults);
      state.updatedAt = data.updated_at || '';
      state.updatedBy = data.updated_by || '';
      state.dirty = false;
      render();
    }

    async function save() {
      if (state.saving || !state.pricing) return;
      state.saving = true;
      updateHintsAndPreview();
      try {
        const res = await apiFetch('/api/admin/pricing', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pricing: state.pricing }),
        });
        state.pricing = clone(res.pricing);
        state.updatedAt = res.updated_at || '';
        state.updatedBy = res.updated_by || '';
        state.dirty = false;
        onToast('Pricing saved — live calculator updated');
      } catch (err) {
        onToast(err.message || 'Could not save pricing');
      } finally {
        state.saving = false;
        render();
      }
    }

    async function reset() {
      if (!confirm('Reset all Kitchen, Wardrobe, False Ceiling, and Total pricing values back to studio defaults?')) return;
      state.saving = true;
      updateHintsAndPreview();
      try {
        const res = await apiFetch('/api/admin/pricing/reset', { method: 'POST' });
        state.pricing = clone(res.pricing);
        state.updatedAt = res.updated_at || '';
        state.updatedBy = res.updated_by || '';
        state.dirty = false;
        onToast('Pricing reset to defaults');
      } catch (err) {
        onToast(err.message || 'Could not reset pricing');
      } finally {
        state.saving = false;
        render();
      }
    }

    container.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-pr-tab]');
      if (tabBtn) {
        state.tab = tabBtn.dataset.prTab;
        render();
        return;
      }
      if (e.target.closest('#prSaveBtn')) save();
      if (e.target.closest('#prResetBtn')) reset();
    });

    container.addEventListener('input', (e) => {
      const path = e.target.dataset && e.target.dataset.prPath;
      if (!path) return;
      const num = parseFloat(e.target.value);
      if (Number.isNaN(num)) return;
      setPath(state.pricing, path, num);
      state.dirty = true;
      updateHintsAndPreview();
    });

    container.addEventListener('change', (e) => {
      if (e.target.id === 'prPrevPkg') {
        state.previewPkg = e.target.value;
        updateHintsAndPreview();
      } else if (e.target.id === 'prPrevCity') {
        state.previewCity = e.target.value;
        updateHintsAndPreview();
      }
    });

    return { load, render };
  }

  window.AAYREK_PRICING_UI = { createStudio };
})();
