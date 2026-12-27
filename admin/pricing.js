/* Shared editor for the dashboard and standalone pricing page. */
(function () {
  'use strict';
  const math = window.AAYREK_QUOTE;
  const money = math.money;
  const esc = v => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  const get = (obj, path) => path.split('.').reduce((o, k) => o[k], obj);
  const set = (obj, path, value) => {
    const keys = path.split('.');
    const key = keys.pop();
    keys.reduce((o, k) => o[k], obj)[key] = value;
  };

  function computeQuoteBreakdown(p, spec = {}) {
    const { kitchen: k, wardrobe: w, totals } = p;
    const { pkgId = 'aarav', city = 'Hyderabad', kitchenCount = 1, wardrobeCount = 2,
      kitchenFeet = k.layoutSides.l.reduce((a,b) => a + b, 0), ceilingArea = 500,
      wardrobeHeightId = '7ft', wardrobeWidthId = '6ft', wardrobeDoorId = 'sliding',
      wardrobeFinishId = 'laminate', wardrobeBoardId = 'hdhmr', ceilingDesignId = 'cove', ceilingMaterialId } = spec;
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
    const result = math.calculate(items, totals, totals.cityMultipliers[city]);
    const lines = Object.fromEntries(result.parts.map(part => [part.id, part]));
    const empty = {cost: 0, base: 0, rangeLow: 0, rangeHigh: 0};
    return { kitchen: empty, wardrobe: empty, ceiling: empty, ...result, ...lines };
  }

  function createStudio(container, { apiFetch, onToast, standalone }) {
    const { calculator: c, packages } = window.AAYREK_DATA;
    const plans = window.AAYREK_PLAN; // what each package offers (Admin -> Quotation Builder)
    const tabs = { totals: 'Quote rules', kitchen: 'Kitchen', wardrobe: 'Wardrobe', ceiling: 'False ceiling' };
    const sample = { pkgId: 'aarav', city: 'Hyderabad', layout: 'l', kitchenCount: 1, wardrobeCount: 2,
      wardrobeHeightId: '7ft', wardrobeWidthId: '6ft', wardrobeDoorId: 'sliding', ceilingArea: 500,
      ceilingDesignId: 'cove', ceilingMaterialId: '', kitchenHw: {}, wardrobeHw: {}, ceilingHw: {} };
    const offered = (part, kind) => plans.offered(plans.current, sample.pkgId, part, kind);
    const isOffered = part => plans.current.packages[sample.pkgId][part].on;
    const anyPackage = (part, kind, id) => packages.some(({id: pkgId}) => {
      const setup = plans.current.packages[pkgId][part];
      return setup.on && (id ? setup[kind].list.includes(id) : setup[kind].list.length > 0);
    });
    /* The sample as this package can quote it: parts and items it does not offer are left out */
    function project() {
      const hw = part => Object.fromEntries(offered(part, 'hardware').map(h => [h.id, sample[part + 'Hw'][h.id] || 0]).filter(([, qty]) => qty));
      return { ...sample,
        kitchenCount: isOffered('kitchen') ? sample.kitchenCount : 0,
        wardrobeCount: isOffered('wardrobe') ? sample.wardrobeCount : 0,
        ceilingArea: isOffered('ceiling') ? sample.ceilingArea : 0,
        kitchenHw: hw('kitchen'), wardrobeHw: hw('wardrobe'), ceilingHw: hw('ceiling') };
    }
    const find = selector => container.querySelector(selector);
    const byId = (list, id) => list.find(item => item.id === id);
    const labels = list => Object.fromEntries(list.map(item => [item.id, item.label || item.name]));
    const changes = new Set();
    let p, defaults, saved, updated, busy = false, tab = 'totals';
    let previewRecord;
    const percent = n => Number(((n - 1) * 100).toFixed(2));
    const factor = n => percent(n).toLocaleString('en-IN', {signDisplay: 'exceptZero'}) + '%';
    // The API stores factors to four decimals. Editors work in percentage points.
    const display = (mode, n) => mode === 'below' ? -percent(n) : mode === 'adjust' ? percent(n) : n;
    const stored = (mode, n) => mode ? Number((1 + (mode === 'below' ? -n : n) / 100).toFixed(4)) : n;

    function field(path, label, unit, min, max, step = 1) {
      const mode = path === 'totals.rangeLowFactor' ? 'below' : unit === '×' ? 'adjust' : '';
      if (mode) {
        [min, max] = [display(mode, min), display(mode, max)].sort((a,b) => a - b);
        unit = '%';
        step = .01;
      }
      const value = display(mode, get(p, path));
      const base = display(mode, get(defaults, path));
      return `<div class="pr-row">
        <label for="rate-${path}">${esc(label)}<small id="note-${path}" data-note></small></label>
        <div class="pr-value"><input id="rate-${path}" data-mode="${mode}" data-pr-path="${path}" type="number" required
          value="${value}" min="${min}" max="${max}" step="${step}" aria-describedby="note-${path}" aria-label="${esc(label)} (${unit})"><span>${unit}</span></div>
        <button type="button" data-default="${path}" title="Restore default (${base} ${unit})" aria-label="Restore ${esc(label)} to ${base} ${unit}">↺</button>
      </div>`;
    }
    const group = (title, note, fields) => `<section class="panel pr-group"><h3>${title}</h3><p>${note}</p>${fields}</section>`;
    function rates(path, names, unit, min, max, step) {
      return Object.keys(get(p, path)).map(id => field(path + '.' + id, names[id] || id, unit, min, max, step)).join('');
    }
    const perPart = { kitchen: ['Kitchen hardware', 'per kitchen'], wardrobe: ['Wardrobe hardware', 'per wardrobe'], ceiling: ['Ceiling fittings', 'for the home'] };
    const hardware = part => part !== 'kitchen' && !anyPackage(part, 'hardware') ? '' :
      group(perPart[part][0] + ' (per unit)', `Multiplied by the quantity each customer picks ${perPart[part][1]}. Enter 0 for no extra charge.`,
        c.hardwareOptions.filter(h => h.parts.includes(part)).map(h => field(`${part}.hardwarePrices.${h.id}`, h.label, '₹', 0, 500000)).join(''));
    const limits = (part, max) => field(part + '.minFt', 'Minimum side', 'ft', 1, 40) + field(part + '.maxFt', 'Maximum side', 'ft', 1, max);
    function editor() {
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
      return `<label>${title}<select data-sample="${key}">${Object.entries(choices).map(([id, name]) =>
        `<option value="${esc(id)}" ${sample[key] === id ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
    }
    function options() {
      const count = (key, title, max) => `<label>${title}<input type="number" min="0" max="${max}" required data-sample="${key}" value="${sample[key]}"></label>`;
      const finish = select('wardrobeFinishId', 'Finish', labels(offered('wardrobe', 'finishes').map(f => byId(c.finishes, f.id))));
      const boards = plans.boardsFor(plans.current, sample.pkgId, 'wardrobe', byId(c.finishes, sample.wardrobeFinishId));
      const extras = (part, title) => {
        const items = offered(part, 'hardware');
        return items.length ? `<details><summary>${title}</summary><div class="pr-options">${items.map(h =>
          `<label>${esc(h.label)}<input type="number" min="0" max="${plans.HARDWARE_MAX[part]}" required step="1" data-hw-part="${part}" data-hw-qty="${h.id}" value="${sample[part + 'Hw'][h.id] || 0}"></label>`).join('')}</div></details>` : '';
      };
      const section = (part, title, fields) => isOffered(part) ? `<fieldset><legend>${title}</legend>${fields()}</fieldset>`
        : `<fieldset><legend>${title}</legend><p>This package does not offer this quote.</p></fieldset>`;
      return section('kitchen', 'Kitchen', () => `<div class="pr-options">
        ${count('kitchenCount', 'Kitchens', 20)}${select('layout', 'Layout', labels(offered('kitchen', 'layouts')))}
        </div>${extras('kitchen', 'Hardware per kitchen')}`) +
        section('wardrobe', 'Wardrobes', () => `<div class="pr-options">
        ${count('wardrobeCount', 'Wardrobes', 100)}${select('wardrobeDoorId', 'Doors', labels(offered('wardrobe', 'doors')))}
        ${select('wardrobeHeightId', 'Height', labels(offered('wardrobe', 'heights')))}
        ${select('wardrobeWidthId', 'Width', Object.fromEntries(offered('wardrobe', 'widths').map(({id}) => [id, p.wardrobe.widthFt[id] + ' ft'])))}
        ${finish}${select('wardrobeBoardId', 'Board', labels(boards))}</div>${extras('wardrobe', 'Hardware per wardrobe')}`) +
        section('ceiling', 'False ceiling', () => `<div class="pr-options">
        ${count('ceilingArea', 'Combined area (ft²)', 100000)}${select('ceilingDesignId', 'Design', labels(offered('ceiling', 'designs')))}
        ${offered('ceiling', 'materials').length ? select('ceilingMaterialId', 'Material', labels(offered('ceiling', 'materials'))) : ((sample.ceilingMaterialId = ''), '')}
        </div>${extras('ceiling', 'Fittings for the home')}`);
    }

    function sampleQuote(prices) {
      const spec = project();
      const sides = prices.kitchen.layoutSides[spec.layout] || [];
      return computeQuoteBreakdown(prices, { ...spec, kitchenFeet: sides.reduce((a,b) => a + b, 0) });
    }

    function preview() {
      const out = find('#prQuote');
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
        const label = tabs[example.id] + ' example';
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
      const name = (list, id) => (byId(list, id) || {label: ''}).label;
      const feet = (p.kitchen.layoutSides[sample.layout] || []).reduce((a,b) => a + b, 0);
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
      const estimate = math.estimate(b, t, cityFactor);
      previewRecord = {
        ...estimate, sample: true, quoteId: changes.size ? 'DRAFT' : 'SAMPLE',
        dateLabel: new Date().toLocaleDateString('en-IN', {dateStyle:'medium'}),
        city: sample.city, packageName: byId(packages, sample.pkgId).name,
        parts: estimate.parts.map(part => ({ ...part, title: tabs[part.id], text: descriptions[part.id] })),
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
        <tbody>${b.parts.map(part => row(`${tabs[part.id]}<small>${esc(dimensions[part.id])}</small>`, part.rangeLow, part.rangeHigh)).join('')}
        ${b.fee ? row(`Handling fee (${t.handlingFeePct}%)<small>Of billing incl. GST</small>`, b.feeLow, b.feeHigh) : ''}</tbody></table>
        <p>${[cityFactor !== 1 && 'City ' + factor(cityFactor), t.discountPct && t.discountPct + '% discount',
          t.gstPct ? t.gstPct + '% GST included' : 'No GST added', !b.fee && 'No handling fee'].filter(Boolean).join(' · ')}</p>
        <details ${out.querySelector('details[open]') ? 'open' : ''}><summary>How the estimate is calculated</summary>
          <div class="pr-audit">
            ${b.parts.map(part => line(tabs[part.id] + `<small>${calculations[part.id]}</small>`, part.base)).join('')}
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
        const limits = p[tab];
        find('[data-pr-path="' + tab + '.maxFt"]').min = limits.minFt;
        container.querySelectorAll('[data-pr-path^="kitchen.layoutSides."]').forEach(input => {
          input.min = limits.minFt;
          input.max = limits.maxFt;
        });
      }
      const invalid = find('.pr-editor input:invalid');
      find('#prSaveBtn').disabled = busy || !changes.size || !!invalid;
      find('#prStatus').textContent = invalid ? 'Check highlighted rates' : changes.size
        ? changes.size + ' unsaved ' + (changes.size === 1 ? 'change' : 'changes')
        : updated ? 'Saved ' + new Date(updated).toLocaleString('en-IN', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : 'Default rates';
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
        const [part, list, id] = path.split('.');
        if (list === 'hardwarePrices') {
          const qty = { kitchen: used.kitchenCount, wardrobe: used.wardrobeCount, ceiling: used.ceilingArea }[part] && used[part + 'Hw'][id];
          hints.push(!anyPackage(part, 'hardware', id) ? 'Unavailable in current packages'
            : qty ? `In sample · ${qty} ${perPart[part][1]} · ${money(qty * value)}` : 'Not selected in sample');
        }
        if (path.startsWith('kitchen.packageFactors')) hints.push(money(p.kitchen.ratePerFt * value) + '/ft');
        const kind = { boardMultipliers: 'boards', finishRates: 'finishes', doorMultipliers: 'doors', heightSqft: 'heights', widthFt: 'widths',
          designRates: 'designs', materialMultipliers: 'materials' }[list];
        if (kind && !anyPackage(part, kind, id)) hints.push('Unavailable in current packages');
        if (changes.has(path)) hints.push('Saved ' + display(input.dataset.mode, get(saved, path)) + ' ' + row.querySelector('.pr-value span').textContent);
        row.querySelector('[data-note]').textContent = input.validity.valid ? hints.join(' · ') : input.validationMessage;
        row.querySelector('button').disabled = value === base && input.validity.valid;
        row.classList.toggle('edited', changes.has(path));
        row.classList.toggle('in-sample', hints[0]?.startsWith('In sample') && input.validity.valid);
      });
    }

    let priorSample;
    function render() {
      container.innerHTML = `<div class="pr-toolbar"><span id="prStatus" role="status"></span>
        <div>${standalone ? '' : '<a href="/admin/pricing.html" target="_blank" rel="noopener" class="link-btn">Full page ↗</a>'}
        <button class="btn btn--ghost" id="prResetBtn">Restore defaults</button>
        <button class="btn btn--primary" id="prSaveBtn">Save rates</button></div></div>
        <div class="pr-work">
          <div class="pr-editor">
            <nav aria-label="Rate categories">${Object.entries(tabs).map(([key,title]) =>
              `<button data-pr-tab="${key}" aria-pressed="${tab === key}">${title}</button>`).join('')}</nav>
            ${editor()}
          </div>
          <aside class="panel pr-preview">
            <div class="pr-heading"><h3>Sample quote</h3><button class="link-btn" id="prEdit">Edit project</button></div>
            <div class="pr-options">${select('pkgId', 'Package', labels(packages))}
              ${select('city', 'City', Object.fromEntries(Object.keys(p.totals.cityMultipliers).map(name => [name,name])))}</div>
            <div id="prQuote" aria-live="polite"></div>
            <button class="btn btn--ghost btn--full" id="prPdf">Download sample PDF ↓</button>
            <dialog id="prCustom" aria-labelledby="prCustomTitle">
              <div class="pr-dialog-body">
                <h3 id="prCustomTitle">Edit sample project</h3>
                <p>These choices only affect the preview. Set a quantity or area to 0 to exclude it. Kitchen lengths use your layout defaults.</p>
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
      find('#prEdit').focus({preventScroll:true});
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
        const data = await apiFetch('/api/admin/pricing', action === 'load' ? {} : {
            method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({pricing:p}),
          });
        plans.apply(data.plan);
        saved = data.pricing;
        p = JSON.parse(JSON.stringify(saved));
        defaults = data.defaults;
        updated = data.updated_at;
        changes.clear();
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
      // Keep incomplete input visible until the user fixes it or restores its default.
      if (Number.isFinite(input.valueAsNumber)) set(p, path, stored(input.dataset.mode, input.valueAsNumber));
      if (Number.isFinite(input.valueAsNumber) && get(saved, path) === get(p, path)) changes.delete(path);
      else changes.add(path);
      if (path.startsWith('wardrobe.widthFt.') && input.validity.valid) {
        const option = find('[data-sample="wardrobeWidthId"] option[value="' + path.split('.').pop() + '"]');
        if (option) option.textContent = input.value + ' ft';
      }
      refresh();
    }
    container.addEventListener('input', ({target}) => {
      if (target.dataset.prPath) edit(target);
      if (target.dataset.hwQty) {
        if (target.validity.valid) sample[target.dataset.hwPart + 'Hw'][target.dataset.hwQty] = Math.max(0, Math.round(target.valueAsNumber || 0));
        preview();
      }
      if (target.type === 'number' && target.dataset.sample) {
        if (target.validity.valid) sample[target.dataset.sample] = target.valueAsNumber;
        preview();
      }
    });
    container.addEventListener('change', ({target}) => {
      if (target.matches('select[data-sample]')) {
        const invalid = find('input:invalid');
        if (invalid) {
          target.value = sample[target.dataset.sample];
          invalid.reportValidity();
          return;
        }
        sample[target.dataset.sample] = target.value;
        if (['pkgId', 'wardrobeFinishId'].includes(target.dataset.sample)) {
          const open = [...container.querySelectorAll('#prChoices details[open] summary')].map(s => s.textContent);
          find('#prChoices').innerHTML = options();
          container.querySelectorAll('#prChoices details').forEach(d => (d.open = open.includes(d.querySelector('summary').textContent)));
          find('[data-sample="' + target.dataset.sample + '"]').focus({preventScroll:true});
        }
        refresh();
      }
    });
    container.addEventListener('click', ({target}) => {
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
        find('[data-pr-tab="' + tab + '"]').focus({preventScroll:true});
      }
    });
    window.addEventListener('beforeunload', e => {
      if (changes.size) { e.preventDefault(); e.returnValue = ''; }
    });
    return {
      load: () => request('load'),
      /* Prices or choices were saved in the Quotation Builder: take them over and keep the unsaved edits here */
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
        render();
      },
      discard() {
        changes.clear();
        p = null;
        container.replaceChildren();
      },
    };
  }
  window.AAYREK_PRICING_MATH = {computeQuoteBreakdown};
  window.AAYREK_PRICING_UI = {createStudio};
})();
