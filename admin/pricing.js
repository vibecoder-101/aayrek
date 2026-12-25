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
      wardrobeFinishId = 'laminate', wardrobeBoardId = 'hdhmr', ceilingDesignId = 'cove' } = spec;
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
      extras(w.hardwarePrices, spec.wardrobeHwIds)) });
    if (ceilingArea) items.push({ id: 'ceiling', cost: math.ceiling(ceilingArea, p.ceiling.designRates[ceilingDesignId]) });
    const result = math.calculate(items, totals, totals.cityMultipliers[city]);
    const lines = Object.fromEntries(result.parts.map(part => [part.id, part]));
    const empty = {cost: 0, base: 0, rangeLow: 0, rangeHigh: 0};
    return { kitchen: empty, wardrobe: empty, ceiling: empty, ...result, ...lines };
  }

  function createStudio(container, { apiFetch, onToast, standalone }) {
    const { calculator: c, packages } = window.AAYREK_DATA;
    const tabs = { totals: 'Quote settings', kitchen: 'Kitchen', wardrobe: 'Wardrobe', ceiling: 'False ceiling' };
    const sample = { pkgId: 'aarav', city: 'Hyderabad', layout: 'l', kitchenCount: 1, wardrobeCount: 2,
      wardrobeHeightId: '7ft', wardrobeWidthId: '6ft', wardrobeDoorId: 'sliding', ceilingArea: 500,
      ceilingDesignId: 'cove', kitchenHw: {} };
    const find = selector => container.querySelector(selector);
    const byId = (list, id) => list.find(item => item.id === id);
    const labels = list => Object.fromEntries(list.map(item => [item.id, item.label || item.name]));
    const changes = new Set();
    let p, defaults, saved, updated, busy = false, tab = 'totals';
    const factor = n => Number(((n - 1) * 100).toFixed(2)).toLocaleString('en-IN', {signDisplay: 'exceptZero'}) + '%';

    function field(path, label, unit, min, max, step = 1) {
      const value = get(p, path);
      const base = get(defaults, path);
      return `<div class="pr-row">
        <label for="rate-${path}">${esc(label)}<small data-note></small></label>
        <div class="pr-value"><input id="rate-${path}" data-pr-path="${path}" type="number" required
          value="${value}" min="${min}" max="${max}" step="${step}" aria-label="${esc(label)} (${unit})"><span>${unit}</span></div>
        <button type="button" data-default="${path}" title="Restore default (${base})" aria-label="Restore ${esc(label)} to ${base}">↺</button>
      </div>`;
    }
    const group = (title, note, fields) => `<section class="panel pr-group"><h3>${title}</h3><p>${note}</p>${fields}</section>`;
    function rates(path, names, unit, min, max, step) {
      return Object.keys(get(p, path)).map(id => field(path + '.' + id, names[id] || id, unit, min, max, step)).join('');
    }
    const hardware = part => group('Kitchen hardware (per unit)', 'Multiplied by the quantity each customer picks per kitchen. Enter 0 for no extra charge.',
      rates(part + '.hardwarePrices', labels(c.hardwareOptions), '₹', 0, 500000));
    const limits = (part, max) => field(part + '.minFt', 'Minimum side', 'ft', 1, 40) + field(part + '.maxFt', 'Maximum side', 'ft', 1, max);
    function editor() {
      if (tab === 'totals') return group('Discount, fee &amp; tax',
        'The discount applies after the city adjustment. GST applies to the discounted work and the one-time design fee.',
        field('totals.discountPct', 'Discount', '%', 0, 90, .0001) +
        field('totals.designFee', 'Design fee before GST', '₹', 0, 10000000) +
        field('totals.gstPct', 'GST', '%', 0, 50, .0001)) +
        group('Customer estimate range', 'Each category gets a lower and upper price. Round each end before adding the design fee once.',
          field('totals.rangeLowFactor', 'Lower price', '×', .5, 1, .0001) +
          field('totals.rangeHighFactor', 'Upper price', '×', 1, 2, .0001) +
          field('totals.roundStep', 'Round to nearest', '₹', 1, 100000)) +
        group('City adjustments', '1× keeps the base price. A factor of 1.05 adds 5% to each category.',
          rates('totals.cityMultipliers', {}, '×', .25, 5, .0001));
      if (tab === 'kitchen') return group('Kitchen rates', 'Add the wall lengths, multiply by the package rate, then add hardware per kitchen. Finish and board choices are included.',
        field('kitchen.ratePerFt', 'Base rate per running foot', '₹', 0, 500000) +
        rates('kitchen.packageFactors', labels(packages), '×', .1, 10, .0001)) +
        hardware(tab) + group('Measurements', 'Default wall lengths must fit within the side limits. Customers can adjust them.',
          limits(tab, 60) + c.kitchen.layouts.map(l => p.kitchen.layoutSides[l.id].map((_, i) =>
            field('kitchen.layoutSides.' + l.id + '.' + i, l.label + ' · side ' + 'ABC'[i], 'ft', 1, 60)).join('')).join(''));
      if (tab === 'wardrobe') return group('Finish rates', 'Multiply the billable area by the finish rate, then apply the door and board factors.',
        rates('wardrobe.finishRates', labels(c.finishes), '₹/ft²', 0, 100000)) +
        group('Doors &amp; boards', 'Both factors apply. A factor of 1 keeps the price unchanged.',
          rates('wardrobe.doorMultipliers', labels(c.wardrobeTypes), '×', .1, 10, .0001) +
          rates('wardrobe.boardMultipliers', labels(c.coreMaterials), '×', .1, 10, .0001)) +
        group('Area by height', 'Billable area for a 6 ft wide wardrobe. Other widths scale this area proportionally.',
          rates('wardrobe.heightSqft', labels(c.wardrobeHeights), 'ft²', 1, 500, .0001)) +
        group('Width options', 'Customers see these widths in the calculator.',
          rates('wardrobe.widthFt', Object.fromEntries(c.wardrobeWidths.map(w => [w.id, w.note])), 'ft', 1, 30, .0001));
      return group('Ceiling design rates', 'Multiply the combined area of the selected rooms by the design rate.',
        rates('ceiling.designRates', labels(c.ceilingDesigns), '₹/ft²', 0, 50000)) +
        group('Room dimensions', 'Limits for each room’s length and width.', limits(tab, 80));
    }


    function select(key, title, choices) {
      if (!(sample[key] in choices)) sample[key] = Object.keys(choices)[0];
      return `<label>${title}<select data-sample="${key}">${Object.entries(choices).map(([id, name]) =>
        `<option value="${esc(id)}" ${sample[key] === id ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
    }
    function options() {
      const pkg = byId(packages, sample.pkgId).options;
      const count = (key, title, max) => `<label>${title}<input type="number" min="0" max="${max}" required data-sample="${key}" value="${sample[key]}"></label>`;
      const finish = select('wardrobeFinishId', 'Finish', labels(pkg.finishes.map(f => byId(c.finishes, f.id))));
      const boards = pkg.boards.wardrobe.filter(id => byId(c.finishes, sample.wardrobeFinishId).allowedCores.includes(id));
      const extras = `<fieldset><legend>Kitchen hardware quantities</legend>${c.hardwareOptions.map(h =>
        `<label>${h.label}<input type="number" min="0" max="20" step="1" data-hw-qty="${h.id}" value="${sample.kitchenHw[h.id] || 0}"></label>`).join('')}</fieldset>`;
      return `<div class="pr-options">
        ${count('kitchenCount', 'Kitchens', 20)}${select('layout', 'Layout', labels(c.kitchen.layouts))}
        ${count('wardrobeCount', 'Wardrobes', 100)}${select('wardrobeDoorId', 'Doors', labels(c.wardrobeTypes))}
        ${select('wardrobeHeightId', 'Height', labels(c.wardrobeHeights))}
        ${select('wardrobeWidthId', 'Width', Object.fromEntries(Object.entries(p.wardrobe.widthFt).map(([id,n]) => [id,n + ' ft'])))}
        ${finish}${select('wardrobeBoardId', 'Board', labels(boards.map(id => byId(c.coreMaterials, id))))}
        ${count('ceilingArea', 'Ceiling (ft²)', 100000)}${select('ceilingDesignId', 'Design', labels(pkg.ceilings.map(id => byId(c.ceilingDesigns, id))))}
        ${extras}
      </div>`;
    }

    function preview() {
      const out = find('#prQuote');
      if (find('input:invalid')) {
        out.textContent = 'Correct the highlighted values to see the estimate.';
        return;
      }
      const kitchenFeet = p.kitchen.layoutSides[sample.layout].reduce((a,b) => a + b, 0);
      const b = computeQuoteBreakdown(p, { ...sample, kitchenFeet });
      if (!b.parts.length) {
        out.textContent = 'Add a kitchen, wardrobe or ceiling area to preview a quote.';
        return;
      }
      const t = p.totals;
      const dimensions = {
        kitchen: `${sample.kitchenCount} × ${kitchenFeet} ft`,
        wardrobe: `${sample.wardrobeCount} × ${p.wardrobe.widthFt[sample.wardrobeWidthId]} ft wide`,
        ceiling: `${sample.ceilingArea} ft²`,
      };
      const base = b.parts.reduce((sum, item) => sum + item.base, 0);
      const local = base * t.cityMultipliers[sample.city];
      const discount = local * t.discountPct / 100;
      const tax = (local - discount + t.designFee) * t.gstPct / 100;
      const row = (label, low, high) => `<tr><th scope="row">${label}</th><td>${money(low)}</td><td>${money(high)}</td></tr>`;
      const line = (label, n) => `<div><span>${label}</span><b>${money(n)}</b></div>`;
      out.innerHTML = `<table><thead><tr><th>Category</th><th>Low</th><th>High</th></tr></thead>
        <tbody>${b.parts.map(part => row(`${tabs[part.id]}<small>${dimensions[part.id]}</small>`, part.rangeLow, part.rangeHigh)).join('')}
        ${b.fee ? row('Design fee', b.fee, b.fee) : ''}</tbody>
        <tfoot>${row('Total', b.totalLow, b.totalHigh)}</tfoot></table>
        <p>${t.discountPct ? t.discountPct + '% discount · ' : ''}${t.gstPct ? t.gstPct + '% GST included' : 'No GST added'}${b.fee ? ' · Fee included once' : ' · No design fee'}</p>
        <details ${out.querySelector('details[open]') ? 'open' : ''}><summary>How the total is calculated</summary>
          <div class="pr-audit">
            ${b.parts.map(part => line(tabs[part.id] + ' base', part.base)).join('')}
            ${line('After city adjustment (' + factor(t.cityMultipliers[sample.city]) + ')', local)}
            ${line('Discount', -discount)}${line('Design fee before GST', t.designFee)}
            ${line('GST', tax)}${line('Lead value', b.exactGrand)}
          </div>
          <p>Lead value sums the adjusted categories and fee rounded to rupees. For the customer range, multiply each adjusted category by ${t.rangeLowFactor} and ${t.rangeHighFactor}, round to ${money(t.roundStep)}, then add the fee including GST.</p>
        </details>`;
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
      container.querySelectorAll('[data-pr-path]').forEach(input => {
        const path = input.dataset.prPath;
        const row = input.closest('.pr-row');
        const value = get(p, path);
        const base = get(defaults, path);
        const hints = [];
        if (row.querySelector('.pr-value span').textContent === '×') hints.push(factor(value));
        if (path.startsWith('kitchen.packageFactors')) hints.push(money(p.kitchen.ratePerFt * value) + '/ft');
        if (path.startsWith('wardrobe.boardMultipliers.') &&
            !packages.some(pkg => pkg.options.boards.wardrobe.includes(path.split('.').pop()))) {
          hints.push('Unavailable in current packages');
        }
        if (value !== base) hints.push('Default ' + base);
        row.querySelector('[data-note]').textContent = input.validity.valid ? hints.join(' · ') : input.validationMessage;
        row.querySelector('button').disabled = value === base && input.validity.valid;
        row.classList.toggle('edited', changes.has(path));
      });
      preview();
    }

    function render() {
      const open = find('#prCustom')?.open;
      container.innerHTML = `<div class="pr-toolbar"><span id="prStatus" role="status"></span>
        <div>${standalone ? '' : '<a href="/admin/pricing.html" target="_blank" rel="noopener" class="link-btn">Full page ↗</a>'}
        <button class="btn btn--ghost" id="prResetBtn">Reset defaults</button>
        <button class="btn btn--primary" id="prSaveBtn">Save changes</button></div></div>
        <div class="pr-work">
          <div class="pr-editor">
            <nav aria-label="Rate categories">${Object.entries(tabs).map(([key,title]) =>
              `<button data-pr-tab="${key}" aria-pressed="${tab === key}">${title}</button>`).join('')}</nav>
            ${editor()}
          </div>
          <aside class="panel pr-preview">
            <h3>Sample quote</h3><p>Try a different project here. Sample choices won’t change saved rates.</p>
            <div class="pr-options">${select('pkgId', 'Package', labels(packages))}
              ${select('city', 'City', Object.fromEntries(Object.keys(p.totals.cityMultipliers).map(name => [name,name])))}</div>
            <details id="prCustom" ${open ? 'open' : ''}><summary>Customize sample</summary>
              <p>Enter 0 to exclude a category. Kitchen lengths use the layout defaults.</p>${options()}</details>
            <div id="prQuote" aria-live="polite"></div>
          </aside>
        </div>`;
      refresh();
    }

    async function request(action) {
      if (busy || (action === 'load' && changes.size)) return;
      busy = true;
      container.inert = true;
      try {
        const data = await apiFetch('/api/admin/pricing' + (action === 'reset' ? '/reset' : ''),
          action === 'load' ? {} : action === 'reset' ? {method:'POST'} : {
            method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({pricing:p}),
          });
        saved = data.pricing;
        p = JSON.parse(JSON.stringify(saved));
        defaults = data.defaults;
        updated = data.updated_at;
        changes.clear();
        if (action !== 'load') onToast(action === 'reset' ? 'Default prices restored' : 'Prices saved for new calculator sessions');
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
      if (Number.isFinite(input.valueAsNumber)) set(p, path, input.valueAsNumber);
      if (Number.isFinite(input.valueAsNumber) && get(saved, path) === get(p, path)) changes.delete(path);
      else changes.add(path);
      if (path.startsWith('wardrobe.widthFt.') && input.validity.valid) {
        find('[data-sample="wardrobeWidthId"] option[value="' + path.split('.').pop() + '"]').textContent = input.value + ' ft';
      }
      refresh();
    }
    container.addEventListener('input', ({target}) => {
      if (target.dataset.prPath) edit(target);
      if (target.dataset.hwQty) {
        if (target.validity.valid) sample.kitchenHw[target.dataset.hwQty] = Math.max(0, Math.round(target.valueAsNumber || 0));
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
        render();
        find('[data-sample="' + target.dataset.sample + '"]').focus({preventScroll:true});
      } else if (target.dataset.extra) {
        const key = target.dataset.extra;
        sample[key] = [...container.querySelectorAll(`[data-extra="${key}"]:checked`)].map(i => i.value);
        preview();
      }
    });
    container.addEventListener('click', ({target}) => {
      if (target.id === 'prRetry') request('load');
      if (target.id === 'prResetBtn' && confirm('Publish default rates for all categories now? This also discards unsaved edits.')) request('reset');
      if (target.id === 'prSaveBtn') request('save');
      if (target.dataset.default) {
        const input = target.closest('.pr-row').querySelector('input');
        input.value = get(defaults, target.dataset.default);
        edit(input);
      }
      if (target.dataset.prTab) {
        const invalid = find('input:invalid');
        if (invalid) return invalid.reportValidity();
        tab = target.dataset.prTab;
        render();
      }
    });
    window.addEventListener('beforeunload', e => {
      if (changes.size) { e.preventDefault(); e.returnValue = ''; }
    });
    return {
      load: () => request('load'),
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
