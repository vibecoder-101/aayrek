/* Admin -> Quotation Builder.
   For each package the admin chooses which quotes it has (core + preset + custom),
   which questions the customer is asked, and which materials, sizes, stones and hardware can be picked.
   Nothing is live until "Save & publish".
   The plan itself (merging, checking, packing) is in scripts/quote-plan.js. */
(function () {
  'use strict';

  const PLAN = window.AAYREK_PLAN;
  const CATALOG = window.AAYREK_CATALOG || {
    groups: [],
    stoneFamilies: [],
    stones: [],
    presets: [],
    findPreset: () => null,
    clonePreset: () => null,
    cloneCustom: () => null,
    buildDefaultPricingFor: () => ({ baseRate: 0, minVal: 1, maxVal: 100, packageFactors: {}, stepPrices: {} }),
  };

  const esc = (v) =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const plural = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`;
  /* Text that is the same whatever order the keys were added in */
  const stable = (v) =>
    JSON.stringify(v, (_, value) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
        : value
    );

  const PART_TITLES = { kitchen: 'Kitchen', wardrobe: 'Wardrobe', ceiling: 'False ceiling' };
  const BUILTINS = Object.keys(PART_TITLES);
  const MODEL_LABELS = {
    area_sqft: 'Area (W × H / L × B)',
    linear_ft: 'Running length',
    unit_count: 'Unit count',
    style_only: 'Style / scope only',
  };
  const MODE_LABELS = {
    rate: 'Sets rate',
    multiplier: '% adjustment',
    addon_per_unit: 'Add-on / unit',
    addon_flat: 'Flat add-on',
    none: 'No charge',
  };
  const GROUP_LABEL = Object.fromEntries((CATALOG.groups || []).map((g) => [g.id, g.label]));

  /* What each built-in question is about, in the admin's words */
  const HELP = {
    kitchen: {
      layout: ['Kitchen layout', 'The shape of the kitchen. The drawings are part of the calculator, so shapes can be switched on or off.'],
      size: ['Wall measurements', 'The customer can change each wall length. When off, the standard lengths from Pricing & quotes are used.'],
      finish: ['Outside finish', 'The surface people see. The kitchen price stays the same for every finish.'],
      board: ['Board inside', 'The material under the finish. The kitchen price stays the same for every board.'],
      hardware: ['Hardware', 'Fittings the customer can add. Each one is added to the price of every kitchen.'],
    },
    wardrobe: {
      size: ['Number and size', 'How many wardrobes, and their width and height. When off, each bedroom gets one wardrobe in the starting size.'],
      doors: ['Doors', 'How the wardrobe opens.'],
      finish: ['Outside finish', 'The surface people see. Its rate sets the wardrobe price.'],
      board: ['Board inside', 'The material under the finish. It can raise or lower the wardrobe price.'],
      hardware: ['Hardware', 'Fittings inside the wardrobe. Each one is added to the price of every wardrobe.'],
    },
    ceiling: {
      rooms: ['Rooms', 'The customer picks the rooms. When off, every room except the kitchen is included.'],
      size: ['Room measurements', 'The customer can change each room’s size. When off, usual sizes for the home are used.'],
      design: ['Ceiling design', 'The look of the ceiling. Its rate per sq ft sets the price.'],
      material: ['Ceiling material', 'What the ceiling is made of. Leave everything unticked if you do not want to mention a material.'],
      hardware: ['Lights & fittings', 'Extras such as spotlights or fan points. The customer picks how many for the whole home.'],
    },
  };

  /* How each built-in kind of item is named, priced and edited */
  const KINDS = {
    layouts: { one: 'layout', fixed: true },
    finishes: {
      one: 'finish',
      many: 'finishes',
      photo: true,
      about: 'proTip',
      price: { path: () => 'wardrobe.finishRates', label: 'Wardrobe rate (₹ per sq ft)', show: (n) => `₹${n.toLocaleString('en-IN')}/sq ft`, min: 1, max: 100000, step: 1, needed: true },
      priceIn: ['wardrobe'],
    },
    boards: {
      one: 'board',
      photo: true,
      about: 'desc',
      price: { path: () => 'wardrobe.boardMultipliers', label: 'Wardrobe price change (%)', percent: true },
      priceIn: ['wardrobe'],
    },
    hardware: {
      one: 'hardware item',
      about: 'note',
      price: { path: (part) => `${part}.hardwarePrices`, label: 'Price for each (₹)', show: (n) => (n ? `₹${n.toLocaleString('en-IN')} each` : 'No extra charge'), min: 0, max: 500000, step: 1 },
    },
    widths: {
      one: 'width',
      title: 'Widths',
      about: 'note',
      unnamed: true,
      price: { path: () => 'wardrobe.widthFt', label: 'Width (ft)', show: () => '', min: 1, max: 30, step: 0.5, needed: true },
    },
    heights: {
      one: 'height',
      title: 'Heights',
      about: 'note',
      price: { path: () => 'wardrobe.heightSqft', label: 'Billable area at 6 ft wide (sq ft)', show: (n) => `${n} sq ft`, min: 1, max: 500, step: 0.5, needed: true },
    },
    doors: { one: 'door type', photo: true, about: 'desc', price: { path: () => 'wardrobe.doorMultipliers', label: 'Wardrobe price change (%)', percent: true } },
    designs: {
      one: 'design',
      photo: true,
      about: 'desc',
      price: { path: () => 'ceiling.designRates', label: 'Rate (₹ per sq ft)', show: (n) => `₹${n.toLocaleString('en-IN')}/sq ft`, min: 1, max: 50000, step: 1, needed: true },
    },
    materials: { one: 'material', photo: true, about: 'desc', price: { path: () => 'ceiling.materialMultipliers', label: 'Ceiling price change (%)', percent: true } },
  };

  const toPercent = (n) => Number(((n - 1) * 100).toFixed(2));
  const showPercent = (n) => (toPercent(n) === 0 ? 'No price change' : `${toPercent(n) > 0 ? '+' : '−'}${Math.abs(toPercent(n))}%`);
  const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
  const slugify = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);

  function createBuilder(container, { apiFetch, onToast, shrinkPhoto, onSaved }) {
    const packages = window.AAYREK_DATA.packages;
    let draft = null; // the plan on screen
    let prices = {}; // changed prices, e.g. { 'ceiling.designRates.plain': 150, 'extras.foyer.baseRate': 1400 }
    let photos = new Map(); // keys: "<kind>/<id>", "cover:<catId>", "ext:<catId>:<stepId>:<itemId>"
    let saved = null; // the last answer from the server
    let savedText = '';
    let pkgId = packages[0].id;
    let tab = 'kitchen';
    let busy = false;
    let notes = []; // problems that stopped a save
    let editing = null; // dialog context: { mode: 'builtin'|'extraItem'|'customCat', ... }

    /* Popover states */
    let catMenuOpen = false;
    let catMenuSearch = '';
    let stoneMenuStep = ''; // stepId when stone library popover is open
    let stoneMenuSearch = '';

    const find = (selector) => container.querySelector(selector);
    const setup = (targetPkg = pkgId) => draft.packages[targetPkg];
    const pkgName = (targetPkg = pkgId) => packages.find((p) => p.id === targetPkg).name;
    const item = (kind, id) => PLAN.find(draft, kind, id);
    const extrasList = () => (draft && Array.isArray(draft.extraCategories) ? draft.extraCategories : []);
    const extraCat = (id) => (draft ? PLAN.extraOf(draft, id) : null);
    const extraSetup = (catId, targetPkg = pkgId) => {
      const s = setup(targetPkg);
      if (!s.extras) s.extras = {};
      if (!s.extras[catId]) {
        const cat = extraCat(catId);
        if (cat) s.extras[catId] = PLAN.extraSetup(cat, targetPkg);
      }
      return s.extras[catId];
    };
    const isPartOn = (partId, targetPkg = pkgId) => {
      if (BUILTINS.includes(partId)) return Boolean(setup(targetPkg)[partId].on);
      const ex = setup(targetPkg).extras && setup(targetPkg).extras[partId];
      return Boolean(ex && ex.on);
    };
    const src = (image) => (/^(blob:|https?:|\/)/.test(image) ? image : `/${image}`);

    /* Pricing lookup helpers for built-ins */
    const priceOf = (kind, id, part) => {
      const path = `${KINDS[kind].price.path(part)}.${id}`;
      if (path in prices) return prices[path];
      const [section, list] = path.split('.');
      return saved.pricing[section][list][id];
    };
    const priceText = (kind, id, part) => {
      const { price, priceIn } = KINDS[kind];
      if (!price || (priceIn && !priceIn.includes(part))) return '';
      const n = priceOf(kind, id, part);
      return n == null ? '' : price.percent ? showPercent(n) : price.show(n);
    };

    /* Pricing lookup helpers for dynamic extra categories */
    function extraBaseRateOf(cat) {
      const path = `extras.${cat.id}.baseRate`;
      if (path in prices) return Number(prices[path]);
      const savedEx = saved && saved.pricing && saved.pricing.extras && saved.pricing.extras[cat.id];
      if (savedEx && savedEx.baseRate !== undefined) return Number(savedEx.baseRate);
      return Number((cat.defaultPricing && cat.defaultPricing.baseRate) || 0);
    }

    function extraSavedStepPrice(catId, stepId, itemId) {
      const savedEx = saved && saved.pricing && saved.pricing.extras && saved.pricing.extras[catId];
      const map = savedEx && savedEx.stepPrices && savedEx.stepPrices[stepId];
      return map && Object.prototype.hasOwnProperty.call(map, itemId) ? map[itemId] : undefined;
    }

    function extraItemPriceOf(cat, step, it) {
      const path = `extras.${cat.id}.stepPrices.${step.id}.${it.id}`;
      if (path in prices) return Number(prices[path]);
      const fromSaved = extraSavedStepPrice(cat.id, step.id, it.id);
      if (fromSaved !== undefined) return Number(fromSaved);
      const fromDef = cat.defaultPricing && cat.defaultPricing.stepPrices && cat.defaultPricing.stepPrices[step.id];
      if (fromDef && fromDef[it.id] !== undefined) return Number(fromDef[it.id]);
      if (step.pricingMode === 'multiplier') return 1;
      return Number(it.defaultRate || 0);
    }

    function setExtraPrice(catId, subPath, value) {
      const fullPath = `extras.${catId}.${subPath}`;
      const savedEx = saved && saved.pricing && saved.pricing.extras && saved.pricing.extras[catId];
      const savedVal = savedEx ? subPath.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), savedEx) : undefined;
      if (savedVal !== undefined && Number(savedVal) === Number(value)) delete prices[fullPath];
      else prices[fullPath] = Number(value);
    }

    function seedExtraPrices(cat, dp) {
      if (!dp) return;
      if (dp.baseRate !== undefined) setExtraPrice(cat.id, 'baseRate', Number(dp.baseRate) || 0);
      if (dp.minVal !== undefined) setExtraPrice(cat.id, 'minVal', Number(dp.minVal) || 1);
      if (dp.maxVal !== undefined) setExtraPrice(cat.id, 'maxVal', Number(dp.maxVal) || 100);
      if (dp.packageFactors) {
        Object.entries(dp.packageFactors).forEach(([pid, factor]) => {
          setExtraPrice(cat.id, `packageFactors.${pid}`, Number(factor) || 1);
        });
      }
      if (dp.stepPrices) {
        Object.entries(dp.stepPrices).forEach(([stepId, map]) => {
          Object.entries(map || {}).forEach(([itemId, val]) => {
            setExtraPrice(cat.id, `stepPrices.${stepId}.${itemId}`, Number(val));
          });
        });
      }
    }

    function extraPriceText(cat, step, it) {
      const mode = step.pricingMode || 'none';
      if (mode === 'none') return '';
      const n = extraItemPriceOf(cat, step, it);
      const unit = (cat.measure && cat.measure.unitLabel) || 'unit';
      if (mode === 'multiplier') return showPercent(n);
      if (mode === 'rate') return `${money(n)}/${unit}`;
      if (mode === 'addon_per_unit') return n ? `+${money(n)}/${unit}` : 'No extra charge';
      if (mode === 'addon_flat') return n ? `+${money(n)}` : 'No extra charge';
      return '';
    }

    const nameOf = (kind, it) => (kind === 'widths' ? `${priceOf('widths', it.id)} ft` : it.label);
    const oneOf = (kind) => (kind === 'hardware' && tab === 'ceiling' ? 'light or fitting' : KINDS[kind].one);
    const listed = (kind, part) =>
      draft.items[kind].filter((it) => !it.parts || it.parts.includes(part) || setup()[part][kind].list.includes(it.id));
    const isDirty = () => Boolean(draft) && (stable(PLAN.pack(draft)) !== savedText || Object.keys(prices).length > 0 || photos.size > 0);
    const allActiveCount = (targetPkg = pkgId) => {
      const b = BUILTINS.filter((p) => setup(targetPkg)[p].on).length;
      const e = extrasList().filter((c) => isPartOn(c.id, targetPkg)).length;
      return b + e;
    };

    /* ---- Screen helpers ---- */
    const toggle = (attr, on, label) =>
      `<button type="button" role="switch" class="qb-switch" ${attr} aria-checked="${on}" aria-label="${esc(label)}"><span></span></button>`;

    function row(kind, it, part) {
      const choice = setup()[part][kind];
      const on = choice.list.includes(it.id);
      const key = `${kind}/${it.id}`;
      const own = (choice.own && choice.own[it.id]) || {};
      const about = it[KINDS[kind].about || 'note'] || '';
      const price = priceText(kind, it.id, part);
      const thumb = !KINDS[kind].photo
        ? ''
        : it.image
          ? `<img src="${esc(src(it.image))}" alt="" loading="lazy" />`
          : `<span class="qb-thumb" aria-hidden="true">${esc(it.label.slice(0, 1))}</span>`;
      let start = '';
      if (on && kind === 'hardware') {
        start = `<label class="qb-count">Starts with <input type="number" min="0" max="${PLAN.HARDWARE_MAX[part]}" step="1" data-count="${it.id}" value="${choice.qty[it.id] || 0}" aria-label="Starting quantity of ${esc(it.label)}" /></label>`;
      } else if (on) {
        start = `<label class="qb-start"><input type="radio" name="start-${kind}" data-start="${key}" ${choice.start === it.id ? 'checked' : ''} /> Starting choice</label>`;
      }
      const looks = kind === 'finishes' && on && it.looks.length ? looksOf(it, own) : '';
      return `
        <div class="qb-item ${on ? 'is-on' : ''}">
          <label class="qb-tick">
            <input type="checkbox" data-tick="${key}" ${on ? 'checked' : ''} />
            ${thumb}
            <span><strong>${esc(own.label || nameOf(kind, it))}</strong>${own.label && own.label !== it.label ? `<em>${esc(it.label)}</em>` : ''}<small>${esc(own.proTip || about)}</small></span>
          </label>
          <span class="qb-price">${esc(price)}</span>
          ${start}
          ${KINDS[kind].fixed ? '' : `<button type="button" class="link-btn" data-edit="${key}" aria-label="Edit ${esc(nameOf(kind, it))}">Edit</button>`}
          ${looks}
        </div>`;
    }

    function looksOf(it, own) {
      const chosen = own.looks || it.looks;
      const all = [...it.looks, ...chosen.filter((look) => !it.looks.includes(look))];
      return `
        <details class="qb-looks" data-looks-of="${it.id}">
          <summary>Looks and wording in ${esc(pkgName())} <span>${chosen.length} of ${plural(all.length, 'look')}</span></summary>
          <div class="qb-chips" role="group" aria-label="${esc(it.label)} looks">
            ${all.map((look, i) => `<button type="button" class="qb-chip" data-look="${it.id}/${i}" aria-pressed="${chosen.includes(look)}">${esc(look)}</button>`).join('')}
          </div>
          <div class="qb-own">
            <label>Name in this package<input type="text" maxlength="60" data-own="${it.id}/label" value="${esc(own.label)}" placeholder="${esc(it.label)}" /></label>
            <label>Description in this package<input type="text" maxlength="200" data-own="${it.id}/proTip" value="${esc(own.proTip)}" placeholder="${esc(it.proTip)}" /></label>
          </div>
        </details>`;
    }

    function stepCard(part, step, number) {
      const [title, help] = HELP[part][step.id];
      const on = setup()[part].ask[step.id];
      const count = step.kinds.length ? setup()[part][step.kinds[0]].list.length : 1;
      const skipped = !on || number ? '' : count === 0 ? 'Nothing is ticked, so customers do not see this question.' : 'Customers have only one choice here, so this question is skipped and that choice is used.';
      const groups = step.kinds.map((kind) => {
        const meta = KINDS[kind];
        return `
          ${meta.title ? `<h4>${meta.title}</h4>` : ''}
          <div class="qb-items">${listed(kind, part).map((it) => row(kind, it, part)).join('') || '<p class="qb-none">Nothing here yet.</p>'}</div>
          ${meta.fixed ? '' : `<button type="button" class="qb-add" data-add="${kind}">+ Add a ${oneOf(kind)}</button>`}`;
      });
      return `
        <section class="panel qb-step ${number ? '' : 'is-off'}">
          <header>
            <span class="qb-number" aria-hidden="true">${number || '–'}</span>
            <div><h3>${title}</h3><p>${help}</p>${skipped ? `<p class="qb-skipped">${skipped}</p>` : ''}</div>
            <div class="qb-ask"><span>Ask the customer</span>${toggle(`data-ask="${step.id}"`, on, `Ask the customer about: ${title}`)}</div>
          </header>
          ${groups.join('')}
        </section>`;
    }

    function partEditor(part) {
      const on = setup()[part].on;
      const title = PART_TITLES[part];
      let n = 0;
      const cards = () => PLAN.STEPS[part].map((step) => stepCard(part, step, PLAN.asks(draft, pkgId, part, step.id) ? (n += 1) : 0)).join('');
      return `
        <section class="panel qb-part">
          <div><h3>${title} quote in ${esc(pkgName())}</h3><p>${on ? 'Customers with this package can get this quote.' : 'Switched off. Customers with this package do not see this quote.'}</p></div>
          ${toggle('data-part-on="1"', on, `Offer the ${title.toLowerCase()} quote in ${pkgName()}`)}
        </section>
        ${on ? cards() : ''}
        ${part === 'wardrobe' ? wardrobeRule() : ''}`;
    }

    function wardrobeRule() {
      const from = draft.rules.wardrobesRequiredFrom;
      const options = [[0, 'Never needed'], [1, 'All homes'], [2, '2 BHK and larger'], [3, '3 BHK and larger'], [4, '4 BHK and larger'], [5, 'Villas only']];
      return `
        <section class="panel qb-rule">
          <div><h3>When is the wardrobe quote needed?</h3><p>For these homes the total price is shown only after the wardrobe quote is done. This is the same for all packages.</p></div>
          <select data-rule="wardrobesRequiredFrom" aria-label="Homes that need a wardrobe quote">
            ${options.map(([n, label]) => `<option value="${n}" ${n === from ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </section>`;
    }

    function cardEditor() {
      const points = setup().highlights;
      return `
        <section class="panel qb-points">
          <h3>Points on the ${esc(pkgName())} card</h3>
          <p>These are shown on the home page and where the customer picks a package. The quote shows the first three. Update them when you change the materials in the other tabs, so the two always match.</p>
          ${Array.from({ length: 6 }, (_, i) => `
            <label><span class="qb-number" aria-hidden="true">${i + 1}</span>
              <input type="text" maxlength="160" data-point="${i}" value="${esc(points[i])}" placeholder="Add a point" aria-label="Point ${i + 1}" /></label>`).join('')}
        </section>`;
    }

    /* ---- Extra category editor ---- */
    function extraStonePopover(cat, step, choice) {
      const stones = CATALOG.stones || [];
      const families = CATALOG.stoneFamilies || [];
      const q = stoneMenuSearch.trim().toLowerCase();
      let anyVisible = false;
      const bodyHtml = families
        .map((fam) => {
          const allInFam = stones.filter((s) => s.family === fam.label);
          if (!allInFam.length) return '';
          let groupHasVisible = false;
          const rows = allInFam
            .map((s) => {
              const checked = choice.list.includes(s.id);
              const sub = [s.origin, s.tier].filter(Boolean).join(' · ');
              const searchHay = `${s.label} ${s.family} ${s.origin || ''} ${s.desc || ''}`.toLowerCase();
              const hit = !q || searchHay.includes(q);
              if (hit) {
                groupHasVisible = true;
                anyVisible = true;
              }
              return `
                <button type="button" role="menuitemcheckbox" aria-checked="${checked}" class="qb-popover__item ${checked ? 'is-checked' : ''}" data-stone-pick="${esc(step.id)}/${esc(s.id)}" data-search-text="${esc(searchHay)}" ${hit ? '' : 'hidden'}>
                  <span class="qb-popover__check" aria-hidden="true">${checked ? '✓' : ''}</span>
                  <span class="qb-popover__label"><strong>${esc(s.label)}</strong><small>${esc(sub)}</small></span>
                  <span class="qb-popover__tag">${money(s.defaultRate)}/sf</span>
                </button>`;
            })
            .join('');
          return `<div class="qb-popover__group" data-pop-group ${groupHasVisible ? '' : 'hidden'}>${esc(fam.label)}</div>${rows}`;
        })
        .join('');
      return `
        <div class="qb-popover qb-stone-popover" role="menu" aria-label="Indian stone library">
          <div class="qb-popover__search">
            <input type="search" data-stone-search="1" value="${esc(stoneMenuSearch)}" placeholder="Search granite, quartz, marble, Statuario…" aria-label="Search stones" />
          </div>
          <div class="qb-popover__body" data-pop-scroll="stone">
            ${bodyHtml}
            <p class="qb-popover__empty" ${anyVisible ? 'hidden' : ''}>No stones match your search.</p>
          </div>
          <div class="qb-popover__foot">
            <button type="button" class="btn btn--ghost btn--sm btn--full" data-close-stone="1">Done</button>
          </div>
        </div>`;
    }

    function extraItemRow(cat, step, it, choice) {
      const on = choice.list.includes(it.id);
      const isMulti = step.type === 'multi';
      const maxQty = Math.max(1, Number(step.maxQty) || 100);
      const price = extraPriceText(cat, step, it);
      const thumb = it.image
        ? `<img src="${esc(src(it.image))}" alt="" loading="lazy" />`
        : `<span class="qb-thumb" aria-hidden="true">${esc(String(it.label || '?').slice(0, 1))}</span>`;
      let start = '';
      if (on && isMulti) {
        start = `<label class="qb-count">Starts with <input type="number" min="0" max="${maxQty}" step="1" data-extra-count="${esc(step.id)}/${esc(it.id)}" value="${(choice.qty && choice.qty[it.id]) || 0}" aria-label="Starting quantity of ${esc(it.label)}" /></label>`;
      } else if (on) {
        start = `<label class="qb-start"><input type="radio" name="extra-start-${esc(step.id)}" data-extra-start="${esc(step.id)}/${esc(it.id)}" ${choice.start === it.id ? 'checked' : ''} /> Starting choice</label>`;
      }
      const tags = [it.family && it.family !== 'None' ? it.family : '', it.origin || '', it.tier || ''].filter(Boolean).join(' · ');
      const about = [tags, it.desc || ''].filter(Boolean).join(' — ');
      return `
        <div class="qb-item ${on ? 'is-on' : ''}">
          <label class="qb-tick">
            <input type="checkbox" data-extra-tick="${esc(step.id)}/${esc(it.id)}" ${on ? 'checked' : ''} />
            ${thumb}
            <span><strong>${esc(it.label)}</strong><small>${esc(about)}</small></span>
          </label>
          <span class="qb-price">${esc(price)}</span>
          ${start}
          <button type="button" class="link-btn" data-extra-edit="${esc(step.id)}/${esc(it.id)}" aria-label="Edit ${esc(it.label)}">Edit</button>
        </div>`;
    }

    function extraStepCard(cat, step, number) {
      const ex = extraSetup(cat.id);
      const asked = ex.ask[step.id] !== false;
      const modeBadge = step.type !== 'size' ? `<span class="qb-mode-badge">${esc(MODE_LABELS[step.pricingMode || 'none'] || '')}</span>` : '';
      if (step.type === 'size') {
        const m = cat.measure || {};
        const unit = m.unitLabel || 'unit';
        const chips = [
          `<span>Model: <strong>${esc(MODEL_LABELS[m.model] || m.model)}</strong></span>`,
          `<span>Unit: <strong>${esc(unit)}</strong></span>`,
          `<span>Range: <strong>${m.min ?? 1}–${m.max ?? 100}</strong></span>`,
          m.model === 'area_sqft' ? `<span>Default: <strong>${m.defaultA ?? 8} × ${m.defaultB ?? 6} ft</strong></span>` : `<span>Default: <strong>${m.defaultQty ?? 1} ${esc(unit)}</strong></span>`,
          m.allowCount ? `<span>Qty allowed: <strong>${m.countMin ?? 1}–${m.countMax ?? 6} ${esc(m.qtyLabel || 'units')}</strong></span>` : '',
        ].filter(Boolean);
        return `
          <section class="panel qb-step ${number ? '' : 'is-off'}">
            <header>
              <span class="qb-number" aria-hidden="true">${number || '–'}</span>
              <div><h3>${esc(step.label)}</h3><p>${esc(step.help || 'Customer measurement input for this quote.')}</p>${!asked ? '<p class="qb-skipped">Switched off — default measurements are used automatically.</p>' : ''}</div>
              <div class="qb-ask"><span>Ask the customer</span>${toggle(`data-extra-ask="${esc(step.id)}"`, asked, `Ask the customer about: ${step.label}`)}</div>
            </header>
            <div class="qb-size-summary">${chips.map((c) => `<div class="qb-size-chip">${c}</div>`).join('')}</div>
          </section>`;
      }

      const choice = (ex.choices && ex.choices[step.id]) || { list: [], start: '', qty: {} };
      const items = Array.isArray(step.items) ? step.items : [];
      const validCount = choice.list.filter((id) => items.some((it) => it.id === id)).length;
      const skipped = !asked || number ? '' : validCount === 0 ? 'Nothing is ticked, so customers do not see this question.' : 'Customers have only one choice here, so this question is skipped and that choice is used.';
      const stonePopoverOpen = stoneMenuStep === step.id;
      return `
        <section class="panel qb-step ${number ? '' : 'is-off'}">
          <header>
            <span class="qb-number" aria-hidden="true">${number || '–'}</span>
            <div><h3>${esc(step.label)}${modeBadge}</h3><p>${esc(step.help || '')}</p>${skipped ? `<p class="qb-skipped">${skipped}</p>` : ''}</div>
            <div class="qb-ask"><span>Ask the customer</span>${toggle(`data-extra-ask="${esc(step.id)}"`, asked, `Ask the customer about: ${step.label}`)}</div>
          </header>
          <div class="qb-items">${items.map((it) => extraItemRow(cat, step, it, choice)).join('') || '<p class="qb-none">Nothing here yet.</p>'}</div>
          <div class="qb-step-actions">
            <button type="button" class="qb-add" data-extra-add="${esc(step.id)}">+ Add item</button>
            ${step.type === 'stone' ? `
              <div class="qb-stone-wrap">
                <button type="button" class="qb-stone-btn" data-toggle-stone="${esc(step.id)}" aria-haspopup="menu" aria-expanded="${stonePopoverOpen}">+ Pick from stone library ▾</button>
                ${stonePopoverOpen ? extraStonePopover(cat, step, choice) : ''}
              </div>` : ''}
          </div>
        </section>`;
    }

    function extraEditor(cat) {
      const ex = extraSetup(cat.id);
      const on = Boolean(ex && ex.on);
      const m = cat.measure || {};
      const unit = m.unitLabel || 'unit';
      const baseRate = extraBaseRateOf(cat);
      const groupName = GROUP_LABEL[cat.group] || cat.group || 'Custom';
      let n = 0;
      const cards = () => (cat.steps || []).map((step) => extraStepCard(cat, step, PLAN.asksExtra(draft, pkgId, cat.id, step.id) ? (n += 1) : 0)).join('');
      return `
        <section class="panel qb-part qb-extra-head">
          <div class="qb-extra-top">
            <label class="qb-extra-cover" title="Click to upload or replace cover photo">
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" data-extra-cover="${esc(cat.id)}" hidden />
              ${cat.image ? `<img src="${esc(src(cat.image))}" alt="" />` : `<span class="qb-extra-cover__init">${esc(cat.title.slice(0, 1))}</span>`}
              <span class="qb-extra-cover__lbl">${cat.image ? 'Replace' : 'Add photo'}</span>
            </label>
            <div class="qb-extra-meta">
              <h3>${esc(cat.title)} in ${esc(pkgName())}</h3>
              <p>${esc(cat.text || (on ? 'Customers with this package can get this quote.' : 'Switched off for this package.'))}</p>
              <div class="qb-extra-badges">
                <span class="qb-badge qb-badge--navy">${esc(groupName)}</span>
                <span class="qb-badge">${esc(MODEL_LABELS[m.model] || m.model)} · ${esc(unit)}</span>
                <span class="qb-badge qb-badge--gold">${on ? 'Active in ' + esc(pkgName()) : 'Off in ' + esc(pkgName())}</span>
              </div>
            </div>
            <div class="qb-ask">
              <span>${on ? 'On' : 'Off'}</span>
              ${toggle('data-extra-on="1"', on, `Offer ${cat.title} in ${pkgName()}`)}
            </div>
          </div>
          <div class="qb-extra-bar">
            <label class="qb-extra-rate">
              Base rate (₹/${esc(unit)})
              <input type="number" min="0" max="10000000" step="1" data-extra-base="${esc(cat.id)}" value="${baseRate}" aria-label="Base rate for ${esc(cat.title)}" />
            </label>
            <div class="qb-extra-actions">
              <button type="button" class="btn btn--ghost btn--sm" data-extra-apply-all="${esc(cat.id)}">Apply to all packages</button>
              ${on ? `<button type="button" class="btn btn--ghost btn--sm" data-extra-remove-pkg="${esc(cat.id)}">Remove from package</button>` : ''}
              <button type="button" class="btn btn--danger btn--sm" data-extra-delete="${esc(cat.id)}">Delete category</button>
            </div>
          </div>
        </section>
        ${on ? cards() : ''}`;
    }

    /* ---- Category Dropdown Popover (+ Add category ▾) ---- */
    function categoryPopover() {
      const q = catMenuSearch.trim().toLowerCase();
      let anyVisible = false;

      let coreHasVisible = false;
      const coreRows = BUILTINS.map((id) => {
        const on = setup()[id].on;
        const searchHay = `${PART_TITLES[id]} core quote`.toLowerCase();
        const hit = !q || searchHay.includes(q);
        if (hit) {
          coreHasVisible = true;
          anyVisible = true;
        }
        return `
          <button type="button" role="menuitemcheckbox" aria-checked="${on}" class="qb-popover__item ${on ? 'is-checked' : ''}" data-menu-core="${id}" data-search-text="${esc(searchHay)}" ${hit ? '' : 'hidden'}>
            <span class="qb-popover__check" aria-hidden="true">${on ? '✓' : ''}</span>
            <span class="qb-popover__label"><strong>${esc(PART_TITLES[id])}</strong><small>Core quotation flow</small></span>
            <span class="qb-popover__tag">${on ? 'On' : 'Off'}</span>
          </button>`;
      }).join('');

      const presetGroupsHtml = (CATALOG.groups || [])
        .filter((g) => g.id !== 'core')
        .map((g) => {
          const allPresets = (CATALOG.presets || []).filter((p) => p.group === g.id);
          if (!allPresets.length) return '';
          let groupHasVisible = false;
          const rows = allPresets
            .map((p) => {
              const existing = extrasList().find((c) => c.id === p.id || c.presetId === p.id);
              const checked = Boolean(existing && isPartOn(existing.id));
              const hasStone = (p.steps || []).some((s) => s.type === 'stone');
              const sub = [MODEL_LABELS[p.measure && p.measure.model] || '', hasStone ? 'Stone options' : ''].filter(Boolean).join(' · ');
              const searchHay = `${p.title} ${p.text || ''} ${g.label}`.toLowerCase();
              const hit = !q || searchHay.includes(q);
              if (hit) {
                groupHasVisible = true;
                anyVisible = true;
              }
              return `
                <button type="button" role="menuitemcheckbox" aria-checked="${checked}" class="qb-popover__item ${checked ? 'is-checked' : ''}" data-menu-preset="${esc(p.id)}" data-search-text="${esc(searchHay)}" ${hit ? '' : 'hidden'}>
                  <span class="qb-popover__check" aria-hidden="true">${checked ? '✓' : ''}</span>
                  <span class="qb-popover__label"><strong>${esc(p.title)}</strong><small>${esc(sub || p.text || '')}</small></span>
                  <span class="qb-popover__tag">${checked ? 'On' : existing ? 'Off' : 'Add'}</span>
                </button>`;
            })
            .join('');
          return `<div class="qb-popover__group" data-pop-group ${groupHasVisible ? '' : 'hidden'}>${esc(g.label)}</div>${rows}`;
        })
        .join('');

      const customAdded = extrasList().filter((c) => !c.presetId);
      let customHasVisible = false;
      const customHtml = customAdded.length
        ? (() => {
            const rows = customAdded
              .map((c) => {
                const checked = isPartOn(c.id);
                const searchHay = `${c.title} ${c.text || ''} custom`.toLowerCase();
                const hit = !q || searchHay.includes(q);
                if (hit) {
                  customHasVisible = true;
                  anyVisible = true;
                }
                return `
                  <button type="button" role="menuitemcheckbox" aria-checked="${checked}" class="qb-popover__item ${checked ? 'is-checked' : ''}" data-menu-custom-toggle="${esc(c.id)}" data-search-text="${esc(searchHay)}" ${hit ? '' : 'hidden'}>
                    <span class="qb-popover__check" aria-hidden="true">${checked ? '✓' : ''}</span>
                    <span class="qb-popover__label"><strong>${esc(c.title)}</strong><small>${esc(MODEL_LABELS[c.measure && c.measure.model] || 'Custom')}</small></span>
                    <span class="qb-popover__tag">${checked ? 'On' : 'Off'}</span>
                  </button>`;
              })
              .join('');
            return `<div class="qb-popover__group" data-pop-group ${customHasVisible ? '' : 'hidden'}>Custom categories</div>${rows}`;
          })()
        : '';

      const allHtml = `${coreRows ? `<div class="qb-popover__group" data-pop-group ${coreHasVisible ? '' : 'hidden'}>Core quotes</div>${coreRows}` : ''}${presetGroupsHtml}${customHtml}`;
      return `
        <div class="qb-popover qb-cat-popover" role="menu" aria-label="Manage categories">
          <div class="qb-popover__search">
            <input type="search" data-cat-search="1" value="${esc(catMenuSearch)}" placeholder="Search 22+ categories (foyer, TV, stone…)" aria-label="Search categories" />
          </div>
          <div class="qb-popover__body" data-pop-scroll="cat">
            ${allHtml}
            <p class="qb-popover__empty" ${anyVisible ? 'hidden' : ''}>No categories match your search.</p>
          </div>
          <div class="qb-popover__foot">
            <button type="button" class="btn btn--sm qb-popover__create" data-open-custom="1">+ Create custom category…</button>
          </div>
        </div>`;
    }

    /* ---- Flow preview (ALL enabled + disabled built-in and extra categories) ---- */
    function flowSteps(part) {
      return PLAN.STEPS[part].map((step) => {
        const asked = PLAN.asks(draft, pkgId, part, step.id);
        const words = step.kinds
          .map((kind) => {
            const choice = setup()[part][kind];
            const names = choice.list.map((id) => (choice.own && choice.own[id] && choice.own[id].label) || nameOf(kind, item(kind, id)));
            if (kind === 'hardware') {
              const counts = choice.list.filter((id) => choice.qty[id]).map((id) => `${item(kind, id).label} × ${choice.qty[id]}`);
              return asked ? names.join(', ') : counts.length ? `Always included: ${counts.join(', ')}` : '';
            }
            if (asked) return `${{ widths: 'Width: ', heights: 'Height: ' }[kind] || ''}${names.join(', ')}`;
            const start = choice.start && names[choice.list.indexOf(choice.start)];
            return start ? `Uses ${start}` : '';
          })
          .filter(Boolean)
          .join(' · ');
        return { ...step, asked, words, title: HELP[part][step.id][0] };
      });
    }

    function extraFlowSteps(cat) {
      const ex = extraSetup(cat.id);
      return (cat.steps || []).map((step) => {
        const asked = PLAN.asksExtra(draft, pkgId, cat.id, step.id);
        let words = '';
        if (step.type === 'size') {
          const m = cat.measure || {};
          words = m.model === 'area_sqft' ? `${m.defaultA ?? 8} × ${m.defaultB ?? 6} ft` : `${m.defaultQty ?? 1} ${m.unitLabel || 'unit'}`;
        } else {
          const ch = (ex.choices && ex.choices[step.id]) || { list: [], qty: {} };
          const items = step.items || [];
          const names = ch.list.map((id) => (items.find((i) => i.id === id) || {}).label).filter(Boolean);
          if (step.type === 'multi') {
            const counts = ch.list.filter((id) => ch.qty && ch.qty[id]).map((id) => `${(items.find((i) => i.id === id) || {}).label} × ${ch.qty[id]}`);
            words = asked ? names.slice(0, 5).join(', ') + (names.length > 5 ? ` +${names.length - 5}` : '') : counts.length ? `Included: ${counts.join(', ')}` : '';
          } else if (asked) {
            words = names.slice(0, 5).join(', ') + (names.length > 5 ? ` +${names.length - 5}` : '');
          } else if (ch.start) {
            const startItem = items.find((i) => i.id === ch.start);
            words = startItem ? `Uses ${startItem.label}` : '';
          }
        }
        return { ...step, asked, words, title: step.label };
      });
    }

    function flowPanel() {
      const totalCats = BUILTINS.length + extrasList().length;
      const activeCount = allActiveCount();
      const renderBlock = (id, title, isOn, steps) => {
        const cls = `${isOn ? '' : 'is-off'} ${tab === id ? 'is-active' : ''}`.trim();
        if (!isOn) return `<section class="${cls}"><h4>${esc(title)}</h4><p>Not offered in this package</p></section>`;
        let n = 0;
        const shown = steps.filter((s) => s.asked || s.words);
        return `
          <section class="${cls}">
            <h4>${esc(title)} <span>${plural(steps.filter((s) => s.asked).length, 'question')}</span></h4>
            <ol>${shown.map((s) => `<li class="${s.asked ? '' : 'is-skipped'}"><b>${s.asked ? (n += 1) : '–'}</b><div><strong>${esc(s.title)}</strong><small>${esc(s.words) || 'The customer fills this in'}</small></div></li>`).join('')}</ol>
          </section>`;
      };
      const blocks = [
        ...BUILTINS.map((id) => renderBlock(id, PART_TITLES[id], setup()[id].on, flowSteps(id))),
        ...extrasList().map((cat) => renderBlock(cat.id, cat.title, isPartOn(cat.id), extraFlowSteps(cat))),
      ];
      return `
        <h3>What ${esc(pkgName())} customers see</h3>
        <p>Home → Rooms → Package → Their details → Know your quote</p>
        <p class="qb-flow__summary">${activeCount} of ${totalCats} ${totalCats === 1 ? 'category' : 'categories'} active in ${esc(pkgName())}</p>
        ${blocks.join('')}
        <a class="btn btn--ghost btn--full" href="/calculator.html?pkg=${pkgId}" target="_blank" rel="noopener">Open the customer page ↗</a>
        <small>The customer page shows the saved version.</small>`;
    }

    /* ---- Main render ---- */
    function render() {
      const y = window.scrollY;
      const active = document.activeElement;
      const [focusKey] = active && container.contains(active) ? Object.keys(active.dataset) : [];
      const focusVal = focusKey && active.dataset[focusKey];
      const openDetails = [...container.querySelectorAll('.qb-looks[open]')].map((d) => d.dataset.looksOf);
      const prevCatScroll = find('[data-pop-scroll="cat"]')?.scrollTop || 0;
      const prevStoneScroll = find('[data-pop-scroll="stone"]')?.scrollTop || 0;

      /* Fall back if current tab was deleted */
      if (tab !== 'card' && !BUILTINS.includes(tab) && !extraCat(tab)) tab = 'kitchen';

      const summary = (id) => {
        const names = [
          ...BUILTINS.filter((p) => draft.packages[id][p].on).map((p) => PART_TITLES[p]),
          ...extrasList().filter((c) => isPartOn(c.id, id)).map((c) => c.title),
        ];
        if (!names.length) return 'No quotes switched on';
        return names.length <= 4 ? names.join(' · ') : `${names.slice(0, 3).join(' · ')} + ${names.length - 3} more`;
      };

      const activeTabBtns = [
        ...BUILTINS.map((id) => {
          const off = !setup()[id].on;
          return `<button type="button" data-tab="${id}" aria-pressed="${tab === id}" class="${off ? 'is-off-tab' : ''}">${esc(PART_TITLES[id])}${off ? ' <em class="qb-tab-off">off</em>' : ''}</button>`;
        }),
        ...extrasList().map((cat) => {
          const off = !isPartOn(cat.id);
          return `<button type="button" data-tab="${esc(cat.id)}" aria-pressed="${tab === cat.id}" class="${off ? 'is-off-tab' : ''}">${esc(cat.title)}${off ? ' <em class="qb-tab-off">off</em>' : ''}</button>`;
        }),
        `<button type="button" data-tab="card" aria-pressed="${tab === 'card'}">Package card</button>`,
      ].join('');

      const activeCat = extraCat(tab);
      const mainHtml = tab === 'card' ? cardEditor() : activeCat ? extraEditor(activeCat) : partEditor(tab);
      const zeroActive = allActiveCount() === 0;

      container.innerHTML = `
        <div class="pr-toolbar qb-toolbar">
          <span class="qb-status" role="status"></span>
          <div>
            <button type="button" class="btn btn--ghost" data-do="original">Restore original</button>
            <button type="button" class="btn btn--ghost" data-do="discard">Discard changes</button>
            <button type="button" class="btn btn--primary" data-do="save">Save &amp; publish</button>
          </div>
        </div>
        <div class="qb-problems" role="alert" tabindex="-1" ${notes.length ? '' : 'hidden'}>
          <strong>Please fix this before saving:</strong>
          <ul>${notes.map((n) => `<li><button type="button" class="link-btn" data-problem="${esc(n.pkgId)}/${esc(n.part)}">${esc(n.text)}</button></li>`).join('')}</ul>
        </div>
        ${zeroActive ? `<div class="qb-warning-banner" role="status">${esc(pkgName())} currently has zero active quote categories. Turn on at least one quote from the tabs or "+ Add category" before saving.</div>` : ''}
        <div class="qb-packages" role="group" aria-label="Package to edit">
          ${packages.map((p) => `
            <button type="button" data-package="${p.id}" aria-pressed="${p.id === pkgId}">
              <strong>${esc(p.name)}</strong><span>${esc(p.priceMark)}</span><small>${esc(summary(p.id))}</small>
            </button>`).join('')}
        </div>
        <nav class="qb-tabs" aria-label="Part of the quotation">
          ${activeTabBtns}
          <div class="qb-tab-add-wrap">
            <button type="button" class="qb-add-cat-btn" data-toggle-cat-menu="1" aria-haspopup="menu" aria-expanded="${catMenuOpen}">+ Add category ▾</button>
            ${catMenuOpen ? categoryPopover() : ''}
          </div>
        </nav>
        <div class="qb-work">
          <div class="qb-main">${mainHtml}</div>
          <aside class="panel qb-flow">${flowPanel()}</aside>
        </div>
        <dialog class="qb-dialog" aria-labelledby="qbDialogTitle"></dialog>`;

      find('.qb-dialog').addEventListener('close', () => (editing = null));
      container.querySelectorAll('.qb-looks').forEach((d) => (d.open = openDetails.includes(d.dataset.looksOf)));
      if (find('[data-pop-scroll="cat"]')) find('[data-pop-scroll="cat"]').scrollTop = prevCatScroll;
      if (find('[data-pop-scroll="stone"]')) find('[data-pop-scroll="stone"]').scrollTop = prevStoneScroll;
      sync();
      window.scrollTo({ top: y, behavior: 'auto' });

      if (focusKey) {
        const again = [...container.querySelectorAll('button, input, select')].find((el) => el.dataset[focusKey] === focusVal);
        if (again) again.focus({ preventScroll: true });
      }
    }

    function sync() {
      const dirty = isDirty();
      const status = find('.qb-status');
      if (!status) return;
      status.classList.toggle('is-pending', dirty);
      status.textContent = busy
        ? 'Saving…'
        : dirty
          ? 'Changes not saved yet'
          : saved.plan_at
            ? `Live since ${new Date(saved.plan_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
            : 'Original setup is live';
      find('[data-do="save"]').disabled = busy || !dirty;
      find('[data-do="discard"]').disabled = busy || !dirty;
    }

    function syncText() {
      sync();
      const flow = find('.qb-flow');
      if (!flow) return;
      const panel = document.createElement('div');
      panel.innerHTML = flowPanel();
      if (panel.innerHTML !== flow.innerHTML) flow.innerHTML = panel.innerHTML;
    }

    /* Filter popover items in DOM without blurring search box */
    function filterPopoverInPlace(popoverEl, query) {
      if (!popoverEl) return;
      const q = query.trim().toLowerCase();
      let currentGroup = null;
      let groupVisible = 0;
      const body = popoverEl.querySelector('.qb-popover__body');
      if (!body) return;
      [...body.children].forEach((el) => {
        if (el.hasAttribute('data-pop-group')) {
          if (currentGroup) currentGroup.hidden = groupVisible === 0;
          currentGroup = el;
          groupVisible = 0;
        } else if (el.classList.contains('qb-popover__item')) {
          const hay = (el.dataset.searchText || el.textContent).toLowerCase();
          const hit = !q || hay.includes(q);
          el.hidden = !hit;
          if (hit) groupVisible += 1;
        }
      });
      if (currentGroup) currentGroup.hidden = groupVisible === 0;
      let empty = body.querySelector('.qb-popover__empty');
      const anyVisible = [...body.querySelectorAll('.qb-popover__item')].some((el) => !el.hidden);
      if (!anyVisible) {
        if (!empty) {
          empty = document.createElement('p');
          empty.className = 'qb-popover__empty';
          body.appendChild(empty);
        }
        empty.textContent = 'No matches found.';
        empty.hidden = false;
      } else if (empty) {
        empty.hidden = true;
      }
    }

    /* ---- Built-in item modal ---- */
    function openItem(kind, id) {
      const meta = KINDS[kind];
      const it = id ? item(kind, id) : null;
      editing = { mode: 'builtin', kind, id, photo: null };
      const part = tab;
      const field = (key, label, { area = false, max = 200, hint = '' } = {}) => `
        <label>${label}${area
          ? `<textarea name="${key}" rows="${key === 'looks' ? 5 : 2}" maxlength="${max}">${esc(key === 'looks' ? (it ? it.looks.join('\n') : '') : it && it[key])}</textarea>`
          : `<input type="text" name="${key}" maxlength="${max}" value="${esc(it && it[key])}" />`}${hint ? `<small>${hint}</small>` : ''}</label>`;
      const price = meta.price;
      const priceField = () => {
        const now = it ? priceOf(kind, id, part) : null;
        const value = now == null ? (price.percent ? 0 : price.needed ? '' : 0) : price.percent ? toPercent(now) : now;
        const limits = price.percent ? 'min="-90" max="900" step="0.01"' : `min="${price.min}" max="${price.max}" step="${price.step}"`;
        const where =
          kind === 'hardware'
            ? { kitchen: 'Added for each kitchen.', wardrobe: 'Added for each wardrobe.', ceiling: 'Added once for the home.' }[part]
            : price.percent
              ? 'Use 5 to add 5%, −5 to take off 5%, or 0 for no change.'
              : meta.priceIn && !meta.priceIn.includes(part)
                ? 'Used for wardrobes. The kitchen price does not change with the finish.'
                : '';
        return `<label>${price.label}<input type="number" name="price" required ${limits} value="${value}" />${where ? `<small>${where}</small>` : ''}</label>`;
      };
      const ticks = (name, list, on) => `<div class="qb-checks">${list.map((o) => `<label><input type="checkbox" name="${name}" value="${o.id}" ${on(o) ? 'checked' : ''} /> ${esc(o.label)}</label>`).join('')}</div>`;
      const fields = [];
      if (!meta.unnamed) fields.push(field('label', 'Name', { max: 60 }));
      fields.push(priceField());
      if (kind === 'finishes') {
        fields.push(
          field('proTip', 'Short description', { area: true }),
          field('looks', 'Looks the customer can pick, one on each line', { area: true, max: 1200, hint: 'For example: Matte, High gloss, Wood grain. Leave empty if there is only one.' }),
          `<fieldset><legend>Boards it can be used with</legend>${ticks('fits', draft.items.boards, (b) => !it || it.allowedCores.includes(b.id))}</fieldset>`
        );
      } else if (kind === 'boards') {
        fields.push(
          field('desc', 'Short description', { area: true, max: 300 }),
          field('proTip', 'Good for (shown for wardrobes)'),
          field('kitchenTip', 'Good for (shown for kitchens)'),
          `<fieldset><legend>Finishes that can go on it</legend>${ticks('fits', draft.items.finishes, (f) => !it || f.allowedCores.includes(id))}</fieldset>`
        );
      } else {
        fields.push(field(meta.about, 'Short description', { area: true, max: meta.about === 'desc' ? 300 : 200 }));
        if (kind === 'doors') fields.push(field('tip', 'Tip under the description'));
        if (kind === 'hardware') {
          const places = Object.entries(PART_TITLES).map(([value, label]) => ({ id: value, label }));
          fields.push(`<fieldset><legend>Can be offered in</legend>${ticks('parts', places, (o) => (it ? it.parts.includes(o.id) : o.id === part))}</fieldset>`);
        }
      }
      if (meta.photo) {
        fields.push(`
          <div class="qb-photo">
            <span class="qb-photo__now">${it && it.image ? `<img src="${esc(src(it.image))}" alt="" />` : 'No photo'}</span>
            <label>Photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/avif" /><small>A wide photo looks best. Without one, the first letter of the name is shown.</small></label>
          </div>`);
      }
      const dialog = find('.qb-dialog');
      dialog.innerHTML = `
        <form method="dialog" novalidate>
          <div class="qb-dialog__body">
            <h3 id="qbDialogTitle">${it ? `Edit ${esc(nameOf(kind, it))}` : `Add a new ${oneOf(kind)}`}</h3>
            <p>${it ? 'This changes it in every package that offers it.' : `It will be ticked for ${esc(pkgName())}. You can tick it in the other packages too.`}</p>
            ${fields.join('')}
            <p class="form-error" role="alert"></p>
          </div>
          <div class="qb-dialog__foot">
            ${it && it.added ? '<button type="button" class="btn btn--danger" data-do="remove">Delete</button>' : ''}
            <button type="button" class="btn btn--ghost" data-do="close">Cancel</button>
            <button type="submit" class="btn btn--primary">${it ? 'Update' : 'Add'}</button>
          </div>
        </form>`;
      dialog.showModal();
      dialog.querySelector('input, textarea').focus();
    }

    /* ---- Extra category item modal ---- */
    function openExtraItem(stepId, itemId) {
      const cat = extraCat(tab);
      const step = cat && (cat.steps || []).find((s) => s.id === stepId);
      if (!cat || !step) return;
      const it = itemId ? (step.items || []).find((i) => i.id === itemId) : null;
      editing = { mode: 'extraItem', catId: cat.id, stepId, id: itemId || null, photo: null };
      const mode = step.pricingMode || 'none';
      const unit = (cat.measure && cat.measure.unitLabel) || 'unit';

      let priceFieldHtml = '';
      if (mode !== 'none') {
        const currentVal = it ? extraItemPriceOf(cat, step, it) : mode === 'multiplier' ? 1 : 0;
        const label =
          mode === 'multiplier'
            ? 'Price adjustment (%)'
            : mode === 'rate'
              ? `Rate (₹ per ${esc(unit)})`
              : mode === 'addon_per_unit'
                ? `Add-on (₹ per ${esc(unit)})`
                : 'Flat add-on price (₹)';
        const val = mode === 'multiplier' ? toPercent(currentVal) : currentVal;
        const limits = mode === 'multiplier' ? 'min="-90" max="900" step="0.01"' : 'min="0" max="10000000" step="1"';
        const hint = mode === 'multiplier' ? 'Use 5 to add 5%, −5 to take off 5%, or 0 for no change.' : '';
        priceFieldHtml = `<label>${label}<input type="number" name="price" required ${limits} value="${val}" />${hint ? `<small>${hint}</small>` : ''}</label>`;
      }

      const familyOptions = (CATALOG.stoneFamilies || []).map((f) => f.label);
      const dialog = find('.qb-dialog');
      dialog.innerHTML = `
        <form method="dialog" novalidate>
          <div class="qb-dialog__body">
            <h3 id="qbDialogTitle">${it ? `Edit ${esc(it.label)}` : `Add item to ${esc(step.label)}`}</h3>
            <p>${it ? 'Updates this option across every package using it.' : `It will be added and ticked for ${esc(pkgName())}.`}</p>
            <label>Name<input type="text" name="label" maxlength="60" required value="${esc(it && it.label)}" /></label>
            ${priceFieldHtml}
            <label>Short description<textarea name="desc" rows="2" maxlength="300">${esc(it && it.desc)}</textarea></label>
            <div class="qb-dialog-grid">
              <label>Tier badge (optional)<input type="text" name="tier" maxlength="24" placeholder="e.g., ₹₹ or ₹₹₹" value="${esc(it && it.tier)}" /></label>
              ${step.type === 'stone' ? `
                <label>Stone family
                  <select name="family">
                    <option value="">Select family…</option>
                    ${familyOptions.map((f) => `<option value="${esc(f)}" ${it && it.family === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}
                    <option value="None" ${it && it.family === 'None' ? 'selected' : ''}>None (Opt-out)</option>
                  </select>
                </label>` : ''}
            </div>
            ${step.type === 'stone' ? `<label>Origin / source (optional)<input type="text" name="origin" maxlength="60" placeholder="e.g., Chimakurthy, Andhra Pradesh" value="${esc(it && it.origin)}" /></label>` : ''}
            ${step.type === 'finish' ? `<label>Looks (one per line, optional)<textarea name="looks" rows="4" maxlength="1200" placeholder="Matte&#10;High gloss&#10;Wood grain">${esc(it && Array.isArray(it.looks) ? it.looks.join('\n') : '')}</textarea></label>` : ''}
            <div class="qb-photo">
              <span class="qb-photo__now">${it && it.image ? `<img src="${esc(src(it.image))}" alt="" />` : 'No photo'}</span>
              <label>Photo (optional)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/avif" /><small>Replaces thumbnail shown in the calculator.</small></label>
            </div>
            <p class="form-error" role="alert"></p>
          </div>
          <div class="qb-dialog__foot">
            ${it ? '<button type="button" class="btn btn--danger" data-do="remove">Delete</button>' : ''}
            <button type="button" class="btn btn--ghost" data-do="close">Cancel</button>
            <button type="submit" class="btn btn--primary">${it ? 'Update' : 'Add'}</button>
          </div>
        </form>`;
      dialog.showModal();
      dialog.querySelector('input[name="label"]').focus();
    }

    /* ---- Create custom category modal ---- */
    function openCustomCategory() {
      catMenuOpen = false;
      stoneMenuStep = '';
      render();
      editing = { mode: 'customCat', photo: null };
      const groups = (CATALOG.groups || []).filter((g) => g.id !== 'core');
      const dialog = find('.qb-dialog');
      dialog.innerHTML = `
        <form method="dialog" novalidate>
          <div class="qb-dialog__body">
            <h3 id="qbDialogTitle">Create custom category</h3>
            <p>Add a tailored quotation category to ${esc(pkgName())}. You can edit every step, option, stone, and price afterwards.</p>
            <label>Category Title *<input type="text" name="title" maxlength="60" required placeholder="e.g., Home Office Library" /></label>
            <div class="qb-dialog-grid">
              <label>Group
                <select name="group">
                  ${groups.map((g) => `<option value="${esc(g.id)}">${esc(g.label)}</option>`).join('')}
                </select>
              </label>
              <label>Measurement model
                <select name="measureModel">
                  <option value="area_sqft">Area (Width × Height / L × B)</option>
                  <option value="linear_ft">Running length (rft)</option>
                  <option value="unit_count">Unit count</option>
                  <option value="style_only">Style / scope only</option>
                </select>
              </label>
            </div>
            <div class="qb-dialog-grid">
              <label>Unit label<input type="text" name="unitLabel" maxlength="24" value="sq ft" placeholder="sq ft / rft / unit" /></label>
              <label>Base rate (₹)<input type="number" name="baseRate" min="0" max="10000000" step="1" required value="1200" /></label>
            </div>
            <label>Short description (optional)<textarea name="text" rows="2" maxlength="200" placeholder="Shown on the category card in the customer calculator"></textarea></label>
            <fieldset>
              <legend>Steps to include</legend>
              <div class="qb-checks">
                <label><input type="checkbox" name="includeMaterial" checked /> Material / board step</label>
                <label><input type="checkbox" name="includeFinish" checked /> Finish step</label>
                <label><input type="checkbox" name="includeStone" /> Stone library step</label>
                <label><input type="checkbox" name="includeAddons" checked /> Add-ons step</label>
              </div>
            </fieldset>
            <div class="qb-photo">
              <span class="qb-photo__now">No photo</span>
              <label>Cover photo (optional)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/avif" /><small>Optional. A clean studio fallback image is used if left empty.</small></label>
            </div>
            <p class="form-error" role="alert"></p>
          </div>
          <div class="qb-dialog__foot">
            <button type="button" class="btn btn--ghost" data-do="close">Cancel</button>
            <button type="submit" class="btn btn--primary">Create category</button>
          </div>
        </form>`;
      dialog.showModal();
      const modelSelect = dialog.querySelector('select[name="measureModel"]');
      const unitInput = dialog.querySelector('input[name="unitLabel"]');
      const rateInput = dialog.querySelector('input[name="baseRate"]');
      modelSelect.addEventListener('change', () => {
        const defaults = {
          area_sqft: ['sq ft', 1200],
          linear_ft: ['rft', 3500],
          unit_count: ['unit', 25000],
          style_only: ['space', 40000],
        };
        const [u, r] = defaults[modelSelect.value] || ['sq ft', 1200];
        unitInput.value = u;
        rateInput.value = r;
      });
      dialog.querySelector('input[name="title"]').focus();
    }

    function newId(name) {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'item';
      return `${slug}-${Math.random().toString(36).slice(2, 7).padEnd(5, '0')}`;
    }

    function submitCustomCategory(form) {
      const error = form.querySelector('.form-error');
      const title = form.elements.title.value.replace(/[<>]/g, ' ').replace(/[ \t]+/g, ' ').trim();
      if (!title) {
        error.textContent = 'Please enter a category title.';
        return form.elements.title.focus();
      }
      const baseRateEl = form.elements.baseRate;
      if (!baseRateEl.validity.valid || baseRateEl.value === '') {
        error.textContent = 'Please enter a valid base rate.';
        return baseRateEl.focus();
      }
      let id = slugify(title) || 'custom-category';
      if (PLAN.RESERVED_IDS.includes(id) || extrasList().some((c) => c.id === id)) {
        id = `${id.slice(0, 36)}-${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`;
      }
      const cat = CATALOG.cloneCustom({
        id,
        title,
        group: form.elements.group.value,
        measureModel: form.elements.measureModel.value,
        unitLabel: form.elements.unitLabel.value.replace(/[<>]/g, ' ').trim() || undefined,
        baseRate: baseRateEl.valueAsNumber,
        text: form.elements.text.value.replace(/[<>]/g, ' ').trim() || undefined,
        includeMaterial: form.elements.includeMaterial.checked,
        includeFinish: form.elements.includeFinish.checked,
        includeStone: form.elements.includeStone.checked,
        includeAddons: form.elements.includeAddons.checked,
      });
      if (!cat) {
        error.textContent = 'Could not create category. Check the title and try again.';
        return;
      }
      /* Normalize any stone bestFor array to string so server.py accepts cleanly */
      (cat.steps || []).forEach((s) => {
        (s.items || []).forEach((it) => {
          if (Array.isArray(it.bestFor)) it.bestFor = it.bestFor.join(', ').slice(0, 120);
        });
      });
      const added = PLAN.addExtra(draft, cat, { onFor: pkgId });
      seedExtraPrices(added.cat, added.defaultPricing);
      if (editing.photo) {
        photos.set(`cover:${added.cat.id}`, editing.photo);
        added.cat.image = URL.createObjectURL(editing.photo);
      }
      tab = added.cat.id;
      form.closest('dialog').close();
      onToast(`Created "${added.cat.title}" in ${pkgName()}.`);
      changed();
    }

    function submitExtraItem(form) {
      const { catId, stepId, id } = editing;
      const cat = extraCat(catId);
      const step = cat && (cat.steps || []).find((s) => s.id === stepId);
      if (!cat || !step) return;
      const error = form.querySelector('.form-error');
      const text = (name) => (form.elements[name] ? form.elements[name].value.replace(/[<>]/g, ' ').replace(/[ \t]+/g, ' ').trim() : undefined);
      const label = text('label');
      if (!label) {
        error.textContent = 'Please enter a name.';
        return form.elements.label.focus();
      }
      const dup = (step.items || []).find((o) => o.id !== id && o.label.toLowerCase() === label.toLowerCase());
      if (dup) {
        error.textContent = `There is already an option called ${dup.label}.`;
        return form.elements.label.focus();
      }
      const mode = step.pricingMode || 'none';
      if (mode !== 'none' && (!form.elements.price.validity.valid || form.elements.price.value === '')) {
        error.textContent = 'Please enter a valid number for the price.';
        return form.elements.price.focus();
      }

      const it = id ? step.items.find((o) => o.id === id) : { id: newId(label), label };
      it.label = label;
      const desc = text('desc');
      if (desc !== undefined) it.desc = desc.replace(/\s*\n\s*/g, ' ').slice(0, 300);
      const tier = text('tier');
      if (tier !== undefined) it.tier = tier.slice(0, 24);
      if (step.type === 'stone') {
        const fam = text('family');
        if (fam !== undefined) it.family = fam.slice(0, 40);
        const orig = text('origin');
        if (orig !== undefined) it.origin = orig.slice(0, 60);
      }
      if (step.type === 'finish' && form.elements.looks) {
        it.looks = [...new Set(form.elements.looks.value.split('\n').map((l) => l.replace(/[<>]/g, ' ').trim().slice(0, 40)).filter(Boolean))].slice(0, 30);
      }
      if (!id) {
        if (!Array.isArray(step.items)) step.items = [];
        step.items.push(it);
      }
      if (mode !== 'none') {
        const priceVal = mode === 'multiplier' ? Number((1 + form.elements.price.valueAsNumber / 100).toFixed(4)) : form.elements.price.valueAsNumber;
        if (mode !== 'multiplier') it.defaultRate = Math.max(0, priceVal);
        cat.defaultPricing = cat.defaultPricing || {};
        cat.defaultPricing.stepPrices = cat.defaultPricing.stepPrices || {};
        cat.defaultPricing.stepPrices[stepId] = cat.defaultPricing.stepPrices[stepId] || {};
        cat.defaultPricing.stepPrices[stepId][it.id] = priceVal;
        setExtraPrice(catId, `stepPrices.${stepId}.${it.id}`, priceVal);
      }
      if (editing.photo) {
        photos.set(`ext:${catId}:${stepId}:${it.id}`, editing.photo);
        it.image = URL.createObjectURL(editing.photo);
        it.alt = it.label;
      }
      if (!id) {
        const ex = extraSetup(catId);
        ex.choices[stepId] = ex.choices[stepId] || (step.type === 'multi' ? { list: [], qty: {} } : { list: [], start: '' });
        if (!ex.choices[stepId].list.includes(it.id)) ex.choices[stepId].list.push(it.id);
        if (step.type !== 'multi' && !ex.choices[stepId].start) ex.choices[stepId].start = it.id;
      }
      form.closest('dialog').close();
      changed();
    }

    function submitItem(form) {
      if (!editing) return;
      if (editing.mode === 'customCat') return submitCustomCategory(form);
      if (editing.mode === 'extraItem') return submitExtraItem(form);

      const { kind, id } = editing;
      const meta = KINDS[kind];
      const error = form.querySelector('.form-error');
      const text = (name) => (form.elements[name] ? form.elements[name].value.replace(/[<>]/g, ' ').replace(/[ \t]+/g, ' ').trim() : undefined);
      const fail = (message, name) => {
        error.textContent = message;
        form.elements[name].focus();
      };
      const label = meta.unnamed ? '' : text('label');
      if (!meta.unnamed && !label) return fail('Please enter a name.', 'label');
      const same = draft.items[kind].find((o) => o.id !== id && !meta.unnamed && o.label.toLowerCase() === label.toLowerCase());
      if (same) return fail(`There is already a ${meta.one} called ${same.label}.`, 'label');
      const amount = form.elements.price;
      if (!amount.validity.valid || amount.value === '') {
        return fail(amount.validity.valueMissing || amount.value === '' ? 'Please enter a number here.' : amount.validationMessage, 'price');
      }

      const places = [...form.querySelectorAll('[name="parts"]:checked')].map((box) => box.value);
      if (kind === 'hardware' && !places.length) {
        error.textContent = 'Please choose where it can be offered.';
        return;
      }

      const it = id ? item(kind, id) : { ...PLAN.blank(kind), id: newId(label || `${amount.value}-ft`), added: true };
      if (!meta.unnamed) it.label = label;
      ['proTip', 'desc', 'tip', 'note', 'kitchenTip'].forEach((key) => {
        const value = text(key);
        if (value === undefined || (value === '' && it[key] === undefined)) return;
        it[key] = value.replace(/\s*\n\s*/g, ' ');
      });
      if (kind === 'finishes') {
        const before = it.looks;
        it.looks = [...new Set(text('looks').split('\n').map((l) => l.trim().slice(0, 40)).filter(Boolean))].slice(0, 30);
        followLooks(it.id, before, it.looks);
      }
      if (!id) draft.items[kind].push(it);
      const fits = [...form.querySelectorAll('[name="fits"]:checked')].map((box) => box.value);
      if (kind === 'finishes') it.allowedCores = draft.items.boards.map((b) => b.id).filter((b) => fits.includes(b));
      if (kind === 'boards') {
        draft.items.finishes.forEach((f) => {
          const has = f.allowedCores.includes(it.id);
          if (fits.includes(f.id) && !has) f.allowedCores = [...f.allowedCores, it.id];
          if (!fits.includes(f.id) && has) f.allowedCores = f.allowedCores.filter((b) => b !== it.id);
        });
      }

      const value = meta.price.percent ? Number((1 + amount.valueAsNumber / 100).toFixed(4)) : amount.valueAsNumber;
      const setPrice = (part) => {
        const path = `${meta.price.path(part)}.${it.id}`;
        const [section, list] = path.split('.');
        if (saved.pricing[section][list][it.id] === value) delete prices[path];
        else prices[path] = value;
      };
      if (kind === 'hardware') {
        const known = id ? it.parts : [];
        places.filter((part) => part === tab || !known.includes(part)).forEach(setPrice);
        it.parts = places;
        eachChoice(kind, (choice, part) => {
          if (places.includes(part)) return;
          choice.list = choice.list.filter((other) => other !== it.id);
          delete choice.qty[it.id];
        });
      } else setPrice(tab);

      if (editing.photo) {
        photos.set(`${kind}/${it.id}`, editing.photo);
        it.image = URL.createObjectURL(editing.photo);
        it.alt = it.label;
      }
      sortSizes();
      if (!id && (kind !== 'hardware' || places.includes(tab))) tick(kind, it.id, true);
      form.closest('dialog').close();
      changed();
    }

    function sortSizes() {
      ['widths', 'heights'].forEach((kind) => {
        draft.items[kind].sort((a, b) => priceOf(kind, a.id) - priceOf(kind, b.id));
        eachChoice(kind, (choice) => inOrder(kind, choice));
      });
    }
    function inOrder(kind, choice) {
      const order = draft.items[kind].map((it) => it.id);
      choice.list.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
    function followLooks(id, before, after) {
      eachChoice('finishes', (choice) => {
        const own = choice.own[id];
        if (!own || !own.looks) return;
        own.looks = own.looks.filter((look) => after.includes(look) || !before.includes(look));
        if (!own.looks.length) delete own.looks;
      });
    }
    function eachChoice(kind, run) {
      Object.values(draft.packages).forEach((pkg) =>
        Object.entries(PLAN.STEPS).forEach(([part, steps]) => {
          if (steps.some((step) => step.kinds.includes(kind))) run(pkg[part][kind], part);
        })
      );
    }

    function removeItem() {
      if (!editing) return;
      if (editing.mode === 'extraItem') {
        const { catId, stepId, id } = editing;
        const cat = extraCat(catId);
        const step = cat && (cat.steps || []).find((s) => s.id === stepId);
        const it = step && step.items.find((o) => o.id === id);
        if (!it || !window.confirm(`Delete ${it.label} from every package? Saved leads keep their details.`)) return;
        step.items = step.items.filter((o) => o.id !== id);
        packages.forEach((p) => {
          const ch = draft.packages[p.id].extras && draft.packages[p.id].extras[catId] && draft.packages[p.id].extras[catId].choices[stepId];
          if (!ch) return;
          ch.list = ch.list.filter((other) => other !== id);
          if (ch.start === id) ch.start = ch.list[0] || '';
          if (ch.qty) delete ch.qty[id];
        });
        if (cat.defaultPricing && cat.defaultPricing.stepPrices && cat.defaultPricing.stepPrices[stepId]) {
          delete cat.defaultPricing.stepPrices[stepId][id];
        }
        delete prices[`extras.${catId}.stepPrices.${stepId}.${id}`];
        photos.delete(`ext:${catId}:${stepId}:${id}`);
        find('.qb-dialog').close();
        changed();
        return;
      }

      const { kind, id } = editing;
      const it = item(kind, id);
      if (!window.confirm(`Delete ${nameOf(kind, it)} from every package? Saved leads keep their details.`)) return;
      eachChoice(kind, (choice) => {
        choice.list = choice.list.filter((other) => other !== id);
        if (choice.start === id) choice.start = choice.list[0] || '';
        if (choice.own) delete choice.own[id];
        if (choice.qty) delete choice.qty[id];
      });
      draft.items[kind] = draft.items[kind].filter((other) => other.id !== id);
      if (kind === 'boards') draft.items.finishes.forEach((f) => (f.allowedCores = f.allowedCores.filter((b) => b !== id)));
      Object.keys(prices).filter((path) => path.split('.').slice(1).join('.') === `${KINDS[kind].price.path(tab).split('.')[1]}.${id}`).forEach((path) => delete prices[path]);
      photos.delete(`${kind}/${id}`);
      find('.qb-dialog').close();
      changed();
    }

    /* ---- Choices & stone library toggling ---- */
    function tick(kind, id, on) {
      const choice = setup()[tab][kind];
      if (!on) {
        choice.list = choice.list.filter((other) => other !== id);
        if (choice.start === id) choice.start = choice.list[0] || '';
        if (choice.qty) delete choice.qty[id];
        return;
      }
      if (!choice.list.includes(id)) choice.list.push(id);
      if (['widths', 'heights', 'layouts'].includes(kind)) inOrder(kind, choice);
      if (kind !== 'hardware' && !choice.start) choice.start = id;
    }

    function tickExtra(stepId, itemId, on) {
      const cat = extraCat(tab);
      const step = cat && (cat.steps || []).find((s) => s.id === stepId);
      if (!cat || !step) return;
      const ex = extraSetup(cat.id);
      const ch = (ex.choices[stepId] = ex.choices[stepId] || (step.type === 'multi' ? { list: [], qty: {} } : { list: [], start: '' }));
      if (!on) {
        ch.list = ch.list.filter((other) => other !== itemId);
        if (ch.start === itemId) ch.start = ch.list[0] || '';
        if (ch.qty) delete ch.qty[itemId];
        return;
      }
      if (!ch.list.includes(itemId)) ch.list.push(itemId);
      if (step.type !== 'multi' && !ch.start) ch.start = itemId;
    }

    function toggleStoneFromLibrary(stepId, stoneId) {
      const cat = extraCat(tab);
      const step = cat && (cat.steps || []).find((s) => s.id === stepId);
      const stone = (CATALOG.stones || []).find((s) => s.id === stoneId);
      if (!cat || !step || !stone) return;
      const ex = extraSetup(cat.id);
      const ch = (ex.choices[stepId] = ex.choices[stepId] || { list: [], start: '' });
      const alreadyChecked = ch.list.includes(stoneId);
      if (alreadyChecked) {
        tickExtra(stepId, stoneId, false);
        changed();
        return;
      }
      let existing = (step.items || []).find((it) => it.id === stoneId);
      if (!existing) {
        const mode = step.pricingMode || 'rate';
        const base = Number(stone.defaultRate) || 0;
        const seededRate =
          mode === 'rate'
            ? base
            : mode === 'multiplier'
              ? 1
              : mode === 'addon_per_unit'
                ? Math.round(base * 0.45)
                : mode === 'addon_flat'
                  ? Math.round(base * 8)
                  : 0;
        existing = {
          id: stone.id,
          label: String(stone.label || '').slice(0, 60),
          desc: String(stone.desc || '').slice(0, 300),
          tier: String(stone.tier || '').slice(0, 24),
          image: String(stone.image || ''),
          alt: String(stone.alt || stone.label || '').slice(0, 160),
          family: String(stone.family || '').slice(0, 40),
          origin: String(stone.origin || '').slice(0, 60),
          bestFor: (Array.isArray(stone.bestFor) ? stone.bestFor.join(', ') : String(stone.bestFor || '')).slice(0, 120),
          finishes: Array.isArray(stone.finishes) ? stone.finishes.slice(0, 12).map((f) => String(f).slice(0, 32)) : [],
          looks: Array.isArray(stone.looks) ? stone.looks.slice(0, 30).map((l) => String(l).slice(0, 40)) : [],
          pkgTiers: Array.isArray(stone.pkgTiers) ? [...stone.pkgTiers] : [],
        };
        if (mode !== 'multiplier') existing.defaultRate = seededRate;
        step.items = Array.isArray(step.items) ? [...step.items, existing] : [existing];
        cat.defaultPricing = cat.defaultPricing || {};
        cat.defaultPricing.stepPrices = cat.defaultPricing.stepPrices || {};
        cat.defaultPricing.stepPrices[stepId] = cat.defaultPricing.stepPrices[stepId] || {};
        cat.defaultPricing.stepPrices[stepId][stone.id] = seededRate;
        setExtraPrice(cat.id, `stepPrices.${stepId}.${stone.id}`, seededRate);
      }
      tickExtra(stepId, stoneId, true);
      changed();
    }

    function togglePresetCategory(presetId) {
      const existing = extrasList().find((c) => c.id === presetId || c.presetId === presetId);
      if (existing) {
        const ex = extraSetup(existing.id);
        ex.on = !ex.on;
        if (ex.on) tab = existing.id;
        changed();
        return;
      }
      const preset = CATALOG.clonePreset(presetId);
      if (!preset) return onToast('Preset not found in catalog.');
      /* Ensure bestFor is string on cloned items for server.py compatibility */
      (preset.steps || []).forEach((s) => {
        (s.items || []).forEach((it) => {
          if (Array.isArray(it.bestFor)) it.bestFor = it.bestFor.join(', ').slice(0, 120);
        });
      });
      const added = PLAN.addExtra(draft, preset, { onFor: pkgId });
      seedExtraPrices(added.cat, added.defaultPricing);
      tab = added.cat.id;
      onToast(`Added ${added.cat.title} to ${pkgName()}.`);
      changed();
    }

    function deleteExtraCategory(catId) {
      const cat = extraCat(catId);
      if (!cat) return;
      if (!window.confirm(`Delete "${cat.title}" from all packages? Saved leads keep their history.`)) return;
      PLAN.removeExtra(draft, catId);
      Object.keys(prices).filter((k) => k.startsWith(`extras.${catId}.`)).forEach((k) => delete prices[k]);
      [...photos.keys()].filter((k) => k === `cover:${catId}` || k.startsWith(`ext:${catId}:`)).forEach((k) => photos.delete(k));
      tab = 'kitchen';
      onToast(`Deleted ${cat.title}.`);
      changed();
    }

    function applyExtraToAllPackages(catId) {
      const cat = extraCat(catId);
      if (!cat) return;
      const source = copy(extraSetup(catId, pkgId));
      packages.forEach((p) => {
        if (p.id === pkgId) return;
        if (!draft.packages[p.id].extras) draft.packages[p.id].extras = {};
        draft.packages[p.id].extras[catId] = copy(source);
      });
      onToast(`Applied "${cat.title}" setup to all packages.`);
      changed();
    }

    function changed() {
      if (notes.length) notes = PLAN.problems(draft);
      render();
    }

    const split = (value) => [value.slice(0, value.indexOf('/')), value.slice(value.indexOf('/') + 1)];

    function handleButton(btn) {
      const d = btn.dataset;
      if (d.package) { pkgId = d.package; stoneMenuStep = ''; return render(); }
      if (d.tab) { tab = d.tab; stoneMenuStep = ''; return render(); }
      if (d.toggleCatMenu) { catMenuOpen = !catMenuOpen; stoneMenuStep = ''; render(); if (catMenuOpen) find('[data-cat-search]')?.focus(); return; }
      if (d.openCustom) return openCustomCategory();
      if (d.menuCore) { setup()[d.menuCore].on = !setup()[d.menuCore].on; return changed(); }
      if (d.menuPreset) return togglePresetCategory(d.menuPreset);
      if (d.menuCustomToggle) {
        const ex = extraSetup(d.menuCustomToggle);
        ex.on = !ex.on;
        if (ex.on) tab = d.menuCustomToggle;
        return changed();
      }
      if (d.partOn) { setup()[tab].on = !setup()[tab].on; return changed(); }
      if (d.ask) { setup()[tab].ask[d.ask] = !setup()[tab].ask[d.ask]; return changed(); }
      if (d.edit) return openItem(...split(d.edit));
      if (d.add) return openItem(d.add, null);
      if (d.extraOn) { const ex = extraSetup(tab); ex.on = !ex.on; return changed(); }
      if (d.extraAsk) { const ex = extraSetup(tab); ex.ask[d.extraAsk] = !(ex.ask[d.extraAsk] !== false); return changed(); }
      if (d.extraAdd) return openExtraItem(d.extraAdd, null);
      if (d.extraEdit) return openExtraItem(...split(d.extraEdit));
      if (d.extraApplyAll) return applyExtraToAllPackages(d.extraApplyAll);
      if (d.extraRemovePkg) { extraSetup(d.extraRemovePkg).on = false; return changed(); }
      if (d.extraDelete) return deleteExtraCategory(d.extraDelete);
      if (d.toggleStone) {
        stoneMenuStep = stoneMenuStep === d.toggleStone ? '' : d.toggleStone;
        stoneMenuSearch = '';
        catMenuOpen = false;
        render();
        if (stoneMenuStep) {
          const pop = find('.qb-stone-popover');
          if (pop) {
            const btnRect = find(`[data-toggle-stone="${stoneMenuStep}"]`)?.getBoundingClientRect();
            const spaceBelow = btnRect ? window.innerHeight - btnRect.bottom : 400;
            if (spaceBelow < 360 && btnRect && btnRect.top > 360) {
              pop.classList.add('is-flip-up');
            }
            pop.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
          find('[data-stone-search]')?.focus({ preventScroll: true });
        }
        return;
      }
      if (d.closeStone) { stoneMenuStep = ''; return render(); }
      if (d.stonePick) return toggleStoneFromLibrary(...split(d.stonePick));
      if (d.look) {
        const [id, index] = split(d.look);
        const it = item('finishes', id);
        const { own } = setup()[tab].finishes;
        const chosen = (own[id] && own[id].looks) || it.looks;
        const all = [...it.looks, ...chosen.filter((l) => !it.looks.includes(l))];
        const look = all[Number(index)];
        const next = chosen.includes(look) ? chosen.filter((l) => l !== look) : all.filter((l) => l === look || chosen.includes(l));
        if (!next.length) return onToast('Keep at least one look, or untick the finish.');
        own[id] = { ...own[id], looks: next };
        if (stable(next) === stable(it.looks)) delete own[id].looks;
        if (!Object.keys(own[id]).length) delete own[id];
        return changed();
      }
      if (d.problem) {
        const [p, t] = split(d.problem);
        if (p) pkgId = p;
        if (t && (BUILTINS.includes(t) || extraCat(t))) tab = t;
        return render();
      }
      if (d.do && ACTIONS[d.do]) return ACTIONS[d.do]();
    }

    const ACTIONS = {
      save,
      close: () => find('.qb-dialog').close(),
      remove: removeItem,
      retry: () => load(),
      discard() {
        if (!window.confirm('Discard every change that is not saved yet?')) return;
        load(true);
      },
      original() {
        if (!window.confirm('Put all packages, questions and wording back to the original setup? Added categories will be removed, and added built-in items stay unticked. Nothing is live until you save.')) return;
        const added = Object.fromEntries(PLAN.KINDS.map((kind) => [kind, draft.items[kind].filter((it) => it.added)]));
        const original = PLAN.merge(null);
        PLAN.KINDS.forEach((kind) => original.items[kind].push(...added[kind]));
        draft = original;
        sortSizes();
        Object.keys(prices).filter((k) => k.startsWith('extras.')).forEach((k) => delete prices[k]);
        photos = new Map([...photos].filter(([key]) => {
          if (key.startsWith('cover:') || key.startsWith('ext:')) return false;
          const [kind, id] = split(key);
          const it = item(kind, id);
          return it && it.added;
        }));
        catMenuOpen = false;
        stoneMenuStep = '';
        tab = 'kitchen';
        notes = [];
        render();
      },
    };

    /* ---- Loading and saving ---- */
    function use(data) {
      saved = data;
      draft = PLAN.merge(data.plan);
      prices = {};
      photos = new Map();
      sortSizes();
      savedText = stable(PLAN.pack(draft));
      notes = [];
      catMenuOpen = false;
      stoneMenuStep = '';
    }

    async function load(fresh = false) {
      if (busy || (!fresh && isDirty())) return;
      busy = true;
      if (!draft) container.innerHTML = '<p class="qb-loading">Loading the quotation setup…</p>';
      try {
        use(await apiFetch('/api/admin/quote-plan'));
      } catch (err) {
        onToast(err.message || 'Could not load the quotation setup');
      } finally {
        busy = false;
        if (draft) render();
        else container.innerHTML = '<p class="qb-loading">The quotation setup could not be loaded. If the site was just updated, the server may need a restart.</p><button type="button" class="btn btn--ghost" data-do="retry">Try loading again</button>';
      }
    }

    async function uploadPhoto(file, title) {
      const form = new FormData();
      form.append('title', title || 'item');
      form.append('image', await shrinkPhoto(file, 1400));
      const { image } = await apiFetch('/api/admin/quote-plan/photo', { method: 'POST', body: form });
      return image;
    }

    async function save() {
      if (busy) return;
      notes = PLAN.problems(draft);
      if (notes.length) {
        render();
        find('.qb-problems').focus();
        find('.qb-problems').scrollIntoView({ block: 'center' });
        return;
      }
      busy = true;
      container.inert = true;
      sync();
      let done = false;
      try {
        for (const [key, file] of [...photos]) {
          if (key.startsWith('cover:')) {
            const catId = key.slice('cover:'.length);
            const cat = extraCat(catId);
            if (cat) cat.image = await uploadPhoto(file, cat.title);
          } else if (key.startsWith('ext:')) {
            const [, catId, stepId, itemId] = key.split(':');
            const cat = extraCat(catId);
            const step = cat && (cat.steps || []).find((s) => s.id === stepId);
            const it = step && (step.items || []).find((i) => i.id === itemId);
            if (it) it.image = await uploadPhoto(file, it.label);
          } else {
            const [kind, id] = split(key);
            const it = item(kind, id);
            if (it) it.image = await uploadPhoto(file, nameOf(kind, it));
          }
          photos.delete(key);
        }
        const data = await apiFetch('/api/admin/quote-plan', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: PLAN.pack(draft), prices, rev: (saved.plan && saved.plan.rev) || '' }),
        });
        use(data);
        done = data;
        onToast('Saved. New quotes now follow this setup.');
      } catch (err) {
        onToast(err.message || 'Could not save. Please try again.');
      } finally {
        busy = false;
        container.inert = false;
        if (draft) render();
      }
      if (done && onSaved) onSaved(done);
    }

    /* ---- Listeners ---- */
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || btn.type === 'submit') return;
      handleButton(btn);
    });
    container.addEventListener('submit', (e) => {
      e.preventDefault();
      submitItem(e.target);
    });
    container.addEventListener('change', ({ target }) => {
      if (target.dataset.tick) {
        const [kind, id] = split(target.dataset.tick);
        tick(kind, id, target.checked);
        changed();
      }
      if (target.dataset.extraTick) {
        const [stepId, itemId] = split(target.dataset.extraTick);
        tickExtra(stepId, itemId, target.checked);
        changed();
      }
      if (target.dataset.start) {
        const [kind, id] = split(target.dataset.start);
        setup()[tab][kind].start = id;
        syncText();
      }
      if (target.dataset.extraStart) {
        const [stepId, itemId] = split(target.dataset.extraStart);
        extraSetup(tab).choices[stepId].start = itemId;
        syncText();
      }
      if (target.dataset.count) target.value = setup()[tab].hardware.qty[target.dataset.count] || 0;
      if (target.dataset.extraCount) {
        const [stepId, itemId] = split(target.dataset.extraCount);
        const ch = extraSetup(tab).choices[stepId];
        target.value = (ch && ch.qty && ch.qty[itemId]) || 0;
      }
      if (target.dataset.rule) {
        draft.rules[target.dataset.rule] = Number(target.value);
        syncText();
      }
      if (target.dataset.extraCover) {
        const [file] = target.files;
        const cat = extraCat(target.dataset.extraCover);
        if (file && cat) {
          photos.set(`cover:${cat.id}`, file);
          cat.image = URL.createObjectURL(file);
          render();
        }
      }
      if (target.name === 'photo' && editing) {
        const [file] = target.files;
        editing.photo = file || null;
        if (file) {
          const img = document.createElement('img');
          img.src = URL.createObjectURL(file);
          img.alt = '';
          find('.qb-photo__now').replaceChildren(img);
        }
      }
    });
    container.addEventListener('input', ({ target }) => {
      if (target.dataset.catSearch) {
        catMenuSearch = target.value;
        filterPopoverInPlace(target.closest('.qb-popover'), catMenuSearch);
        return;
      }
      if (target.dataset.stoneSearch) {
        stoneMenuSearch = target.value;
        filterPopoverInPlace(target.closest('.qb-popover'), stoneMenuSearch);
        return;
      }
      if (target.dataset.extraBase) {
        const cat = extraCat(target.dataset.extraBase);
        if (cat && target.validity.valid && target.value !== '') {
          const v = Math.max(0, target.valueAsNumber || 0);
          cat.defaultPricing = cat.defaultPricing || {};
          cat.defaultPricing.baseRate = v;
          setExtraPrice(cat.id, 'baseRate', v);
          sync();
        }
        return;
      }
      if (target.dataset.count) {
        const n = Math.min(PLAN.HARDWARE_MAX[tab], Math.max(0, Math.round(target.valueAsNumber || 0)));
        if (n) setup()[tab].hardware.qty[target.dataset.count] = n;
        else delete setup()[tab].hardware.qty[target.dataset.count];
        syncText();
      }
      if (target.dataset.extraCount) {
        const [stepId, itemId] = split(target.dataset.extraCount);
        const cat = extraCat(tab);
        const step = cat && (cat.steps || []).find((s) => s.id === stepId);
        const maxQty = Math.max(1, Number(step && step.maxQty) || 100);
        const n = Math.min(maxQty, Math.max(0, Math.round(target.valueAsNumber || 0)));
        const ch = extraSetup(tab).choices[stepId];
        ch.qty = ch.qty || {};
        if (n) ch.qty[itemId] = n;
        else delete ch.qty[itemId];
        syncText();
      }
      if (target.dataset.point) {
        const lines = [...container.querySelectorAll('[data-point]')].map((input) => input.value.replace(/[<>]/g, ' ').trim());
        setup().highlights = lines.filter(Boolean);
        sync();
      }
      if (target.dataset.own) {
        const [id, field] = split(target.dataset.own);
        const { own } = setup()[tab].finishes;
        const value = target.value.replace(/[<>]/g, ' ').trim();
        own[id] = { ...own[id], [field]: value };
        if (!value) delete own[id][field];
        if (!Object.keys(own[id]).length) delete own[id];
        syncText();
      }
    });

    /* Close popovers on click outside or Escape */
    const onDocClick = (e) => {
      if (!catMenuOpen && !stoneMenuStep) return;
      if (!e.target || !e.target.isConnected) return;
      if (catMenuOpen && !e.target.closest('.qb-tab-add-wrap')) {
        catMenuOpen = false;
        render();
      }
      if (stoneMenuStep && !e.target.closest('.qb-stone-wrap')) {
        stoneMenuStep = '';
        render();
      }
    };
    const onDocKey = (e) => {
      if (e.key !== 'Escape') return;
      if (catMenuOpen || stoneMenuStep) {
        const wasCat = catMenuOpen;
        catMenuOpen = false;
        stoneMenuStep = '';
        render();
        if (wasCat) find('[data-toggle-cat-menu]')?.focus();
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKey);
    window.addEventListener('beforeunload', (e) => {
      if (isDirty()) { e.preventDefault(); e.returnValue = ''; }
    });

    return {
      load,
      discard() {
        draft = null;
        photos = new Map();
        prices = {};
        catMenuOpen = false;
        stoneMenuStep = '';
        container.replaceChildren();
      },
    };
  }

  window.AAYREK_QUOTE_BUILDER = { createBuilder };
})();
