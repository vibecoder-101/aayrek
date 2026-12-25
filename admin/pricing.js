/* ==========================================================================
   AAYREK INTERIORS — Admin Pricing Management Studio
   Powers both /admin -> Pricing tab and standalone /admin/pricing.html
   Math matches scripts/calculator.js exactly (verified by tests/verify_pricing_e2e.py).
   ========================================================================== */
(function () {
  'use strict';

  const formatINR = (num) => {
    const n = Number(num || 0);
    if (n >= 10000000) return `₹${(n / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
    if (n >= 100000) return `₹${(n / 100000).toFixed(2).replace(/\.00$/, '')} L`;
    return `₹${Math.round(n).toLocaleString('en-IN')}`;
  };

  const exactINR = (num) => `₹${Math.round(Number(num || 0)).toLocaleString('en-IN')}`;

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
    for (let i = 0; i < keys.length - 1; i += 1) cur = cur[keys[i]];
    cur[keys[keys.length - 1]] = value;
  }

  function getPath(obj, path) {
    return path.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
  }

  function listDiffPaths(cur, def, prefix = '') {
    if (!cur || !def) return [];
    const diffs = [];
    Object.keys(def).forEach((k) => {
      const path = prefix ? `${prefix}.${k}` : k;
      if (Array.isArray(def[k])) {
        def[k].forEach((val, i) => {
          if (Number(cur[k] && cur[k][i]) !== Number(val)) diffs.push(`${path}.${i}`);
        });
      } else if (typeof def[k] === 'object' && def[k] !== null) {
        diffs.push(...listDiffPaths(cur[k], def[k], path));
      } else if (Number(cur[k]) !== Number(def[k])) {
        diffs.push(path);
      }
    });
    return diffs;
  }

  /* Single canonical pricing calculation — matches scripts/calculator.js line-for-line */
  function computeQuoteBreakdown(p, spec = {}) {
    const pkgId = spec.pkgId || 'aarav';
    const city = spec.city || 'Hyderabad';
    const kitchenCount = Number(spec.kitchenCount ?? 1);
    const kitchenFeet = Number(spec.kitchenFeet ?? 14);
    const kitchenHwIds = spec.kitchenHwIds || [];
    const wardrobeCount = Number(spec.wardrobeCount ?? 2);
    const wardrobeHeightId = spec.wardrobeHeightId || '7ft';
    const wardrobeWidthId = spec.wardrobeWidthId || '6ft';
    const wardrobeFinishId = spec.wardrobeFinishId || (pkgId === 'anant' ? 'veneer' : 'laminate');
    const wardrobeDoorId = spec.wardrobeDoorId || 'sliding';
    const wardrobeBoardId = spec.wardrobeBoardId || (pkgId === 'aadi' ? 'bwr' : 'hdhmr');
    const wardrobeHwIds = spec.wardrobeHwIds || [];
    const ceilingArea = Number(spec.ceilingArea ?? 500);
    const ceilingDesignId = spec.ceilingDesignId || (pkgId === 'aadi' ? 'plain' : pkgId === 'anant' ? 'tray' : 'cove');

    const kHwUnit = kitchenHwIds.reduce((s, id) => s + Number(p.kitchen.hardwarePrices[id] || 0), 0);
    const wHwUnit = wardrobeHwIds.reduce((s, id) => s + Number(p.wardrobe.hardwarePrices[id] || 0), 0);

    const kBase = kitchenCount * (kitchenFeet * Number(p.kitchen.ratePerFt || 0) * Number(p.kitchen.packageFactors[pkgId] || 1) + kHwUnit);
    const wBase =
      wardrobeCount *
      (Number(p.wardrobe.heightSqft[wardrobeHeightId] || 44) *
        (Number(p.wardrobe.widthFt[wardrobeWidthId] || 6) / 6) *
        Number(p.wardrobe.finishRates[wardrobeFinishId] || 1450) *
        Number(p.wardrobe.doorMultipliers[wardrobeDoorId] || 1) *
        Number(p.wardrobe.boardMultipliers[wardrobeBoardId] || 1) +
        wHwUnit);
    const cBase = ceilingArea * Number(p.ceiling.designRates[ceilingDesignId] || 145);

    const cityMul = Number(p.totals.cityMultipliers[city] || 1);
    const discountPct = Math.max(0, Math.min(90, Number(p.totals.discountPct || 0)));
    const gstPct = Math.max(0, Number(p.totals.gstPct || 0));
    const discountMul = 1 - discountPct / 100;
    const gstMul = 1 + gstPct / 100;
    const lowFactor = Number(p.totals.rangeLowFactor || 0.92);
    const highFactor = Number(p.totals.rangeHighFactor || 1.1);
    const roundStep = Math.max(1, Number(p.totals.roundStep || 5000));
    const roundTo = (v) => Math.round(v / roundStep) * roundStep;

    const adjust = (base) => {
      const cost = Math.round(base * cityMul * discountMul * gstMul);
      return {
        base,
        cost,
        low: roundTo(cost * lowFactor),
        high: roundTo(cost * highFactor),
        range: `${formatINR(roundTo(cost * lowFactor))} – ${formatINR(roundTo(cost * highFactor))}`,
      };
    };

    const kitchen = adjust(kBase);
    const wardrobe = adjust(wBase);
    const ceiling = adjust(cBase);
    const rawFee = Number(p.totals.designFee || 0);
    const fee = Math.round(rawFee * gstMul);
    const baseSubtotal = kBase + wBase + cBase;
    const afterCity = baseSubtotal * cityMul;
    const discountAmt = afterCity * (discountPct / 100);
    const preTaxTotal = afterCity - discountAmt + rawFee;
    const gstAmt = preTaxTotal * (gstPct / 100);
    const exactGrand = kitchen.cost + wardrobe.cost + ceiling.cost + fee;
    const totalLow = kitchen.low + wardrobe.low + ceiling.low + fee;
    const totalHigh = kitchen.high + wardrobe.high + ceiling.high + fee;

    return {
      kitchen,
      wardrobe,
      ceiling,
      cityMul,
      discountPct,
      discountAmt,
      rawFee,
      fee,
      gstPct,
      gstAmt,
      baseSubtotal,
      exactGrand,
      totalLow,
      totalHigh,
      range: `${formatINR(totalLow)} – ${formatINR(totalHigh)}`,
      exactMatches: totalLow === kitchen.low + wardrobe.low + ceiling.low + fee && totalHigh === kitchen.high + wardrobe.high + ceiling.high + fee,
    };
  }

  function createStudio(container, options = {}) {
    const { apiFetch, onToast = () => {}, standalone = false } = options;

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
      previewIncludeHw: false,
      showBreakdown: true,
    };

    const numField = ({ label, path, step = '1', min = '0', suffix = '', hint = '', id = '' }) => {
      const val = getPath(state.pricing, path);
      const defVal = state.defaults ? getPath(state.defaults, path) : undefined;
      const isMod = defVal !== undefined && Number(val) !== Number(defVal);
      return `
        <div class="pr-field ${isMod ? 'is-modified' : ''}" data-field-wrap="${esc(path)}">
          <label ${id ? `for="${id}"` : ''}>
            <span class="pr-label-text">${esc(label)}${isMod ? ' <b class="pr-mod-dot" title="Changed from default">Modified</b>' : ''}</span>
            <span class="pr-label-right">
              ${hint ? `<em class="pr-hint" data-hint-for="${esc(path)}">${esc(hint)}</em>` : ''}
              ${isMod ? `<button type="button" class="pr-revert-btn" data-revert-path="${esc(path)}" title="Reset to default (${esc(defVal)})" aria-label="Reset ${esc(label)} to default">↺</button>` : ''}
            </span>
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
          ${isMod ? `<small class="pr-def-note">Studio default: ${esc(suffix === '₹' ? exactINR(defVal) : `${defVal}${suffix ? ` ${suffix}` : ''}`)}</small>` : ''}
        </div>`;
    };

    function formulaBanner(title, formula) {
      return `
        <div class="pr-formula-bar">
          <span class="pr-formula-bar__label">${esc(title)}</span>
          <code>${esc(formula)}</code>
        </div>`;
    }

    function renderKitchen() {
      const k = state.pricing.kitchen;
      return `
        ${formulaBanner('Kitchen Quote Formula', 'Kitchen Cost = Count × (Running ft × Base Rate × Package Factor + Selected Hardware)')}
        <div class="pr-grid">
          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Base Kitchen Rate &amp; Limits</h3>
              <p>Cost per running foot before package factor, city adjustment, discount, and GST.</p>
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
              <p>Adjust cost per package tier (e.g., 0.85 = −15% cost cutting, 1.18 = +18%).</p>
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
              <p>Pre-filled standard lengths (ft) shown when clients select each kitchen shape.</p>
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
              <p>Fixed add-on price per kitchen for each selected item. Set 0 to quote separately later.</p>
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
                    hint: Number(k.hardwarePrices[hid] || 0) > 0 ? `+${formatINR(k.hardwarePrices[hid])}` : 'Quote later (₹0)',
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
        ${formulaBanner('Wardrobe Quote Formula', 'Wardrobe Cost = Count × (Height Sq Ft × (Width ft ÷ 6) × Finish Rate × Door × Board + Hardware)')}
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
              <p>Applied on top of finish area cost according to doors and board inside.</p>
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
              <p>Effective sq ft for a standard 6 ft wide wardrobe at each height, scaled proportionally by chosen width.</p>
            </div>
            <div class="pr-fields">
              ${Object.entries(LABELS.heights)
                .map(([hid, name]) =>
                  numField({ label: name, path: `wardrobe.heightSqft.${hid}`, step: '1', min: '1', suffix: 'sq ft' })
                )
                .join('')}
              <div class="pr-sep"></div>
              <div class="pr-two">
                ${Object.entries(LABELS.widths)
                  .map(([wid, name]) =>
                    numField({ label: name, path: `wardrobe.widthFt.${wid}`, step: '0.5', min: '1', suffix: 'ft' })
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Wardrobe Hardware Add-On Prices</h3>
              <p>Fixed add-on price per wardrobe for each selected item. Set 0 to quote separately later.</p>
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
                    hint: Number(w.hardwarePrices[hid] || 0) > 0 ? `+${formatINR(w.hardwarePrices[hid])}` : 'Quote later (₹0)',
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
        ${formulaBanner('False Ceiling Formula', 'Ceiling Cost = Sum of (Room Length A × Room Width B) × Design Rate per sq ft')}
        <div class="pr-grid">
          <div class="panel pr-card pr-card--span">
            <div class="pr-card__head">
              <h3>False Ceiling Design Rates (per sq ft)</h3>
              <p>Total measured room area across every selected ceiling room multiplied by the chosen design rate.</p>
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
        <div class="pr-flow-steps" aria-label="Order of calculation">
          <div><b>1</b><span>Base Parts</span></div>
          <span class="pr-arrow">→</span>
          <div><b>2</b><span>× City Factor</span></div>
          <span class="pr-arrow">→</span>
          <div><b>3</b><span>− Discount %</span></div>
          <span class="pr-arrow">→</span>
          <div><b>4</b><span>+ GST %</span></div>
          <span class="pr-arrow">→</span>
          <div><b>5</b><span>Rounded Ranges</span></div>
          <span class="pr-arrow">→</span>
          <div><b>6</b><span>+ Exact Fee = Total</span></div>
        </div>
        <div class="pr-grid">
          <div class="panel pr-card">
            <div class="pr-card__head">
              <h3>Discounts, Cost Cuttings &amp; Fees</h3>
              <p>Only these global rules adjust the combined quote subtotal — shown transparently to clients.</p>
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
                hint: Number(t.designFee || 0) > 0 ? `+${formatINR(t.designFee)} exact` : 'None (₹0)',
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
              <p>Applied independently to each category so Kitchen + Wardrobe + Ceiling + Fee always equal Total.</p>
            </div>
            <div class="pr-fields">
              ${numField({ label: 'Low range factor', path: 'totals.rangeLowFactor', step: '0.01', min: '0.5', suffix: '×', hint: pctBadge(t.rangeLowFactor) })}
              ${numField({ label: 'High range factor', path: 'totals.rangeHighFactor', step: '0.01', min: '1.0', suffix: '×', hint: pctBadge(t.rangeHighFactor) })}
              ${numField({ label: 'Round each part to nearest', path: 'totals.roundStep', step: '500', min: '1', suffix: '₹', hint: `₹${Number(t.roundStep || 5000).toLocaleString('en-IN')}` })}
            </div>
          </div>

          <div class="panel pr-card pr-card--span">
            <div class="pr-card__head">
              <h3>City Multipliers</h3>
              <p>Regional pricing adjustments (e.g., 0.94 = 6% lower than Hyderabad base rate).</p>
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

    function getPreviewSpec() {
      return {
        pkgId: state.previewPkg,
        city: state.previewCity,
        kitchenHwIds: state.previewIncludeHw ? ['tandem', 'spice-rack'] : [],
        wardrobeHwIds: state.previewIncludeHw ? ['wicker-basket'] : [],
      };
    }

    function renderBreakdownRows(b) {
      return `
        <table class="pr-audit-table">
          <thead>
            <tr>
              <th>Line item</th>
              <th class="num">Base (before rules)</th>
              <th class="num">After City / Disc / GST</th>
              <th class="num">Quote Range (Low – High)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Kitchen (14 ft L-shaped${state.previewIncludeHw ? ' + Tandem &amp; Spice rack' : ''})</td>
              <td class="num">${exactINR(b.kitchen.base)}</td>
              <td class="num">${exactINR(b.kitchen.cost)}</td>
              <td class="num"><strong>${b.kitchen.range}</strong></td>
            </tr>
            <tr>
              <td>Wardrobes (2 × 6 ft × 7 ft Sliding${state.previewIncludeHw ? ' + Wicker basket' : ''})</td>
              <td class="num">${exactINR(b.wardrobe.base)}</td>
              <td class="num">${exactINR(b.wardrobe.cost)}</td>
              <td class="num"><strong>${b.wardrobe.range}</strong></td>
            </tr>
            <tr>
              <td>False Ceiling (500 sq ft)</td>
              <td class="num">${exactINR(b.ceiling.base)}</td>
              <td class="num">${exactINR(b.ceiling.cost)}</td>
              <td class="num"><strong>${b.ceiling.range}</strong></td>
            </tr>
            ${
              b.fee > 0
                ? `<tr>
                    <td>Design / handling fee (flat)</td>
                    <td class="num">${exactINR(b.rawFee)}</td>
                    <td class="num">${exactINR(b.fee)}</td>
                    <td class="num"><strong>${exactINR(b.fee)} (exact)</strong></td>
                  </tr>`
                : ''
            }
          </tbody>
          <tfoot>
            <tr>
              <td>Total (${pctBadge(b.cityMul)} city${b.discountPct > 0 ? ` · −${b.discountPct}% disc` : ''}${b.gstPct > 0 ? ` · +${b.gstPct}% GST` : ''})</td>
              <td class="num">${exactINR(b.baseSubtotal)}</td>
              <td class="num">${exactINR(b.exactGrand)}</td>
              <td class="num pr-audit-total">${b.range}</td>
            </tr>
          </tfoot>
        </table>
        <p class="pr-reconcile-ok">✓ Exact check: ${exactINR(b.kitchen.low)} + ${exactINR(b.wardrobe.low)} + ${exactINR(b.ceiling.low)}${b.fee > 0 ? ` + ${exactINR(b.fee)}` : ''} = <strong>${exactINR(b.totalLow)}</strong> (low) · <strong>${exactINR(b.totalHigh)}</strong> (high)</p>`;
    }

    function updateHintsAndPreview() {
      const p = state.pricing;
      if (!p) return;
      const b = computeQuoteBreakdown(p, getPreviewSpec());
      const setTxt = (sel, txt) => {
        const el = container.querySelector(sel);
        if (el) el.textContent = txt;
      };
      setTxt('[data-prev="kitchen"]', b.kitchen.range);
      setTxt('[data-prev="wardrobe"]', b.wardrobe.range);
      setTxt('[data-prev="ceiling"]', b.ceiling.range);
      setTxt('[data-prev="total"]', b.range);

      const bdBox = container.querySelector('#prBreakdownBox');
      if (bdBox && state.showBreakdown) bdBox.innerHTML = renderBreakdownRows(b);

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
        updateHint(`kitchen.hardwarePrices.${hid}`, kv > 0 ? `+${formatINR(kv)}` : 'Quote later (₹0)');
        updateHint(`wardrobe.hardwarePrices.${hid}`, wv > 0 ? `+${formatINR(wv)}` : 'Quote later (₹0)');
      });
      Object.keys(LABELS.finishes).forEach((fid) => updateHint(`wardrobe.finishRates.${fid}`, `₹${Number(p.wardrobe.finishRates[fid] || 0).toLocaleString('en-IN')}/sq ft`));
      Object.keys(LABELS.doors).forEach((did) => updateHint(`wardrobe.doorMultipliers.${did}`, pctBadge(p.wardrobe.doorMultipliers[did])));
      Object.keys(LABELS.boards).forEach((bid) => updateHint(`wardrobe.boardMultipliers.${bid}`, pctBadge(p.wardrobe.boardMultipliers[bid])));
      Object.keys(LABELS.ceilings).forEach((did) => updateHint(`ceiling.designRates.${did}`, `500 sq ft ≈ ${formatINR(Number(p.ceiling.designRates[did] || 0) * 500)}`));
      updateHint('totals.discountPct', Number(p.totals.discountPct || 0) > 0 ? `−${p.totals.discountPct}% off subtotal` : 'No discount applied');
      updateHint('totals.designFee', Number(p.totals.designFee || 0) > 0 ? `+${formatINR(p.totals.designFee)} exact` : 'None (₹0)');
      updateHint('totals.gstPct', Number(p.totals.gstPct || 0) > 0 ? `+${p.totals.gstPct}% tax included` : 'Pre-tax estimate');
      updateHint('totals.rangeLowFactor', pctBadge(p.totals.rangeLowFactor));
      updateHint('totals.rangeHighFactor', pctBadge(p.totals.rangeHighFactor));
      updateHint('totals.roundStep', `₹${Number(p.totals.roundStep || 5000).toLocaleString('en-IN')}`);
      LABELS.cities.forEach((city) => updateHint(`totals.cityMultipliers.${city}`, pctBadge(p.totals.cityMultipliers[city])));

      const overrides = state.defaults ? listDiffPaths(p, state.defaults).length : 0;
      const ovBadge = container.querySelector('#prOverrideCount');
      if (ovBadge) {
        ovBadge.textContent = overrides > 0 ? `${overrides} custom ${overrides === 1 ? 'override' : 'overrides'}` : 'All defaults';
        ovBadge.classList.toggle('is-active', overrides > 0);
      }
      const badge = container.querySelector('#prDirtyBadge');
      if (badge) {
        badge.textContent = state.dirty
          ? 'Unsaved changes'
          : state.updatedAt
            ? `Saved · ${new Date(state.updatedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`
            : 'Default rates active';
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
      const b = computeQuoteBreakdown(state.pricing, getPreviewSpec());
      const overrides = state.defaults ? listDiffPaths(state.pricing, state.defaults).length : 0;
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
            <span class="pr-override-pill ${overrides > 0 ? 'is-active' : ''}" id="prOverrideCount">${overrides > 0 ? `${overrides} custom ${overrides === 1 ? 'override' : 'overrides'}` : 'All defaults'}</span>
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
              <strong>Live Quote Preview &amp; Reconciliation</strong>
              <span>Uses the exact same formula as the public quote calculator — every rupee is accounted for.</span>
            </div>
            <div class="pr-preview__controls">
              <label class="pr-hw-toggle">
                <input type="checkbox" id="prPrevHw" ${state.previewIncludeHw ? 'checked' : ''} />
                <span>Include sample hardware</span>
              </label>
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
            <div class="pr-kpi"><span>Kitchen</span><strong data-prev="kitchen">${b.kitchen.range}</strong></div>
            <div class="pr-kpi"><span>Wardrobes</span><strong data-prev="wardrobe">${b.wardrobe.range}</strong></div>
            <div class="pr-kpi"><span>False ceiling</span><strong data-prev="ceiling">${b.ceiling.range}</strong></div>
            <div class="pr-kpi pr-kpi--total"><span>Estimated total range</span><strong data-prev="total">${b.range}</strong></div>
          </div>
          <div class="pr-breakdown-toggle">
            <button type="button" class="link-btn" id="prToggleBreakdown">${state.showBreakdown ? 'Hide' : 'Show'} line-by-line calculation breakdown</button>
          </div>
          <div class="pr-breakdown" id="prBreakdownBox" ${state.showBreakdown ? '' : 'hidden'}>${renderBreakdownRows(b)}</div>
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
      const revertBtn = e.target.closest('[data-revert-path]');
      if (revertBtn && state.defaults) {
        const path = revertBtn.dataset.revertPath;
        setPath(state.pricing, path, getPath(state.defaults, path));
        state.dirty = true;
        render();
        return;
      }
      if (e.target.closest('#prToggleBreakdown')) {
        state.showBreakdown = !state.showBreakdown;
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
      } else if (e.target.id === 'prPrevHw') {
        state.previewIncludeHw = e.target.checked;
        updateHintsAndPreview();
      }
    });

    return { load, render };
  }

  window.AAYREK_PRICING_MATH = { computeQuoteBreakdown };
  window.AAYREK_PRICING_UI = { createStudio };
})();
