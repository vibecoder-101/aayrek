/* Shared editor for the dashboard and standalone pricing page. */
(function () {
  'use strict';
  const math = window.AAYREK_QUOTE;
  const money = math.money;
  const esc = v => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  const set = (obj, path, value) => {
    const keys = path.split('.');
    const key = keys.pop();
    keys.reduce((o, k) => (o[k] = o[k] ?? {}), obj)[key] = value;
  };

  function computeQuoteBreakdown(p, spec = {}) {
    const { kitchen: k, wardrobe: w, totals } = p;
    const { pkgId = 'aarav', city = 'Hyderabad', kitchenCount = 1, wardrobeCount = 2,
      kitchenFeet = k.layoutSides.l.reduce((a, b) => a + b, 0), ceilingArea = 500,
      wardrobeHeightId = '7ft', wardrobeWidthId = '6ft', wardrobeDoorId = 'sliding',
      wardrobeFinishId = 'laminate', wardrobeBoardId = 'hdhmr', ceilingDesignId = 'cove', ceilingMaterialId,
      extras: specExtras, plan } = spec;
    const extras = (rates, hw = {}) => {
      if (Array.isArray(hw)) return hw.reduce((sum, id) => sum + Number(rates[id] || 0), 0);
      return Object.entries(hw).reduce((sum, [id, qty]) => sum + Number(rates[id] || 0) * Math.max(0, Number(qty || 0)), 0);
    };
    const items = [];
    if (kitchenCount) items.push({ id: 'kitchen', cost: math.kitchen(kitchenCount, kitchenFeet,
      k.ratePerFt, k.packageFactors[pkgId], extras(k.hardwarePrices, spec.kitchenHw || spec.kitchenHwIds)) });
    if (wardrobeCount) items.push({ id: 'wardrobe', cost: math.wardrobe(wardrobeCount,
      w.heightSqft[wardrobeHeightId], w.widthFt[wardrobeWidthId], w.finishRates[wardrobeFinishId],
      w.doorMultipliers[wardrobeDoorId], w.boardMultipliers[wardrobeBoardId],
      extras(w.hardwarePrices, spec.wardrobeHw || spec.wardrobeHwIds)) });
    if (ceilingArea) items.push({ id: 'ceiling', cost: math.ceiling(ceilingArea, p.ceiling.designRates[ceilingDesignId],
      ceilingMaterialId ? p.ceiling.materialMultipliers[ceilingMaterialId] : 1, extras(p.ceiling.hardwarePrices, spec.ceilingHw)) });

    /* Dynamic extra categories (computed with exact shared formula) */
    const extraMeta = {};
    const activePlan = plan || (window.AAYREK_PLAN && window.AAYREK_PLAN.current);
    const extraCats = (activePlan && Array.isArray(activePlan.extraCategories)) ? activePlan.extraCategories : [];
    if (specExtras && p.extras && extraCats.length) {
      extraCats.forEach(cat => {
        const ans = specExtras[cat.id];
        const slice = p.extras[cat.id];
        if (!ans || !slice || ans.enabled === false) return;
        const pkgSetup = activePlan.packages && activePlan.packages[pkgId] && activePlan.packages[pkgId].extras
          ? activePlan.packages[pkgId].extras[cat.id]
          : null;
        const pkgFactor = (slice.packageFactors && slice.packageFactors[pkgId] !== undefined)
          ? slice.packageFactors[pkgId]
          : 1;
        const res = math.computeExtraPart(cat, pkgSetup, slice, ans, pkgFactor);
        extraMeta[cat.id] = res;
        if (res.cost > 0 || ans.enabled === true) items.push({ id: cat.id, cost: res.cost });
      });
    }

    const result = math.calculate(items, totals, totals.cityMultipliers[city]);
    const lines = Object.fromEntries(result.parts.map(part => [part.id, part]));
    const empty = { cost: 0, base: 0, rangeLow: 0, rangeHigh: 0 };
    return { kitchen: empty, wardrobe: empty, ceiling: empty, extraMeta, ...result, ...lines };
  }

  function createStudio(container, { apiFetch, onToast, standalone }) {
    const { calculator: c, packages } = window.AAYREK_DATA;
    const plans = window.AAYREK_PLAN; // what each package offers (Admin -> Quotation Builder)
    const BUILTIN_TABS = { totals: 'Quote rules', kitchen: 'Kitchen', wardrobe: 'Wardrobe', ceiling: 'False ceiling' };
    const sample = {
      pkgId: 'aarav', city: 'Hyderabad', layout: 'l', kitchenCount: 1, wardrobeCount: 2,
      wardrobeHeightId: '7ft', wardrobeWidthId: '6ft', wardrobeDoorId: 'sliding', ceilingArea: 500,
      ceilingDesignId: 'cove', ceilingMaterialId: '', kitchenHw: {}, wardrobeHw: {}, ceilingHw: {},
      extras: {},
    };

    const extraCats = () => (plans.current && Array.isArray(plans.current.extraCategories)) ? plans.current.extraCategories : [];
    const extraCat = id => extraCats().find(cat => cat.id === id) || null;
    const getTabs = () => {
      const out = { ...BUILTIN_TABS };
      extraCats().forEach(cat => {
        if (p && p.extras && p.extras[cat.id]) out[cat.id] = cat.title || cat.id;
      });
      return out;
    };
    const offered = (part, kind) => plans.offered(plans.current, sample.pkgId, part, kind);
    const isOffered = part => {
      const pkg = plans.current.packages[sample.pkgId];
      if (pkg[part]) return Boolean(pkg[part].on);
      return Boolean(pkg.extras && pkg.extras[part] && pkg.extras[part].on);
    };
    const anyPackage = (part, kind, id) => packages.some(({ id: pkgId }) => {
      const setup = plans.current.packages[pkgId][part];
      return setup && setup.on && (id ? setup[kind].list.includes(id) : setup[kind].list.length > 0);
    });
    const anyPackageExtra = (catId, stepId, itemId) => packages.some(({ id: pkgId }) => {
      const ex = plans.current.packages[pkgId].extras && plans.current.packages[pkgId].extras[catId];
      if (!ex || !ex.on) return false;
      const ch = ex.choices && ex.choices[stepId];
      return Boolean(ch && Array.isArray(ch.list) && (itemId ? ch.list.includes(itemId) : ch.list.length > 0));
    });

    function defaultExtraAnswer(cat, pkgId) {
      const m = cat.measure || {};
      const ex = plans.current.packages[pkgId] && plans.current.packages[pkgId].extras && plans.current.packages[pkgId].extras[cat.id];
      const picks = {};
      const multi = {};
      (cat.steps || []).forEach(step => {
        if (step.type === 'size') return;
        const ch = (ex && ex.choices && ex.choices[step.id]) || {};
        if (step.type === 'multi') multi[step.id] = { ...(ch.qty || {}) };
        else picks[step.id] = ch.start || (ch.list && ch.list[0]) || '';
      });
      return {
        enabled: false,
        a: m.defaultA ?? 8,
        b: m.defaultB ?? 6,
        len: m.defaultQty ?? 6,
        qty: m.defaultQty ?? 1,
        count: m.defaultCount ?? 1,
        picks,
        multi,
      };
    }

    function syncSampleExtras() {
      const next = {};
      extraCats().forEach(cat => {
        const prev = sample.extras[cat.id];
        const base = defaultExtraAnswer(cat, sample.pkgId);
        if (!prev) {
          next[cat.id] = base;
        } else {
          const ex = plans.current.packages[sample.pkgId] && plans.current.packages[sample.pkgId].extras && plans.current.packages[sample.pkgId].extras[cat.id];
          const picks = { ...base.picks };
          Object.entries(prev.picks || {}).forEach(([sid, val]) => {
            const ch = ex && ex.choices && ex.choices[sid];
            if (!ch || !Array.isArray(ch.list) || ch.list.includes(val)) picks[sid] = val;
          });
          next[cat.id] = { ...base, ...prev, picks, multi: { ...base.multi, ...(prev.multi || {}) } };
        }
      });
      sample.extras = next;
      /* If all 3 built-ins are off in this package and an extra category is active, enable the first extra so sample isn't blank */
      const builtinsOff = !isOffered('kitchen') && !isOffered('wardrobe') && !isOffered('ceiling');
      if (builtinsOff) {
        const activeExtras = extraCats().filter(cat => isOffered(cat.id));
        if (activeExtras.length && !activeExtras.some(cat => sample.extras[cat.id] && sample.extras[cat.id].enabled)) {
          sample.extras[activeExtras[0].id].enabled = true;
        }
      }
    }

    /* The sample as this package can quote it: parts and items it does not offer are left out */
    function project() {
      const hw = part => Object.fromEntries(offered(part, 'hardware').map(h => [h.id, sample[part + 'Hw'][h.id] || 0]).filter(([, qty]) => qty));
      const projExtras = {};
      extraCats().forEach(cat => {
        if (isOffered(cat.id) && sample.extras[cat.id] && sample.extras[cat.id].enabled) {
          projExtras[cat.id] = sample.extras[cat.id];
        }
      });
      return {
        ...sample,
        kitchenCount: isOffered('kitchen') ? sample.kitchenCount : 0,
        wardrobeCount: isOffered('wardrobe') ? sample.wardrobeCount : 0,
        ceilingArea: isOffered('ceiling') ? sample.ceilingArea : 0,
        kitchenHw: hw('kitchen'),
        wardrobeHw: hw('wardrobe'),
        ceilingHw: hw('ceiling'),
        extras: projExtras,
        plan: plans.current,
      };
    }

    const find = selector => container.querySelector(selector);
    const byId = (list, id) => list.find(item => item.id === id);
    const labels = list => Object.fromEntries(list.map(item => [item.id, item.label || item.name]));
    const changes = new Set();
    let p, defaults, saved, updated, busy = false, tab = 'totals';
    let previewRecord;
    const percent = n => Number(((n - 1) * 100).toFixed(2));
    const factor = n => percent(n).toLocaleString('en-IN', { signDisplay: 'exceptZero' }) + '%';
    const display = (mode, n) => mode === 'below' ? -percent(n) : mode === 'adjust' ? percent(n) : n;
    const stored = (mode, n) => mode ? Number((1 + (mode === 'below' ? -n : n) / 100).toFixed(4)) : n;

    function field(path, label, unit, min, max, step = 1) {
      const mode = path === 'totals.rangeLowFactor' ? 'below' : unit === '×' ? 'adjust' : '';
      if (mode) {
        [min, max] = [display(mode, min), display(mode, max)].sort((a, b) => a - b);
        unit = '%';
        step = .01;
      }
      const value = display(mode, get(p, path));
      const base = display(mode, get(defaults, path));
      return `<div class="pr-row">
        <label for="rate-${esc(path)}">${esc(label)}<small id="note-${esc(path)}" data-note></small></label>
        <div class="pr-value"><input id="rate-${esc(path)}" data-mode="${mode}" data-pr-path="${esc(path)}" type="number" required
          value="${value}" min="${min}" max="${max}" step="${step}" aria-describedby="note-${esc(path)}" aria-label="${esc(label)} (${esc(unit)})"><span>${esc(unit)}</span></div>
        <button type="button" data-default="${esc(path)}" title="Restore default (${base} ${esc(unit)})" aria-label="Restore ${esc(label)} to ${base} ${esc(unit)}">↺</button>
      </div>`;
    }
    const group = (title, note, fields) => `<section class="panel pr-group"><h3>${title}</h3><p>${note}</p>${fields}</section>`;
    function rates(path, names, unit, min, max, step) {
      return Object.keys(get(p, path) || {}).map(id => field(path + '.' + id, names[id] || id, unit, min, max, step)).join('');
    }
    const perPart = { kitchen: ['Kitchen hardware', 'per kitchen'], wardrobe: ['Wardrobe hardware', 'per wardrobe'], ceiling: ['Ceiling fittings', 'for the home'] };
    const hardware = part => part !== 'kitchen' && !anyPackage(part, 'hardware') ? '' :
      group(perPart[part][0] + ' (per unit)', `Multiplied by the quantity each customer picks ${perPart[part][1]}. Enter 0 for no extra charge.`,
        c.hardwareOptions.filter(h => h.parts.includes(part)).map(h => field(`${part}.hardwarePrices.${h.id}`, h.label, '₹', 0, 500000)).join(''));
    const limits = (part, max) => field(part + '.minFt', 'Minimum side', 'ft', 1, 40) + field(part + '.maxFt', 'Maximum side', 'ft', 1, max);

    function extraEditor(cat) {
      const slice = p.extras && p.extras[cat.id];
      if (!slice) return group(esc(cat.title), 'No saved rate table for this category yet. Save the Quotation Builder first.', '');
      const m = cat.measure || {};
      const unit = m.unitLabel || 'unit';
      const baseGroup = group(
        `${esc(cat.title)} base rate &amp; limits`,
        `Base price per ${esc(unit)} before package adjustments and step choices. Measure limits clamp customer inputs.`,
        field(`extras.${cat.id}.baseRate`, `Base rate`, `₹/${unit}`, 0, 10000000, 1) +
        field(`extras.${cat.id}.minVal`, 'Minimum measurement', unit, 1, 10000, 1) +
        field(`extras.${cat.id}.maxVal`, 'Maximum measurement', unit, 1, 50000, 1)
      );
      const pkgGroup = group(
        'Package adjustments',
        'Positive % adds a premium; negative % reduces the base rate for that package.',
        packages.map(pkg => field(`extras.${cat.id}.packageFactors.${pkg.id}`, pkg.name, '×', .1, 10, .0001)).join('')
      );
      const stepGroups = (cat.steps || [])
        .filter(step => step && step.pricingMode && step.pricingMode !== 'none' && Array.isArray(step.items) && step.items.length)
        .map(step => {
          const sp = (slice.stepPrices && slice.stepPrices[step.id]) || {};
          const mode = step.pricingMode;
          const meta = mode === 'rate'
            ? { note: `Overrides the base rate per ${esc(unit)} when selected.`, unit: `₹/${unit}`, min: 0, max: 10000000, stepSize: 1 }
            : mode === 'multiplier'
              ? { note: 'Percentage adjustment applied on top of the rate. Use 0 for no change.', unit: '×', min: .01, max: 10, stepSize: .0001 }
              : mode === 'addon_per_unit'
                ? { note: `Added per ${esc(unit)} on top of the rate. Enter 0 for no extra charge.`, unit: `₹/${unit}`, min: 0, max: 10000000, stepSize: 1 }
                : { note: 'Flat add-on added per unit/run. Enter 0 for no extra charge.', unit: '₹', min: 0, max: 10000000, stepSize: 1 };
          const rows = step.items
            .filter(it => Object.prototype.hasOwnProperty.call(sp, it.id))
            .map(it => field(`extras.${cat.id}.stepPrices.${step.id}.${it.id}`, it.label, meta.unit, meta.min, meta.max, meta.stepSize))
            .join('');
          return rows ? group(esc(step.label), meta.note, rows) : '';
        })
        .join('');
      return baseGroup + pkgGroup + stepGroups;
    }

    function editor() {
      const activeExtra = extraCat(tab);
      if (activeExtra) return extraEditor(activeExtra);
      if (tab === 'totals') return group('Discount, GST &amp; handling fee',
        'GST applies to the discounted work. The handling fee is a percentage of the overall billing including GST.',
        field('totals.discountPct', 'Discount on work', '%', 0, 90, .0001) +
        field('totals.gstPct', 'GST on work', '%', 0, 50, .0001) +
        field('totals.handlingFeePct', 'Handling fee (of total incl. GST)', '%', 0, 100, .0001)) +
        group('Customer price range', 'Set how far each category can vary from its adjusted price. The handling fee percentage is applied to both ends.',
          field('totals.rangeLowFactor', 'Below adjusted price', '×', .5, 1, .0001) +
          field('totals.rangeHighFactor', 'Above adjusted price', '×', 1, 2, .0001) +
          field('totals.roundStep', 'Round each end to the nearest', '₹', 1, 100000)) +
        group('City adjustments', 'Applied before discounts. Enter 5 to add 5%, −5 to reduce by 5%, or 0 to keep the base price.',
          rates('totals.cityMultipliers', {}, '×', .25, 5, .0001));
      if (tab === 'kitchen') return group('Kitchen price per running foot', 'The total wall length sets the price. Finish and board choices are included.',
        field('kitchen.ratePerFt', 'Base rate', '₹/ft', 0, 500000)) +
        group('Package adjustments', 'Enter a positive percentage for a premium or a negative percentage for a reduction. The rate below each package includes the adjustment.',
          rates('kitchen.packageFactors', labels(packages), '×', .1, 10, .0001)) +
        hardware(tab) + group('Measurements', 'Default wall lengths must fit within the side limits. Customers can adjust them.',
          limits(tab, 60) + c.kitchen.layouts.map(l => p.kitchen.layoutSides[l.id].map((_, i) =>
            field('kitchen.layoutSides.' + l.id + '.' + i, l.label + ' · side ' + 'ABC'[i], 'ft', 1, 60)).join('')).join(''));
      if (tab === 'wardrobe') return group('Finish rates', 'Multiply the billable area by the finish rate, then apply the door and board adjustments.',
        rates('wardrobe.finishRates', labels(c.finishes), '₹/ft²', 0, 100000)) +
        group('Door adjustments', 'Enter the percentage added to the finish price. Use 0 for no change.',
          rates('wardrobe.doorMultipliers', labels(c.wardrobeTypes), '×', .1, 10, .0001)) +
        group('Board adjustments', 'This percentage applies after the door adjustment. Negative values reduce the price.',
          rates('wardrobe.boardMultipliers', labels(c.coreMaterials), '×', .1, 10, .0001)) +
        group('Area by height', 'Billable area for a 6 ft wide wardrobe. Other widths scale this area proportionally.',
          rates('wardrobe.heightSqft', labels(c.wardrobeHeights), 'ft²', 1, 500, .0001)) +
        group('Width options', 'Customers see these widths in the calculator.',
          rates('wardrobe.widthFt', Object.fromEntries(c.wardrobeWidths.map(w => [w.id, w.note || 'Added width'])), 'ft', 1, 30, .0001)) +
        hardware(tab);
      return group('Ceiling design rates', 'Multiply the combined area of the selected rooms by the design rate.',
        c.ceilingDesigns.map(d => field('ceiling.designRates.' + d.id, d.label, '₹/ft²', 0, 50000)).join('')) +
        (anyPackage('ceiling', 'materials') ? group('Material adjustments', 'Percentage added to the design rate. Use 0 for no change.',
          c.ceilingMaterials.map(m => field('ceiling.materialMultipliers.' + m.id, m.label, '×', .1, 10, .0001)).join('')) : '') +
        hardware(tab) +
        group('Room dimensions', 'Limits for each room’s length and width.', limits(tab, 80));
    }

    function select(key, title, choices) {
      if (!(sample[key] in choices)) sample[key] = Object.keys(choices)[0] || '';
      return `<label>${esc(title)}<select data-sample="${esc(key)}">${Object.entries(choices).map(([id, name]) =>
        `<option value="${esc(id)}" ${sample[key] === id ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
    }

    function extraOptions(cat) {
      if (!isOffered(cat.id)) {
        return `<fieldset><legend>${esc(cat.title)}</legend><p>This package does not offer this quote.</p></fieldset>`;
      }
      const ans = sample.extras[cat.id] || defaultExtraAnswer(cat, sample.pkgId);
      sample.extras[cat.id] = ans;
      const m = cat.measure || {};
      const unit = m.unitLabel || 'unit';
      let measureInputs = '';
      if (m.model === 'area_sqft') {
        measureInputs = `
          <label>Width / Length (ft)<input type="number" min="0" max="500" step="0.5" data-extra-sample="${esc(cat.id)}/a" value="${ans.a}"></label>
          <label>Height / Depth (ft)<input type="number" min="0" max="500" step="0.5" data-extra-sample="${esc(cat.id)}/b" value="${ans.b}"></label>`;
      } else if (m.model === 'linear_ft') {
        measureInputs = `<label>Length (${esc(unit)})<input type="number" min="0" max="500" step="0.5" data-extra-sample="${esc(cat.id)}/len" value="${ans.len}"></label>`;
      } else if (m.model === 'unit_count') {
        measureInputs = `<label>${esc(m.qtyLabel || 'Quantity')} (${esc(unit)})<input type="number" min="0" max="200" step="1" data-extra-sample="${esc(cat.id)}/qty" value="${ans.qty}"></label>`;
      }
      if (m.allowCount) {
        measureInputs += `<label>${esc(m.qtyLabel || 'Count')}<input type="number" min="1" max="${m.countMax || 20}" step="1" data-extra-sample="${esc(cat.id)}/count" value="${ans.count}"></label>`;
      }

      const pickSelects = [];
      const multiBlocks = [];
      (cat.steps || []).forEach(step => {
        if (step.type === 'size') return;
        const offeredItems = plans.offeredExtra(plans.current, sample.pkgId, cat.id, step.id);
        if (!offeredItems.length) return;
        if (step.type === 'multi') {
          const maxQty = Math.max(1, Number(step.maxQty) || 20);
          multiBlocks.push(`<details><summary>${esc(step.label)}</summary><div class="pr-options">${offeredItems.map(it =>
            `<label>${esc(it.label)}<input type="number" min="0" max="${maxQty}" step="1" data-extra-hw="${esc(cat.id)}/${esc(step.id)}/${esc(it.id)}" value="${(ans.multi[step.id] && ans.multi[step.id][it.id]) || 0}"></label>`).join('')}</div></details>`);
        } else {
          const cur = offeredItems.some(it => it.id === ans.picks[step.id]) ? ans.picks[step.id] : offeredItems[0].id;
          ans.picks[step.id] = cur;
          pickSelects.push(`<label>${esc(step.label)}<select data-extra-pick="${esc(cat.id)}/${esc(step.id)}">${offeredItems.map(it =>
            `<option value="${esc(it.id)}" ${cur === it.id ? 'selected' : ''}>${esc(it.label)}</option>`).join('')}</select></label>`);
        }
      });

      return `<fieldset>
        <legend>${esc(cat.title)}</legend>
        <label class="toggle-inline" style="margin:.35rem 0 .6rem;"><input type="checkbox" data-extra-enable="${esc(cat.id)}" ${ans.enabled ? 'checked' : ''} /><span>Include ${esc(cat.title)} in sample</span></label>
        <div class="pr-options" ${ans.enabled ? '' : 'hidden'}>${measureInputs}${pickSelects.join('')}</div>
        ${ans.enabled ? multiBlocks.join('') : ''}
      </fieldset>`;
    }

    function options() {
      const count = (key, title, max) => `<label>${title}<input type="number" min="0" max="${max}" required data-sample="${key}" value="${sample[key]}"></label>`;
      const finish = select('wardrobeFinishId', 'Finish', labels(offered('wardrobe', 'finishes').map(f => byId(c.finishes, f.id)).filter(Boolean)));
      const boards = plans.boardsFor(plans.current, sample.pkgId, 'wardrobe', byId(c.finishes, sample.wardrobeFinishId));
      const extras = (part, title) => {
        const items = offered(part, 'hardware');
        return items.length ? `<details><summary>${title}</summary><div class="pr-options">${items.map(h =>
          `<label>${esc(h.label)}<input type="number" min="0" max="${plans.HARDWARE_MAX[part]}" required step="1" data-hw-part="${part}" data-hw-qty="${h.id}" value="${sample[part + 'Hw'][h.id] || 0}"></label>`).join('')}</div></details>` : '';
      };
      const section = (part, title, fields) => isOffered(part) ? `<fieldset><legend>${title}</legend>${fields()}</fieldset>`
        : `<fieldset><legend>${title}</legend><p>This package does not offer this quote.</p></fieldset>`;
      const builtinHtml = section('kitchen', 'Kitchen', () => `<div class="pr-options">
        ${count('kitchenCount', 'Kitchens', 20)}${select('layout', 'Layout', labels(offered('kitchen', 'layouts')))}
        </div>${extras('kitchen', 'Hardware per kitchen')}`) +
        section('wardrobe', 'Wardrobes', () => `<div class="pr-options">
        ${count('wardrobeCount', 'Wardrobes', 100)}${select('wardrobeDoorId', 'Doors', labels(offered('wardrobe', 'doors')))}
        ${select('wardrobeHeightId', 'Height', labels(offered('wardrobe', 'heights')))}
        ${select('wardrobeWidthId', 'Width', Object.fromEntries(offered('wardrobe', 'widths').map(({ id }) => [id, p.wardrobe.widthFt[id] + ' ft'])))}
        ${finish}${select('wardrobeBoardId', 'Board', labels(boards))}</div>${extras('wardrobe', 'Hardware per wardrobe')}`) +
        section('ceiling', 'False ceiling', () => `<div class="pr-options">
        ${count('ceilingArea', 'Combined area (ft²)', 100000)}${select('ceilingDesignId', 'Design', labels(offered('ceiling', 'designs')))}
        ${offered('ceiling', 'materials').length ? select('ceilingMaterialId', 'Material', labels(offered('ceiling', 'materials'))) : ((sample.ceilingMaterialId = ''), '')}
        </div>${extras('ceiling', 'Fittings for the home')}`);
      const dynamicHtml = extraCats()
        .filter(cat => p && p.extras && p.extras[cat.id])
        .map(cat => extraOptions(cat))
        .join('');
      return builtinHtml + dynamicHtml;
    }

    function sampleQuote(prices) {
      const spec = project();
      const sides = prices.kitchen.layoutSides[spec.layout] || [];
      return computeQuoteBreakdown(prices, { ...spec, kitchenFeet: sides.reduce((a, b) => a + b, 0) });
    }

    function preview() {
      const out = find('#prQuote');
      const tabsMap = getTabs();
      previewRecord = null;
      find('#prPdf').disabled = true;
      const invalid = find('input:invalid');
      const b = sampleQuote(p);
      const t = p.totals;
      const cityFactor = t.cityMultipliers[sample.city];
      const base = b.parts.reduce((sum, item) => sum + item.base, 0);
      const local = base * cityFactor;
      const discount = local * t.discountPct / 100;
      const tax = (local - discount) * t.gstPct / 100;
      const example = b.parts[0];
      const hints = {
        'totals.discountPct': !t.discountPct ? 'No discount on the sample project' : `${money(discount)} off ${money(local)} of work in ${sample.city}`,
        'totals.gstPct': !t.gstPct ? 'No GST added' : `${money(tax)} tax in the sample before range rounding`,
        'totals.handlingFeePct': !t.handlingFeePct ? 'No handling fee added' : `${money(b.fee)} exact (${t.handlingFeePct}% of ${money(local - discount + tax)} incl. GST)`,
      };
      if (example) {
        const round = amount => money(Math.round(amount / t.roundStep) * t.roundStep);
        const label = (tabsMap[example.id] || example.id) + ' example';
        hints['totals.rangeLowFactor'] = `${label} · ${money(example.cost)} → ${round(example.cost * t.rangeLowFactor)}`;
        hints['totals.rangeHighFactor'] = `${label} · ${money(example.cost)} → ${round(example.cost * t.rangeHighFactor)}`;
        hints['totals.roundStep'] = `${label} · ${money(example.rangeLow)} to ${money(example.rangeHigh)}`;
      }
      if (invalid || !example) {
        out.textContent = invalid ? 'Correct the highlighted values to see the estimate.' : 'Edit the sample and add at least one category.';
        if (find('#prCustom').open) find('#prSampleAmount').textContent = out.textContent;
        return {};
      }
      const w = p.wardrobe;
      const spec = project();
      const name = (list, id) => (byId(list, id) || { label: '' }).label;
      const feet = (p.kitchen.layoutSides[sample.layout] || []).reduce((a, b) => a + b, 0);
      const width = w.widthFt[sample.wardrobeWidthId];
      const area = w.heightSqft[sample.wardrobeHeightId] * width / 6;
      const fittings = part => Object.entries(spec[part + 'Hw']).map(([id, qty]) =>
        `${name(c.hardwareOptions, id)} × ${qty} (${money(p[part].hardwarePrices[id] * qty)})`);
      const [hardware, wardrobeFittings, ceilingFittings] = ['kitchen', 'wardrobe', 'ceiling'].map(fittings);
      const material = sample.ceilingMaterialId && name(c.ceilingMaterials, sample.ceilingMaterialId);
      const dimensions = {
        kitchen: `${sample.kitchenCount} × ${feet} ft · ${name(c.kitchen.layouts, sample.layout)}${hardware.length ? ' + hardware' : ''}`,
        wardrobe: `${sample.wardrobeCount} × ${width} ft wide · ${name(c.finishes, sample.wardrobeFinishId)}${wardrobeFittings.length ? ' + hardware' : ''}`,
        ceiling: `${sample.ceilingArea} ft² · ${name(c.ceilingDesigns, sample.ceilingDesignId)}${material ? ` · ${material}` : ''}${ceilingFittings.length ? ' + fittings' : ''}`,
      };
      const descriptions = {
        kitchen: [dimensions.kitchen, ...hardware].join(', '),
        wardrobe: [dimensions.wardrobe, name(c.wardrobeHeights, sample.wardrobeHeightId) + ' tall',
          name(c.wardrobeTypes, sample.wardrobeDoorId), name(c.coreMaterials, sample.wardrobeBoardId), ...wardrobeFittings].join(', '),
        ceiling: [dimensions.ceiling, ...ceilingFittings].join(', '),
      };
      const calculations = {
        kitchen: `${sample.kitchenCount} × ${feet} ft at ${money(p.kitchen.ratePerFt * p.kitchen.packageFactors[sample.pkgId])}/ft${hardware.length ? ' plus hardware per kitchen' : ''}`,
        wardrobe: `${sample.wardrobeCount} × ${Number(area.toFixed(2))} ft² at ${money(w.finishRates[sample.wardrobeFinishId])}/ft² · doors ${factor(w.doorMultipliers[sample.wardrobeDoorId])} · board ${factor(w.boardMultipliers[sample.wardrobeBoardId])}${wardrobeFittings.length ? ' plus hardware per wardrobe' : ''}`,
        ceiling: `${sample.ceilingArea} ft² at ${money(p.ceiling.designRates[sample.ceilingDesignId])}/ft²${material ? ` · material ${factor(p.ceiling.materialMultipliers[sample.ceilingMaterialId])}` : ''}${ceilingFittings.length ? ' plus fittings' : ''}`,
      };

      /* Add descriptions & formulas for enabled dynamic categories */
      Object.entries(b.extraMeta || {}).forEach(([catId, meta]) => {
        const cat = extraCat(catId);
        const unit = (cat && cat.measure && cat.measure.unitLabel) || 'unit';
        dimensions[catId] = meta.text || `${meta.measureUnits} ${unit}`;
        descriptions[catId] = meta.text || dimensions[catId];
        const pf = (p.extras[catId] && p.extras[catId].packageFactors && p.extras[catId].packageFactors[sample.pkgId]) || 1;
        calculations[catId] = `${meta.count > 1 ? meta.count + ' × ' : ''}${Number(meta.measureUnits.toFixed(2))} ${unit} at ${money(meta.effectiveRate * pf * meta.multiplier)}/${unit}${meta.unitAddons ? ` + ${money(meta.unitAddons)}/${unit}` : ''}${meta.flatAddons ? ` + ${money(meta.flatAddons)} flat` : ''}`;
      });

      const estimate = math.estimate(b, t, cityFactor);
      previewRecord = {
        ...estimate, sample: true, quoteId: changes.size ? 'DRAFT' : 'SAMPLE',
        dateLabel: new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' }),
        city: sample.city, packageName: byId(packages, sample.pkgId).name,
        parts: estimate.parts.map(part => ({ ...part, title: tabsMap[part.id] || part.id, text: descriptions[part.id] || '' })),
      };
      find('#prPdf').disabled = false;
      find('#prSampleAmount').textContent = estimate.estimateRange;
      const previous = sampleQuote(saved);
      const same = b.totalLow === previous.totalLow && b.totalHigh === previous.totalHigh;
      const comparison = same ? 'No change to this sample range' : 'Saved rates · ' + math.range(previous.totalLow, previous.totalHigh);
      const row = (label, low, high) => `<tr><th scope="row">${label}</th><td>${money(low)}</td><td>${money(high)}</td></tr>`;
      const line = (label, n) => `<div><span>${label}</span><b>${money(n)}</b></div>`;
      out.innerHTML = `<div class="pr-total">
        <span>${changes.size ? 'Draft estimate' : 'Customer estimate'}</span>
        <strong>${estimate.estimateRange}</strong>
        ${changes.size ? `<small>${comparison}</small>` : ''}
        </div>
        <table><thead><tr><th>Included work</th><th>Low</th><th>High</th></tr></thead>
        <tbody>${b.parts.map(part => row(`${esc(tabsMap[part.id] || part.id)}<small>${esc(dimensions[part.id] || '')}</small>`, part.rangeLow, part.rangeHigh)).join('')}
        ${b.fee ? row(`Handling fee (${t.handlingFeePct}%)<small>Of billing incl. GST</small>`, b.feeLow, b.feeHigh) : ''}</tbody></table>
        <p>${[cityFactor !== 1 && 'City ' + factor(cityFactor), t.discountPct && t.discountPct + '% discount',
          t.gstPct ? t.gstPct + '% GST included' : 'No GST added', !b.fee && 'No handling fee'].filter(Boolean).join(' · ')}</p>
        <details ${out.querySelector('details[open]') ? 'open' : ''}><summary>How the estimate is calculated</summary>
          <div class="pr-audit">
            ${b.parts.map(part => line(esc(tabsMap[part.id] || part.id) + `<small>${esc(calculations[part.id] || '')}</small>`, part.base)).join('')}
            ${line('Base subtotal', base)}
            ${line('City adjustment (' + factor(cityFactor) + ')', local - base)}
            ${line('Discount', -discount)}
            ${line('GST', tax)}
            ${line(`Handling fee (${t.handlingFeePct}% of incl. GST total)`, b.fee)}
            ${line('Lead value', b.exactGrand)}
          </div>
          <p>Lead value includes each adjusted category plus ${t.handlingFeePct}% handling fee on the billing including GST, rounded to rupees. The customer sees a range from ${display('below', t.rangeLowFactor)}% below to ${percent(t.rangeHighFactor)}% above each category, rounded to ${money(t.roundStep)}, plus ${t.handlingFeePct}% handling fee on both ends.</p>
        </details>`;
      return hints;
    }

    function refresh() {
      if (tab === 'kitchen' || tab === 'ceiling') {
        const lim = p[tab];
        const maxEl = find('[data-pr-path="' + tab + '.maxFt"]');
        if (maxEl) maxEl.min = lim.minFt;
        container.querySelectorAll('[data-pr-path^="kitchen.layoutSides."]').forEach(input => {
          input.min = lim.minFt;
          input.max = lim.maxFt;
        });
      }
      if (extraCat(tab) && p.extras && p.extras[tab]) {
        const maxEl = find('[data-pr-path="extras.' + tab + '.maxVal"]');
        if (maxEl) maxEl.min = p.extras[tab].minVal;
      }
      const invalid = find('.pr-editor input:invalid');
      find('#prSaveBtn').disabled = busy || !changes.size || !!invalid;
      find('#prStatus').textContent = invalid ? 'Check highlighted rates' : changes.size
        ? changes.size + ' unsaved ' + (changes.size === 1 ? 'change' : 'changes')
        : updated ? 'Saved ' + new Date(updated).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Default rates';
      find('#prStatus').classList.toggle('pending', !!changes.size || !!invalid);
      const examples = preview();
      const used = project();
      const selected = new Set([
        'totals.cityMultipliers.' + sample.city,
        used.kitchenCount && 'kitchen.packageFactors.' + sample.pkgId,
        used.ceilingArea && 'ceiling.designRates.' + sample.ceilingDesignId,
        used.ceilingArea && sample.ceilingMaterialId && 'ceiling.materialMultipliers.' + sample.ceilingMaterialId,
        ...(used.wardrobeCount ? [
          'wardrobe.finishRates.' + sample.wardrobeFinishId,
          'wardrobe.doorMultipliers.' + sample.wardrobeDoorId,
          'wardrobe.boardMultipliers.' + sample.wardrobeBoardId,
          'wardrobe.heightSqft.' + sample.wardrobeHeightId,
          'wardrobe.widthFt.' + sample.wardrobeWidthId,
        ] : []),
      ]);
      Object.entries(used.extras || {}).forEach(([catId, ans]) => {
        selected.add(`extras.${catId}.packageFactors.${sample.pkgId}`);
        selected.add(`extras.${catId}.baseRate`);
        Object.entries(ans.picks || {}).forEach(([sid, iid]) => selected.add(`extras.${catId}.stepPrices.${sid}.${iid}`));
        Object.entries(ans.multi || {}).forEach(([sid, map]) => {
          Object.entries(map || {}).forEach(([iid, qty]) => {
            if (qty > 0) selected.add(`extras.${catId}.stepPrices.${sid}.${iid}`);
          });
        });
      });

      container.querySelectorAll('[data-pr-path]').forEach(input => {
        const path = input.dataset.prPath;
        const row = input.closest('.pr-row');
        const value = get(p, path);
        const base = get(defaults, path);
        const hints = [];
        if (selected.has(path)) hints.push('In sample');
        if (examples[path]) hints.push(examples[path]);
        if (path.startsWith('wardrobe.finishRates.') && isOffered('wardrobe')) {
          const area = p.wardrobe.heightSqft[sample.wardrobeHeightId] * p.wardrobe.widthFt[sample.wardrobeWidthId] / 6;
          hints.push(money(value * area) + ' for ' + Number(area.toFixed(2)) + ' ft² before adjustments');
        }
        if (path.startsWith('totals.cityMultipliers')) hints.push(money(100000 * value) + ' per ₹1,00,000 of work');
        if (path.startsWith('ceiling.designRates')) hints.push(money(value * sample.ceilingArea) + ' for ' + sample.ceilingArea + ' ft²');
        const parts = path.split('.');
        if (parts[0] === 'extras') {
          const [, catId, fieldKey, sid, iid] = parts;
          if (fieldKey === 'stepPrices' && sid && iid && !anyPackageExtra(catId, sid, iid)) {
            hints.push('Unavailable in current packages');
          }
          if (fieldKey === 'packageFactors' && p.extras[catId]) {
            const cat = extraCat(catId);
            const unit = (cat && cat.measure && cat.measure.unitLabel) || 'unit';
            hints.push(money(p.extras[catId].baseRate * value) + '/' + unit);
          }
        } else {
          const [part, list, id] = parts;
          if (list === 'hardwarePrices') {
            const qty = { kitchen: used.kitchenCount, wardrobe: used.wardrobeCount, ceiling: used.ceilingArea }[part] && used[part + 'Hw'][id];
            hints.push(!anyPackage(part, 'hardware', id) ? 'Unavailable in current packages'
              : qty ? `In sample · ${qty} ${perPart[part][1]} · ${money(qty * value)}` : 'Not selected in sample');
          }
          if (path.startsWith('kitchen.packageFactors')) hints.push(money(p.kitchen.ratePerFt * value) + '/ft');
          const kind = { boardMultipliers: 'boards', finishRates: 'finishes', doorMultipliers: 'doors', heightSqft: 'heights', widthFt: 'widths',
            designRates: 'designs', materialMultipliers: 'materials' }[list];
          if (kind && !anyPackage(part, kind, id)) hints.push('Unavailable in current packages');
        }
        if (changes.has(path)) hints.push('Saved ' + display(input.dataset.mode, get(saved, path)) + ' ' + row.querySelector('.pr-value span').textContent);
        row.querySelector('[data-note]').textContent = input.validity.valid ? hints.join(' · ') : input.validationMessage;
        row.querySelector('button').disabled = value === base && input.validity.valid;
        row.classList.toggle('edited', changes.has(path));
        row.classList.toggle('in-sample', hints[0]?.startsWith('In sample') && input.validity.valid);
      });
    }

    let priorSample;
    function render() {
      const tabsMap = getTabs();
      if (!(tab in tabsMap)) tab = 'totals';
      container.innerHTML = `<div class="pr-toolbar"><span id="prStatus" role="status"></span>
        <div>${standalone ? '' : '<a href="/admin/pricing.html" target="_blank" rel="noopener" class="link-btn">Full page ↗</a>'}
        <button class="btn btn--ghost" id="prResetBtn">Restore defaults</button>
        <button class="btn btn--primary" id="prSaveBtn">Save rates</button></div></div>
        <div class="pr-work">
          <div class="pr-editor">
            <nav aria-label="Rate categories">${Object.entries(tabsMap).map(([key, title]) =>
              `<button data-pr-tab="${esc(key)}" aria-pressed="${tab === key}">${esc(title)}</button>`).join('')}</nav>
            ${editor()}
          </div>
          <aside class="panel pr-preview">
            <div class="pr-heading"><h3>Sample quote</h3><button class="link-btn" id="prEdit">Edit project</button></div>
            <div class="pr-options">${select('pkgId', 'Package', labels(packages))}
              ${select('city', 'City', Object.fromEntries(Object.keys(p.totals.cityMultipliers).map(name => [name, name])))}</div>
            <div id="prQuote" aria-live="polite"></div>
            <button class="btn btn--ghost btn--full" id="prPdf">Download sample PDF ↓</button>
            <dialog id="prCustom" aria-labelledby="prCustomTitle">
              <div class="pr-dialog-body">
                <h3 id="prCustomTitle">Edit sample project</h3>
                <p>These choices only affect the preview. Set a quantity or area to 0 (or uncheck an added category) to exclude it. Kitchen lengths use your layout defaults.</p>
                <div id="prChoices">${options()}</div>
              </div>
              <div class="pr-dialog-actions">
                <strong id="prSampleAmount" aria-live="polite"></strong>
                <button class="btn btn--ghost" id="prCancel">Cancel</button>
                <button class="btn btn--primary" id="prApply">Apply sample</button>
              </div>
            </dialog>
          </aside>
        </div>`;
      find('#prCustom').addEventListener('cancel', e => {
        e.preventDefault();
        closeSample(false);
      });
      refresh();
    }

    function closeSample(apply) {
      if (apply && find('#prCustom input:invalid')) {
        find('#prCustom input:invalid').reportValidity();
        return;
      }
      if (!apply) Object.assign(sample, priorSample);
      find('#prCustom').close();
      find('#prChoices').innerHTML = options();
      refresh();
      find('#prEdit').focus({ preventScroll: true });
    }

    async function exportSample(button) {
      if (!previewRecord) return;
      button.disabled = true;
      button.textContent = 'Preparing PDF…';
      try {
        await window.AAYREK_PDF.download(previewRecord, {});
      } catch {
        onToast('Could not create the sample PDF. Please try again.');
      } finally {
        button.textContent = 'Download sample PDF ↓';
        button.disabled = !previewRecord;
      }
    }

    async function request(action) {
      if (busy || (action === 'load' && changes.size)) return;
      busy = true;
      container.inert = true;
      try {
        let data;
        if (action === 'load') {
          const [pricingData, planData] = await Promise.all([
            apiFetch('/api/admin/pricing'),
            apiFetch('/api/admin/quote-plan').catch(() => null),
          ]);
          data = pricingData;
          plans.apply((planData && planData.plan) ?? data.plan ?? null);
        } else {
          data = await apiFetch('/api/admin/pricing', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pricing: p }),
          });
          plans.apply(data.plan);
        }
        saved = data.pricing;
        p = JSON.parse(JSON.stringify(saved));
        defaults = data.defaults;
        updated = data.updated_at;
        changes.clear();
        syncSampleExtras();
        if (action !== 'load') onToast('Prices saved for new calculator sessions');
      } catch (err) {
        onToast(err.message || 'Could not update pricing');
      } finally {
        busy = false;
        container.inert = false;
        if (p) render();
        else container.innerHTML = '<button class="btn btn--ghost" id="prRetry">Retry loading rates</button>';
      }
    }

    function edit(input) {
      const path = input.dataset.prPath;
      if (Number.isFinite(input.valueAsNumber)) set(p, path, stored(input.dataset.mode, input.valueAsNumber));
      if (Number.isFinite(input.valueAsNumber) && get(saved, path) === get(p, path)) changes.delete(path);
      else changes.add(path);
      if (path.startsWith('wardrobe.widthFt.') && input.validity.valid) {
        const option = find('[data-sample="wardrobeWidthId"] option[value="' + path.split('.').pop() + '"]');
        if (option) option.textContent = input.value + ' ft';
      }
      refresh();
    }

    container.addEventListener('input', ({ target }) => {
      if (target.dataset.prPath) edit(target);
      if (target.dataset.hwQty) {
        if (target.validity.valid) sample[target.dataset.hwPart + 'Hw'][target.dataset.hwQty] = Math.max(0, Math.round(target.valueAsNumber || 0));
        preview();
      }
      if (target.dataset.extraHw) {
        const [catId, stepId, itemId] = target.dataset.extraHw.split('/');
        if (sample.extras[catId] && target.validity.valid) {
          sample.extras[catId].multi[stepId] = sample.extras[catId].multi[stepId] || {};
          sample.extras[catId].multi[stepId][itemId] = Math.max(0, Math.round(target.valueAsNumber || 0));
        }
        preview();
      }
      if (target.dataset.extraSample) {
        const [catId, fieldKey] = target.dataset.extraSample.split('/');
        if (sample.extras[catId] && target.validity.valid) {
          sample.extras[catId][fieldKey] = Math.max(0, target.valueAsNumber || 0);
        }
        preview();
      }
      if (target.type === 'number' && target.dataset.sample) {
        if (target.validity.valid) sample[target.dataset.sample] = target.valueAsNumber;
        preview();
      }
    });

    container.addEventListener('change', ({ target }) => {
      if (target.dataset.extraEnable) {
        const catId = target.dataset.extraEnable;
        if (sample.extras[catId]) sample.extras[catId].enabled = target.checked;
        const open = [...container.querySelectorAll('#prChoices details[open] summary')].map(s => s.textContent);
        find('#prChoices').innerHTML = options();
        container.querySelectorAll('#prChoices details').forEach(d => (d.open = open.includes(d.querySelector('summary').textContent)));
        find(`[data-extra-enable="${catId}"]`)?.focus({ preventScroll: true });
        refresh();
        return;
      }
      if (target.dataset.extraPick) {
        const [catId, stepId] = target.dataset.extraPick.split('/');
        if (sample.extras[catId]) sample.extras[catId].picks[stepId] = target.value;
        refresh();
        return;
      }
      if (target.matches('select[data-sample]')) {
        const invalid = find('input:invalid');
        if (invalid) {
          target.value = sample[target.dataset.sample];
          invalid.reportValidity();
          return;
        }
        sample[target.dataset.sample] = target.value;
        if (target.dataset.sample === 'pkgId') syncSampleExtras();
        if (['pkgId', 'wardrobeFinishId'].includes(target.dataset.sample)) {
          const open = [...container.querySelectorAll('#prChoices details[open] summary')].map(s => s.textContent);
          find('#prChoices').innerHTML = options();
          container.querySelectorAll('#prChoices details').forEach(d => (d.open = open.includes(d.querySelector('summary').textContent)));
          find('[data-sample="' + target.dataset.sample + '"]').focus({ preventScroll: true });
        }
        refresh();
      }
    });

    container.addEventListener('click', ({ target }) => {
      if (target.id === 'prRetry') request('load');
      if (target.id === 'prPdf') exportSample(target);
      if (target.id === 'prEdit') {
        const invalid = find('.pr-editor input:invalid');
        if (invalid) return invalid.reportValidity();
        priorSample = JSON.parse(JSON.stringify(sample));
        find('#prCustom').showModal();
      }
      if (target.id === 'prCancel') closeSample(false);
      if (target.id === 'prApply') closeSample(true);
      if (target.id === 'prResetBtn' && confirm('Replace all draft rates with defaults? Review them before saving.')) {
        p = JSON.parse(JSON.stringify(defaults));
        changes.clear();
        function compare(obj, path) {
          if (typeof obj === 'number') {
            if (get(saved, path) !== obj) changes.add(path);
            return;
          }
          for (const [key, value] of Object.entries(obj)) compare(value, path ? path + '.' + key : key);
        }
        compare(p, '');
        render();
      }
      if (target.id === 'prSaveBtn') request('save');
      if (target.dataset.default) {
        const input = target.closest('.pr-row').querySelector('input');
        input.value = display(input.dataset.mode, get(defaults, target.dataset.default));
        edit(input);
      }
      if (target.dataset.prTab) {
        const invalid = find('input:invalid');
        if (invalid) return invalid.reportValidity();
        tab = target.dataset.prTab;
        render();
        find('[data-pr-tab="' + tab + '"]').focus({ preventScroll: true });
      }
    });

    window.addEventListener('beforeunload', e => {
      if (changes.size) { e.preventDefault(); e.returnValue = ''; }
    });

    return {
      load: () => request('load'),
      follow(data) {
        if (!p) return;
        const has = path => typeof path.split('.').reduce((o, k) => (o ? o[k] : undefined), data.pricing) === 'number';
        const mine = [...changes].filter(has).map(path => [path, get(p, path)]);
        plans.apply(data.plan);
        ({ pricing: saved, defaults } = data);
        p = JSON.parse(JSON.stringify(saved));
        changes.clear();
        mine.forEach(([path, value]) => {
          set(p, path, value);
          if (get(saved, path) !== value) changes.add(path);
        });
        syncSampleExtras();
        if (!(tab in getTabs())) tab = 'totals';
        render();
      },
      discard() {
        changes.clear();
        p = null;
        container.replaceChildren();
      },
    };
  }

  window.AAYREK_PRICING_MATH = { computeQuoteBreakdown };
  window.AAYREK_PRICING_UI = { createStudio };
})();
