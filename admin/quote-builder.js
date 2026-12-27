/* Admin -> Quotation Builder.
   For each package the admin chooses which quotes it has, which questions the customer is asked, and which
   materials, sizes and hardware can be picked. Nothing is live until "Save & publish".
   The plan itself (merging, checking, packing) is in scripts/quote-plan.js. */
(function () {
  'use strict';

  const PLAN = window.AAYREK_PLAN;
  const esc = (v) => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const plural = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`;
  /* Text that is the same whatever order the keys were added in */
  const stable = (v) =>
    JSON.stringify(v, (_, value) =>
      value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value
    );

  const PART_TITLES = { kitchen: 'Kitchen', wardrobe: 'Wardrobe', ceiling: 'False ceiling' };

  /* What each question is about, in the admin's words */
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

  /* How each kind of item is named, priced and edited */
  const KINDS = {
    layouts: { one: 'layout', fixed: true },
    finishes: {
      one: 'finish', many: 'finishes', photo: true, about: 'proTip',
      price: { path: () => 'wardrobe.finishRates', label: 'Wardrobe rate (₹ per sq ft)', show: (n) => `₹${n.toLocaleString('en-IN')}/sq ft`, min: 1, max: 100000, step: 1, needed: true },
      priceIn: ['wardrobe'],
    },
    boards: {
      one: 'board', photo: true, about: 'desc',
      price: { path: () => 'wardrobe.boardMultipliers', label: 'Wardrobe price change (%)', percent: true },
      priceIn: ['wardrobe'],
    },
    hardware: {
      one: 'hardware item', about: 'note',
      price: { path: (part) => `${part}.hardwarePrices`, label: 'Price for each (₹)', show: (n) => (n ? `₹${n.toLocaleString('en-IN')} each` : 'No extra charge'), min: 0, max: 500000, step: 1 },
    },
    widths: {
      one: 'width', title: 'Widths', about: 'note', unnamed: true,
      price: { path: () => 'wardrobe.widthFt', label: 'Width (ft)', show: () => '', min: 1, max: 30, step: 0.5, needed: true },
    },
    heights: {
      one: 'height', title: 'Heights', about: 'note',
      price: { path: () => 'wardrobe.heightSqft', label: 'Billable area at 6 ft wide (sq ft)', show: (n) => `${n} sq ft`, min: 1, max: 500, step: 0.5, needed: true },
    },
    doors: { one: 'door type', photo: true, about: 'desc', price: { path: () => 'wardrobe.doorMultipliers', label: 'Wardrobe price change (%)', percent: true } },
    designs: {
      one: 'design', photo: true, about: 'desc',
      price: { path: () => 'ceiling.designRates', label: 'Rate (₹ per sq ft)', show: (n) => `₹${n.toLocaleString('en-IN')}/sq ft`, min: 1, max: 50000, step: 1, needed: true },
    },
    materials: { one: 'material', photo: true, about: 'desc', price: { path: () => 'ceiling.materialMultipliers', label: 'Ceiling price change (%)', percent: true } },
  };
  const toPercent = (n) => Number(((n - 1) * 100).toFixed(2));
  const showPercent = (n) => (toPercent(n) === 0 ? 'No price change' : `${toPercent(n) > 0 ? '+' : '−'}${Math.abs(toPercent(n))}%`);

  function createBuilder(container, { apiFetch, onToast, shrinkPhoto, onSaved }) {
    const packages = window.AAYREK_DATA.packages;
    let draft = null; // the plan on screen
    let prices = {}; // changed prices, e.g. { 'ceiling.designRates.plain': 150 }
    let photos = new Map(); // "designs/plain" -> a photo waiting to be uploaded
    let saved = null; // the last answer from the server
    let savedText = '';
    let pkgId = packages[0].id;
    let tab = 'kitchen';
    let busy = false;
    let notes = []; // problems that stopped a save
    let editing = null; // the item in the dialog

    const find = (selector) => container.querySelector(selector);
    const setup = () => draft.packages[pkgId];
    const pkgName = () => packages.find((p) => p.id === pkgId).name;
    const item = (kind, id) => PLAN.find(draft, kind, id);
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
    const nameOf = (kind, it) => (kind === 'widths' ? `${priceOf('widths', it.id)} ft` : it.label);
    const oneOf = (kind) => (kind === 'hardware' && tab === 'ceiling' ? 'light or fitting' : KINDS[kind].one);
    /* Hardware is listed only in the quotes it is meant for */
    const listed = (kind, part) =>
      draft.items[kind].filter((it) => !it.parts || it.parts.includes(part) || setup()[part][kind].list.includes(it.id));
    const isDirty = () => Boolean(draft) && (stable(PLAN.pack(draft)) !== savedText || Object.keys(prices).length > 0 || photos.size > 0);

    /* ---- Screen ---- */
    const toggle = (attr, on, label) =>
      `<button type="button" role="switch" class="qb-switch" ${attr} aria-checked="${on}" aria-label="${esc(label)}"><span></span></button>`;

    function row(kind, it, part) {
      const choice = setup()[part][kind];
      const on = choice.list.includes(it.id);
      const key = `${kind}/${it.id}`;
      const own = (choice.own && choice.own[it.id]) || {};
      const about = it[KINDS[kind].about || 'note'] || '';
      const price = priceText(kind, it.id, part);
      const thumb = !KINDS[kind].photo ? '' : it.image ? `<img src="${esc(src(it.image))}" alt="" loading="lazy" />` : `<span class="qb-thumb" aria-hidden="true">${esc(it.label.slice(0, 1))}</span>`;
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

    /* The looks of a finish (matte, gloss…) and its wording can differ between packages */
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
      let n = 0; // numbered as the customer meets them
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

    /* What the customer will meet, question by question */
    function flowSteps(part) {
      return PLAN.STEPS[part].map((step) => {
        const asked = PLAN.asks(draft, pkgId, part, step.id);
        const words = step.kinds.map((kind) => {
          const choice = setup()[part][kind];
          const names = choice.list.map((id) => ((choice.own && choice.own[id] && choice.own[id].label) || nameOf(kind, item(kind, id))));
          if (kind === 'hardware') {
            const counts = choice.list.filter((id) => choice.qty[id]).map((id) => `${item(kind, id).label} × ${choice.qty[id]}`);
            return asked ? names.join(', ') : counts.length ? `Always included: ${counts.join(', ')}` : '';
          }
          if (asked) return `${{ widths: 'Width: ', heights: 'Height: ' }[kind] || ''}${names.join(', ')}`;
          const start = choice.start && names[choice.list.indexOf(choice.start)];
          return start ? `Uses ${start}` : '';
        }).filter(Boolean).join(' · ');
        return { ...step, asked, words };
      });
    }
    function flowPanel() {
      const block = (part) => {
        if (!setup()[part].on) return `<section class="is-off"><h4>${PART_TITLES[part]}</h4><p>Not offered in this package</p></section>`;
        const steps = flowSteps(part);
        let n = 0;
        const shown = steps.filter((s) => s.asked || s.words);
        return `<section><h4>${PART_TITLES[part]} <span>${plural(steps.filter((s) => s.asked).length, 'question')}</span></h4>
          <ol>${shown.map((s) => `<li class="${s.asked ? '' : 'is-skipped'}"><b>${s.asked ? (n += 1) : '–'}</b><div><strong>${HELP[part][s.id][0]}</strong><small>${esc(s.words) || 'The customer fills this in'}</small></div></li>`).join('')}</ol></section>`;
      };
      const parts = tab === 'card' ? Object.keys(PART_TITLES) : [tab];
      return `
        <h3>What ${esc(pkgName())} customers see</h3>
        <p>Home → Rooms → Package → Their details → Know your quote</p>
        ${parts.map(block).join('')}
        <a class="btn btn--ghost btn--full" href="/calculator.html?pkg=${pkgId}" target="_blank" rel="noopener">Open the customer page ↗</a>
        <small>The customer page shows the saved version.</small>`;
    }

    const src = (image) => (/^(blob:|https?:|\/)/.test(image) ? image : `/${image}`);

    function render() {
      const y = window.scrollY;
      const active = document.activeElement;
      const [key] = active && container.contains(active) ? Object.keys(active.dataset) : [];
      const value = key && active.dataset[key];
      const open = [...container.querySelectorAll('.qb-looks[open]')].map((d) => d.dataset.looksOf);
      const summary = (id) => {
        const on = Object.keys(PART_TITLES).filter((part) => draft.packages[id][part].on);
        return on.length ? on.map((part) => PART_TITLES[part]).join(' · ') : 'No quotes switched on';
      };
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
          <ul>${notes.map((n) => `<li><button type="button" class="link-btn" data-problem="${n.pkgId}/${n.part}">${esc(n.text)}</button></li>`).join('')}</ul>
        </div>
        <div class="qb-packages" role="group" aria-label="Package to edit">
          ${packages.map((p) => `
            <button type="button" data-package="${p.id}" aria-pressed="${p.id === pkgId}">
              <strong>${esc(p.name)}</strong><span>${esc(p.priceMark)}</span><small>${summary(p.id)}</small>
            </button>`).join('')}
        </div>
        <nav class="qb-tabs" aria-label="Part of the quotation">
          ${[...Object.entries(PART_TITLES), ['card', 'Package card']].map(([id, title]) => `<button type="button" data-tab="${id}" aria-pressed="${tab === id}">${title}</button>`).join('')}
        </nav>
        <div class="qb-work">
          <div class="qb-main">${tab === 'card' ? cardEditor() : partEditor(tab)}</div>
          <aside class="panel qb-flow">${flowPanel()}</aside>
        </div>
        <dialog class="qb-dialog" aria-labelledby="qbDialogTitle"></dialog>`;
      find('.qb-dialog').addEventListener('close', () => (editing = null));
      container.querySelectorAll('.qb-looks').forEach((d) => (d.open = open.includes(d.dataset.looksOf)));
      sync();
      window.scrollTo({ top: y, behavior: 'auto' });
      if (!key) return;
      const again = [...container.querySelectorAll('button, input, select')].find((el) => el.dataset[key] === value);
      if (again) again.focus({ preventScroll: true });
    }

    function sync() {
      const dirty = isDirty();
      const status = find('.qb-status');
      status.classList.toggle('is-pending', dirty);
      status.textContent = busy ? 'Saving…' : dirty ? 'Changes not saved yet' : saved.plan_at
        ? `Live since ${new Date(saved.plan_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
        : 'Original setup is live';
      find('[data-do="save"]').disabled = busy || !dirty;
      find('[data-do="discard"]').disabled = busy || !dirty;
    }
    function syncText() {
      sync();
      const panel = document.createElement('div');
      panel.innerHTML = flowPanel();
      if (panel.innerHTML !== find('.qb-flow').innerHTML) find('.qb-flow').innerHTML = panel.innerHTML;
    }

    /* ---- Add or edit an item ---- */
    function openItem(kind, id) {
      const meta = KINDS[kind];
      const it = id ? item(kind, id) : null;
      editing = { kind, id, photo: null };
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
        const where = kind === 'hardware' ? { kitchen: 'Added for each kitchen.', wardrobe: 'Added for each wardrobe.', ceiling: 'Added once for the home.' }[part]
          : price.percent ? 'Use 5 to add 5%, −5 to take off 5%, or 0 for no change.'
          : meta.priceIn && !meta.priceIn.includes(part) ? 'Used for wardrobes. The kitchen price does not change with the finish.' : '';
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
      const first = dialog.querySelector('input, textarea');
      first.focus();
    }

    function newId(name) {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'item';
      return `${slug}-${Math.random().toString(36).slice(2, 7).padEnd(5, '0')}`;
    }

    function submitItem(form) {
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
        /* Each quote has its own price; one that is new for this item starts with the price typed here */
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
    /* Smallest size first, here and for the customer */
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

    /* Keep each package's own list of looks in step when the finish loses or gains one */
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

    /* ---- Choices ---- */
    function tick(kind, id, on) {
      const choice = setup()[tab][kind];
      if (!on) {
        choice.list = choice.list.filter((other) => other !== id);
        if (choice.start === id) choice.start = choice.list[0] || '';
        if (choice.qty) delete choice.qty[id];
        return;
      }
      choice.list.push(id);
      /* Sizes and layouts keep their usual order */
      if (['widths', 'heights', 'layouts'].includes(kind)) inOrder(kind, choice);
      if (kind !== 'hardware' && !choice.start) choice.start = id;
    }
    function changed() {
      if (notes.length) notes = PLAN.problems(draft);
      render();
    }

    const split = (value) => [value.slice(0, value.indexOf('/')), value.slice(value.indexOf('/') + 1)];
    const CLICKS = {
      package: (id) => { pkgId = id; render(); },
      tab: (id) => { tab = id; render(); },
      partOn: () => { setup()[tab].on = !setup()[tab].on; changed(); },
      ask: (step) => { setup()[tab].ask[step] = !setup()[tab].ask[step]; changed(); },
      edit: (key) => openItem(...split(key)),
      add: (kind) => openItem(kind, null),
      look(key) {
        const [id, index] = split(key);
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
        changed();
      },
      problem(key) { [pkgId, tab] = split(key); render(); },
      do: (action) => ACTIONS[action](),
    };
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
        if (!window.confirm('Put all packages, questions and wording back to the original setup? Items you added stay in the lists, unticked. Nothing is live until you save.')) return;
        const added = Object.fromEntries(PLAN.KINDS.map((kind) => [kind, draft.items[kind].filter((it) => it.added)]));
        const original = PLAN.merge(null);
        PLAN.KINDS.forEach((kind) => original.items[kind].push(...added[kind]));
        draft = original;
        sortSizes();
        photos = new Map([...photos].filter(([key]) => { const [kind, id] = split(key); const it = item(kind, id); return it && it.added; }));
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
          const [kind, id] = split(key);
          const form = new FormData();
          form.append('title', nameOf(kind, item(kind, id)));
          form.append('image', await shrinkPhoto(file, 1400));
          const { image } = await apiFetch('/api/admin/quote-plan/photo', { method: 'POST', body: form });
          item(kind, id).image = image;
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

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || btn.type === 'submit') return;
      const [key] = Object.keys(btn.dataset);
      if (CLICKS[key]) CLICKS[key](btn.dataset[key]);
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
      if (target.dataset.start) {
        const [kind, id] = split(target.dataset.start);
        setup()[tab][kind].start = id;
        syncText();
      }
      if (target.dataset.count) target.value = setup()[tab].hardware.qty[target.dataset.count] || 0;
      if (target.dataset.rule) {
        draft.rules[target.dataset.rule] = Number(target.value);
        syncText();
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
      if (target.dataset.count) {
        const n = Math.min(PLAN.HARDWARE_MAX[tab], Math.max(0, Math.round(target.valueAsNumber || 0)));
        if (n) setup()[tab].hardware.qty[target.dataset.count] = n;
        else delete setup()[tab].hardware.qty[target.dataset.count];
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
    window.addEventListener('beforeunload', (e) => {
      if (isDirty()) { e.preventDefault(); e.returnValue = ''; }
    });

    return {
      load,
      discard() {
        draft = null;
        photos = new Map();
        prices = {};
        container.replaceChildren();
      },
    };
  }

  window.AAYREK_QUOTE_BUILDER = { createBuilder };
})();
