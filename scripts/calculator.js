/* ==========================================================================
   AAYREK INTERIORS — Quote calculator (v7)
   Home -> Rooms -> Package -> Your details -> Know your quote
   "Know your quote" opens three short flows: Kitchen, Wardrobe and False ceiling.
   The customer's details are sent to the backend (/api/leads) before any price is shown, and each
   finished flow updates that same lead, so the admin panel always has every choice.
   What each package offers is set in scripts/data.js (packages -> options).
   ========================================================================== */
(function () {
  'use strict';

  const D = window.AAYREK_DATA;
  if (!D || !D.calculator) return;

  const C = D.calculator;
  const LEADS = window.AAYREK_LEADS;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    bhkId: '2bhk',
    sizeId: 'small',
    area: '', // typed in for a villa
    rooms: { living: 1, kitchen: 1, bedroom: 2, bathroom: 2, dining: 1 },
    packageId: D.packages.some((p) => p.id === presetPkg) ? presetPkg : 'aarav',
    name: '',
    email: '',
    phone: '',
    whatsappOptIn: true,
    city: 'Hyderabad',

    /* Choices in the three flows. They count only once the flow is finished (see "quotes"). */
    kitchen: { layoutId: 'l', sides: [...C.kitchen.layouts[0].sides], finishId: '', look: '', boardId: '' },
    wardrobe: { count: 2, heightId: '7ft', typeId: 'sliding', finishId: '', look: '', boardId: '' },
    ceiling: { rooms: {}, designId: '' },

    quotes: {}, // finished flows: { kitchen: { cost, rows, text, ... } }
    quotedFor: '', // the home and package those quotes were made for
    startedOver: false, // the home or package changed, so the quotes were cleared
    quoteId: null, // kept while the customer changes answers, so they stay one lead
    record: null, // the last saved lead
    sending: false,
  };

  /* ---- Helpers ---- */
  const byId = (list, id) => list.find((item) => item.id === id) || list[0];
  const getBhk = () => byId(C.bhkTypes, state.bhkId);
  const getPkg = () => byId(D.packages, state.packageId);
  const getLayout = () => byId(C.kitchen.layouts, state.kitchen.layoutId);
  const escapeAttr = (str) => String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);

  function formatINR(amount) {
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} L`;
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
  const roomSummary = (rooms) => `${rooms.bedroom} bed · ${rooms.bathroom} bath · ${rooms.kitchen} kitchen`;
  const roomsText = (rooms) =>
    C.roomDefs
      .filter((r) => rooms[r.id] > 0)
      .map((r) => `${r.label} ${rooms[r.id]}`)
      .join(', ');
  const whatsAppLink = (text) => `https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(text)}`;

  /* ---- Home ---- */

  /* Wardrobes are part of the quote for larger homes (3 BHK and above) */
  const wardrobesRequired = () => getBhk().rooms.bedroom >= C.wardrobesRequiredFrom;
  const getRoomMin = (roomId) => (roomId === 'bedroom' && wardrobesRequired() ? 1 : 0);

  function getRoomMax(roomId) {
    const bhk = getBhk();
    const base = Number(bhk.rooms[roomId] ?? 0);
    /* Bedrooms are capped at the BHK count (a villa has its own limit);
       all other rooms allow up to +1 extra for utility / powder / second lounge needs. */
    return roomId === 'bedroom' ? bhk.maxBedrooms || base : base + 1;
  }

  const getSize = () => (getBhk().sizes ? byId(getBhk().sizes, state.sizeId) : null);
  const getBhkLabel = () => (getSize() ? `${getBhk().label} (${getSize().label})` : getBhk().label);

  /* The home's area in sq ft, or 0 when a villa's area was left empty */
  const getSizeSqft = () => (getSize() ? getSize().sqft : getBhk().asksArea ? Number(state.area) || 0 : getBhk().sqft);
  const areaText = (sqft) => (sqft ? `, about ${sqft.toLocaleString('en-IN')} sq ft` : '');

  /* The typical size of one room: the home's area shared out between its rooms */
  function getRoomArea(roomId) {
    const usual = getBhk().rooms;
    const shares = sum(C.roomDefs.map((r) => r.share * Math.max(usual[r.id] || 0, state.rooms[r.id] || 0)));
    return ((getSizeSqft() || getBhk().sqft) * byId(C.roomDefs, roomId).share) / shares;
  }

  /* ---- What the chosen package offers ---- */
  const getFinishes = () => getPkg().options.finishes.map((offer) => ({ ...byId(C.finishes, offer.id), ...offer }));
  const getFinish = (part) => byId(getFinishes(), state[part].finishId);
  const getBoards = (part) =>
    getPkg()
      .options.boards[part].filter((id) => getFinish(part).allowedCores.includes(id))
      .map((id) => byId(C.coreMaterials, id));
  const getBoard = (part) => byId(getBoards(part), state[part].boardId);
  const getDesigns = () => getPkg().options.ceilings.map((id) => byId(C.ceilingDesigns, id));
  const getDesign = () => byId(getDesigns(), state.ceiling.designId);

  /* Rooms that can have a false ceiling, with how many the home has */
  const getCeilingRooms = () => C.ceilingRooms.map((id) => byId(C.roomDefs, id)).filter((r) => state.rooms[r.id] > 0);

  /* Start each flow from sensible choices whenever the home or package changes */
  function resetChoices() {
    const first = getFinishes()[0].id;
    Object.assign(state.kitchen, { finishId: first, look: '', boardId: '' });
    Object.assign(state.wardrobe, { count: state.rooms.bedroom, finishId: first, look: '', boardId: '' });
    const rooms = getCeilingRooms();
    const usual = rooms.filter((r) => r.id !== 'kitchen');
    state.ceiling = {
      designId: getDesigns()[0].id,
      rooms: Object.fromEntries((usual.length ? usual : rooms).map((r) => [r.id, state.rooms[r.id]])),
    };
  }

  /* ---- The three quotes ---- */
  const PARTS = {
    kitchen: {
      applies: () => state.rooms.kitchen > 0,
      quote() {
        const { sides, look } = state.kitchen;
        const layout = getLayout();
        const finish = getFinish('kitchen');
        const board = getBoard('kitchen');
        const feet = sum(sides);
        const count = state.rooms.kitchen;
        const size = sides.length > 1 ? `${sides.map((ft, i) => `${SIDE_NAMES[i]} ${ft} ft`).join(', ')} (${feet} ft in total)` : `${feet} ft`;
        return {
          cost: count * feet * C.kitchen.ratePerFt * getPkg().kitchenFactor,
          rows: [
            ['Layout', layout.label],
            ['Measurements', size],
            ['Finish', finish.label],
            [finish.looksTitle, look],
            ['Board', board.label],
            ['Kitchens', count > 1 ? `${count} of this size` : ''],
          ].filter(([, value]) => value),
          text: `${count > 1 ? `${count} kitchens, each ` : ''}${layout.label}, ${size}. ${finish.label}${look ? ` (${look})` : ''} on ${board.label}.`,
        };
      },
    },
    wardrobe: {
      applies: () => state.rooms.bedroom > 0,
      quote() {
        const { count, look } = state.wardrobe;
        const height = byId(C.wardrobeHeights, state.wardrobe.heightId);
        const type = byId(C.wardrobeTypes, state.wardrobe.typeId);
        const finish = getFinish('wardrobe');
        const board = getBoard('wardrobe');
        return {
          cost: count * height.widthSqft * finish.ratePerSqft * type.multiplier * board.multiplier,
          rows: [
            ['Wardrobes', `${count}, each ${height.label} tall`],
            ['Doors', type.label],
            ['Finish', finish.label],
            [finish.looksTitle, look],
            ['Board', board.label],
          ].filter(([, value]) => value),
          text: `${plural(count, 'wardrobe')}, ${height.label} tall, ${type.label.toLowerCase()} doors. ${finish.label}${look ? ` (${look})` : ''} on ${board.label}.`,
          /* The other wardrobe choices have their own fields on the lead */
          specs: look ? [[finish.looksTitle, look]] : [],
          lead: {
            wardrobeCount: count,
            wardrobeHeight: height.label,
            wardrobeType: type.label,
            finishLabel: finish.label,
            coreLabel: board.label,
          },
        };
      },
    },
    ceiling: {
      applies: () => getCeilingRooms().length > 0,
      quote() {
        const design = getDesign();
        const area = Math.round(getCeilingArea());
        const rooms = roomsText(state.ceiling.rooms);
        return {
          cost: area * design.ratePerSqft,
          rows: [
            ['Rooms', rooms],
            ['Design', design.label],
            ['Ceiling area', `about ${area.toLocaleString('en-IN')} sq ft`],
          ],
          text: `${design.label} in ${rooms}, about ${area.toLocaleString('en-IN')} sq ft.`,
        };
      },
    },
  };
  const SIDE_NAMES = ['A', 'B', 'C'];
  const getCeilingArea = () => sum(Object.entries(state.ceiling.rooms).map(([id, count]) => count * getRoomArea(id)));
  const getPart = (id) => byId(C.parts, id);
  const visibleParts = () => C.parts.filter((p) => PARTS[p.id].applies());

  const roundTo5000 = (amount) => Math.round(amount / 5000) * 5000;
  function getRange(costs) {
    const low = sum(costs.map((cost) => roundTo5000(cost * 0.92)));
    const high = sum(costs.map((cost) => roundTo5000(cost * 1.1)));
    return `${formatINR(low)} – ${formatINR(high)}`;
  }

  /* ---- The lead: every answer the customer gave ---- */
  const answersKey = () => JSON.stringify([state.bhkId, state.sizeId, getSizeSqft(), state.rooms, state.packageId]);

  function buildRecord(quotes) {
    state.quoteId = state.quoteId || LEADS.newRef('AAY');
    const cityMul = C.cityMultiplier[state.city] || 1;
    const parts = C.parts
      .filter((p) => quotes[p.id])
      .map((p) => {
        const cost = Math.round(quotes[p.id].cost * cityMul);
        return { ...quotes[p.id], id: p.id, title: p.title, cost, range: getRange([cost]) };
      });
    const cost = (id) => (parts.find((p) => p.id === id) || { cost: 0 }).cost;
    const pkg = getPkg();
    return {
      quoteId: state.quoteId,
      source: 'calculator',
      stage: parts.length ? 'COMPLETE' : 'HOME_ONLY',
      submitted: true,
      dateLabel: new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' }),
      name: state.name,
      email: state.email,
      phone: state.phone,
      whatsappOptIn: state.whatsappOptIn,
      city: state.city,
      bhkLabel: getBhkLabel(),
      sizeSqft: getSizeSqft(),
      rooms: { ...state.rooms },
      packageName: pkg.name,
      packagePriceMark: pkg.priceMark,
      kitchenCost: cost('kitchen'),
      wardrobeCost: cost('wardrobe'),
      ceilingCost: cost('ceiling'),
      estimateRange: parts.length ? getRange(parts.map((p) => p.cost)) : '',
      parts,
      /* Shown in the admin panel under the heading before the colon */
      specs: parts.flatMap((p) =>
        [...(p.specs || p.rows), ...(p.id === 'ceiling' ? [['Cost', formatINR(p.cost)]] : [])].map(([label, value]) => [`${p.title}: ${label}`, value])
      ),
      ...(quotes.wardrobe ? quotes.wardrobe.lead : { wardrobeCount: 0 }),
    };
  }

  const buildAnswersText = (rec) =>
    [
      `Name: ${rec.name}`,
      `Phone: ${rec.phone}`,
      rec.email ? `Email: ${rec.email}` : '',
      `City: ${rec.city}`,
      `Home: ${rec.bhkLabel}${areaText(rec.sizeSqft)}`,
      `Rooms: ${roomsText(rec.rooms)}`,
      `Package: ${rec.packageName}`,
      ...rec.parts.map((p) => `${p.title}: ${p.text}`),
    ]
      .filter(Boolean)
      .join('\n');

  const buildQuoteText = (rec) =>
    [
      'AAYREK Interiors: my estimate',
      `Ref: ${rec.quoteId}, ${rec.dateLabel}`,
      '',
      buildAnswersText(rec),
      '',
      ...rec.parts.map((p) => `${p.title} estimate: ${p.range}`),
      `Estimated total: ${rec.estimateRange}`,
    ].join('\n');

  /* ---- The steps in order ----
     "flow" is empty for the main steps, or the id of one of the three quotes.
     "label" is shown in the progress bar; "when" leaves out steps that don't apply. */
  const STEPS = [
    { id: 'home', label: 'Home', view: homeView },
    { id: 'rooms', label: 'Rooms', view: roomsView },
    { id: 'package', label: 'Package', view: packageView, wide: true },
    { id: 'details', label: 'Your details', view: detailsView },
    { id: 'quotes', label: 'Know your quote', view: quotesView, wide: true },

    { id: 'kitchen-layout', flow: 'kitchen', label: 'Layout', view: layoutView, wide: true },
    { id: 'kitchen-size', flow: 'kitchen', label: 'Measurements', view: measureView },
    { id: 'kitchen-finish', flow: 'kitchen', label: 'Finish', view: () => finishView('kitchen'), wide: true },
    { id: 'kitchen-board', flow: 'kitchen', label: 'Board', view: () => boardView('kitchen'), wide: true, when: () => getBoards('kitchen').length > 1 },

    { id: 'wardrobe-size', flow: 'wardrobe', label: 'Size', view: wardrobeSizeView },
    { id: 'wardrobe-doors', flow: 'wardrobe', label: 'Doors', view: doorsView, wide: true },
    { id: 'wardrobe-finish', flow: 'wardrobe', label: 'Finish', view: () => finishView('wardrobe'), wide: true },
    { id: 'wardrobe-board', flow: 'wardrobe', label: 'Board', view: () => boardView('wardrobe'), wide: true, when: () => getBoards('wardrobe').length > 1 },

    { id: 'ceiling-rooms', flow: 'ceiling', label: 'Rooms', view: ceilingRoomsView },
    { id: 'ceiling-design', flow: 'ceiling', label: 'Design', view: ceilingDesignView, wide: true },
  ];
  const getStep = () => STEPS.find((s) => s.id === state.step);
  const stepsIn = (flow) => STEPS.filter((s) => s.flow === flow && (!s.when || s.when()));

  /* Where we are: the steps of this flow, and our place in them */
  function getPlace() {
    const step = getStep();
    const steps = stepsIn(step.flow);
    return { flow: step.flow, steps, index: steps.indexOf(step) };
  }
  const isLastOfPart = ({ flow, steps, index }) => Boolean(flow) && index === steps.length - 1;

  /* ---- Progress bar, footer and buttons ---- */
  function syncChrome() {
    const { flow, steps, index } = getPlace();
    const labels = [...steps.map((s) => s.label), ...(flow ? ['Quote'] : [])];

    progressFill.style.transform = `scaleX(${((index + 1) / labels.length).toFixed(3)})`;
    stepper.innerHTML = labels
      .map((label, i) => {
        const cls = i < index ? 'is-done' : i === index ? 'is-active' : '';
        if (i < index) {
          return `
        <button type="button" class="cp-step-node ${cls}" data-step-jump="${steps[i].id}" aria-label="Go back to ${label}">
          <span class="cp-step-dot">✓</span>
          <span class="cp-step-text">${label}</span>
        </button>`;
        }
        return `
        <div class="cp-step-node ${cls}" ${i === index ? 'aria-current="step"' : ''}>
          <span class="cp-step-dot">${i + 1}</span>
          <span class="cp-step-text">${label}</span>
        </div>`;
      })
      .join('');

    footer.style.display = state.step === 'quotes' ? 'none' : 'block';
    backBtn.classList.toggle('is-hidden', state.step === 'home');
    syncButtons();

    contextLabel.textContent = getBhkLabel();
    contextSub.textContent = flow || index > 1 ? `${getPkg().name} package · ${roomSummary(state.rooms)}` : roomSummary(state.rooms);
  }

  function syncButtons() {
    const place = getPlace();
    nextBtn.disabled = state.sending;
    backBtn.disabled = state.sending;
    const isFirstInFlow = Boolean(place.flow) && place.index === 0;
    const backLabel = isFirstInFlow ? '← Back to quotes' : '← Go back';
    backBtn.textContent = backLabel;
    nextBtn.textContent = state.sending
      ? 'Sending…'
      : state.step === 'details'
        ? 'Send my details →'
        : isLastOfPart(place)
          ? `Get my ${getPart(place.flow).title.toLowerCase()} quote →`
          : 'Next →';
  }

  /* Re-render after a choice on the same step: keep the scroll position and keyboard focus */
  function renderInPlace() {
    const y = window.scrollY;
    const { dataset } = document.activeElement || {};
    const key = dataset && Object.keys(dataset)[0];
    const value = key && dataset[key];
    const delta = dataset && dataset.delta;
    render();
    window.scrollTo({ top: y, behavior: 'auto' });
    if (!key) return;
    const match = qsa('button, select', viewport).find((el) => el.dataset[key] === value && el.dataset.delta === delta);
    if (match) match.focus({ preventScroll: true });
  }

  function render() {
    syncChrome();
    const step = getStep();
    viewport.classList.toggle('cp-viewport--wide', Boolean(step.wide));
    viewport.innerHTML = `${step.view()}<p class="cp-err" id="cpErr" role="alert"></p>`;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---- Pieces shared by the screens ---- */
  function kicker() {
    const { flow, steps, index } = getPlace();
    const backBtnInline = flow
      ? `<button type="button" class="cp-inline-back" data-do="back">${index === 0 ? '← Back to quotes' : '← Go back'}</button>`
      : '';
    if (flow) {
      return `
        <div class="cp-flow-bar">
          ${backBtnInline}
          <p class="cp-kicker">${getPart(flow).title} quote · Step ${index + 1} of ${steps.length}</p>
        </div>`;
    }
    return `<p class="cp-kicker">Step ${index + 1} of ${steps.length}</p>`;
  }

  /* A row with one round button, e.g. a home type or a wardrobe height */
  const radioRow = ({ attr, label, meta, selected, more = '' }) => `
    <div class="cp-option-card ${selected ? 'is-selected' : ''}">
      <button type="button" class="cp-radio-row" ${attr} aria-pressed="${selected}">
        <span class="cp-radio-left">
          <span class="cp-dot" aria-hidden="true"></span>
          <span class="cp-radio-label">${label}</span>
        </span>
        <span class="cp-radio-meta">${meta}</span>
      </button>
      ${more}
    </div>`;

  /* A row with − and +, e.g. a room */
  const counterRow = ({ key, value, label, note, count, min, max }) => `
    <div class="cp-room-row ${count === 0 ? 'is-zero' : ''} ${count === max ? 'is-at-max' : ''}">
      <div class="cp-room-info">
        <strong>${label} <span class="cp-cap-tag">Up to ${max}</span></strong>
        <span>${note}</span>
      </div>
      <div class="cp-counter">
        <button type="button" data-${key}="${value}" data-delta="-1" aria-label="Fewer: ${label}" ${count <= min ? 'disabled' : ''}>−</button>
        <output data-count="${value}" aria-live="polite">${count}</output>
        <button type="button" data-${key}="${value}" data-delta="1" aria-label="More: ${label}" ${count >= max ? 'disabled' : ''}>+</button>
      </div>
    </div>`;

  /* A card with a picture. "picture" is an <img> or a drawing. */
  const pickCard = ({ attr, title, tier = '', picture, body, meta = '', selected }) => `
    <button type="button" class="cp-pick-card ${selected ? 'is-selected' : ''}" ${attr} aria-pressed="${selected}">
      <div class="cp-pick-head">
        <span class="cp-dot" aria-hidden="true"></span>
        <span class="cp-pick-title">${title}</span>
        ${tier ? `<span class="cp-pick-tier">${tier}</span>` : ''}
      </div>
      <div class="cp-pick-img">${picture}</div>
      <div class="cp-pick-body">
        ${body}
        ${meta ? `<p class="cp-pick-meta">${meta}</p>` : ''}
      </div>
    </button>`;
  const photo = (item) => `<img src="${item.image}" alt="${item.alt}" />`;
  const pickGrid = (cards) => {
    const columns = cards.length === 1 ? 1 : cards.length === 2 ? 2 : 3;
    return `<div class="cp-grid-${columns}">${cards.join('')}</div>`;
  };

  /* Top-down drawing of a kitchen: compact thumbnail for layout cards */
  const PLANS = {
    l: { sides: [[34, 42, 24, 46], [34, 18, 112, 24]], fridge: [46, 74], sink: [82, 30], hob: [126, 30] },
    straight: { sides: [[26, 38, 128, 24]], fridge: [40, 50], sink: [88, 50], hob: [134, 50] },
    u: { sides: [[34, 42, 24, 46], [34, 18, 112, 24], [122, 42, 24, 46]], fridge: [46, 74], sink: [90, 30], hob: [134, 66] },
    parallel: { sides: [[34, 16, 112, 24], [34, 62, 112, 24]], fridge: [48, 28], sink: [94, 28], hob: [90, 74] },
  };
  function planDrawing(layout) {
    const plan = PLANS[layout.id];
    const [fx, fy] = plan.fridge;
    const [sx, sy] = plan.sink;
    const [hx, hy] = plan.hob;
    const counters = plan.sides.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="cp-plan__counter"/>`).join('');
    const inside = `<rect x="${fx - 8}" y="${fy - 8}" width="16" height="16" class="cp-plan__fridge"/>
       <rect x="${sx - 10}" y="${sy - 6}" width="20" height="12" class="cp-plan__line"/><circle cx="${sx}" cy="${sy}" r="1.6" class="cp-plan__dot"/>
       ${[[-4, -4], [4, -4], [-4, 4], [4, 4]].map(([dx, dy]) => `<circle cx="${hx + dx}" cy="${hy + dy}" r="2.8" class="cp-plan__line"/>`).join('')}`;
    return `<svg viewBox="0 0 180 104" class="cp-plan" role="img" aria-label="${layout.label} kitchen seen from above">${counters}${inside}</svg>`;
  }

  /* Detailed architectural plan for the Measurements screen (viewBox 0 0 260 168).
     Shows all walls, fridge/sink/hob landmarks, side badges (A, B, C) and live feet dimensions. */
  const MEASURE_PLANS = {
    l: {
      walls: ['M66 138 V40 H204'],
      sides: [
        { rect: [66, 70, 30, 68], badge: [81, 92], dim: { line: [54, 70, 54, 138], ticks: [[50, 70, 58, 70], [50, 138, 58, 138]], text: [28, 104], stacked: true }, hint: 'Left wall (fridge side)' },
        { rect: [66, 40, 138, 30], badge: [146, 55], dim: { line: [66, 28, 204, 28], ticks: [[66, 24, 66, 32], [204, 24, 204, 32]], text: [135, 16], stacked: false }, hint: 'Back wall (sink & hob side)' },
      ],
      fridge: [81, 121],
      sink: [114, 55],
      hob: [180, 55],
      floor: [148, 110],
    },
    straight: {
      walls: ['M46 68 H214'],
      sides: [
        { rect: [46, 68, 168, 34], badge: [146, 85], dim: { line: [46, 54, 214, 54], ticks: [[46, 50, 46, 58], [214, 50, 214, 58]], text: [130, 41], stacked: false }, hint: 'Single wall' },
      ],
      fridge: [68, 85],
      sink: [114, 85],
      hob: [186, 85],
      floor: [130, 130],
    },
    u: {
      walls: ['M66 138 V40 H194 V138'],
      sides: [
        { rect: [66, 70, 30, 68], badge: [81, 92], dim: { line: [54, 70, 54, 138], ticks: [[50, 70, 58, 70], [50, 138, 58, 138]], text: [28, 104], stacked: true }, hint: 'Left wall (fridge side)' },
        { rect: [66, 40, 128, 30], badge: [144, 55], dim: { line: [66, 28, 194, 28], ticks: [[66, 24, 66, 32], [194, 24, 194, 32]], text: [130, 16], stacked: false }, hint: 'Back wall (sink side)' },
        { rect: [164, 70, 30, 68], badge: [179, 92], dim: { line: [206, 70, 206, 138], ticks: [[202, 70, 210, 70], [202, 138, 210, 138]], text: [232, 104], stacked: true }, hint: 'Right wall (hob side)' },
      ],
      fridge: [81, 121],
      sink: [104, 55],
      hob: [179, 121],
      floor: [130, 110],
    },
    parallel: {
      walls: ['M52 42 H208', 'M52 128 H208'],
      sides: [
        { rect: [52, 42, 156, 30], badge: [118, 57], dim: { line: [52, 29, 208, 29], ticks: [[52, 25, 52, 33], [208, 25, 208, 33]], text: [130, 17], stacked: false }, hint: 'Top wall (fridge & sink)' },
        { rect: [52, 98, 156, 30], badge: [104, 113], dim: { line: [52, 141, 208, 141], ticks: [[52, 137, 52, 145], [208, 137, 208, 145]], text: [130, 155], stacked: false }, hint: 'Opposite wall (hob)' },
      ],
      fridge: [74, 57],
      sink: [170, 57],
      hob: [162, 113],
      floor: [130, 85],
    },
  };

  function measurePlanDrawing(layout, sides) {
    const plan = MEASURE_PLANS[layout.id];
    const [fx, fy] = plan.fridge;
    const [sx, sy] = plan.sink;
    const [hx, hy] = plan.hob;

    const walls = plan.walls.map((d) => `<path d="${d}" class="cp-plan__wall"/>`).join('');
    const counters = plan.sides
      .map((s, i) => {
        const [x, y, w, h] = s.rect;
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="cp-plan__counter cp-plan__side" data-plan-side="${i}" role="button" tabindex="-1" aria-label="Select Side ${SIDE_NAMES[i]}"/>`;
      })
      .join('');

    const appliances = `
      <rect x="${fx - 8}" y="${fy - 8}" width="16" height="16" class="cp-plan__fridge"/>
      <rect x="${sx - 10}" y="${sy - 6}" width="20" height="12" class="cp-plan__line"/><circle cx="${sx}" cy="${sy}" r="1.6" class="cp-plan__dot"/>
      ${[[-4, -4], [4, -4], [-4, 4], [4, 4]].map(([dx, dy]) => `<circle cx="${hx + dx}" cy="${hy + dy}" r="2.8" class="cp-plan__line"/>`).join('')}`;

    const badges = plan.sides
      .map((s, i) => {
        const [bx, by] = s.badge;
        return `
        <g class="cp-plan__badge" data-plan-side="${i}">
          <circle cx="${bx}" cy="${by}" r="9.5" class="cp-plan__badge-bg"/>
          <text x="${bx}" y="${by}" class="cp-plan__badge-letter">${SIDE_NAMES[i]}</text>
        </g>`;
      })
      .join('');

    const dims = plan.sides
      .map((s, i) => {
        const { line: [x1, y1, x2, y2], ticks, text: [tx, ty], stacked } = s.dim;
        const ft = sides[i];
        const tickLines = ticks.map(([a, b, c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join('');
        const label = stacked
          ? `<text x="${tx}" y="${ty - 6}" class="cp-plan__dim-name">${SIDE_NAMES[i]}</text><text x="${tx}" y="${ty + 7}" class="cp-plan__dim-val">${ft} ft</text>`
          : `<text x="${tx}" y="${ty}" class="cp-plan__dim-inline">${SIDE_NAMES[i]} · ${ft} ft</text>`;
        return `
        <g class="cp-plan__dim" data-plan-side="${i}">
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>
          ${tickLines}
          ${label}
        </g>`;
      })
      .join('');

    const label = `${layout.label} kitchen with ${sides.map((ft, i) => `Side ${SIDE_NAMES[i]} ${ft} ft`).join(', ')}`;
    return `<svg viewBox="0 0 260 168" class="cp-plan cp-plan--measure" role="img" aria-label="${label}">${counters}${walls}${appliances}${badges}${dims}</svg>`;
  }

  /* ---- Main screens ---- */
  function homeView() {
    const more = (b) => {
      if (b.sizes)
        return `
          <div class="cp-sub-options">
            ${b.sizes
              .map(
                (sz) => `
                <button type="button" class="cp-sub-btn ${state.sizeId === sz.id ? 'is-selected' : ''}" data-size="${sz.id}" aria-pressed="${state.sizeId === sz.id}">
                  <span>
                    <strong>${sz.label}</strong>
                    <small>${sz.sqft.toLocaleString('en-IN')} sq ft</small>
                  </span>
                  <span class="cp-sub-mark" aria-hidden="true"></span>
                </button>`
              )
              .join('')}
          </div>`;
      if (b.asksArea)
        return `
          <div class="cp-sub-options cp-field">
            <label for="cpArea">Area in sq ft (optional)</label>
            <input type="text" id="cpArea" inputmode="numeric" maxlength="6" value="${escapeAttr(state.area)}" placeholder="For example, 3000" />
          </div>`;
      return '';
    };
    return `
      ${kicker()}
      <h1 class="cp-title">What size is your home?</h1>
      <p class="cp-sub">Pick the option closest to your home. You can change the rooms next.</p>
      <div class="cp-stack">
        ${C.bhkTypes
          .map((b) => {
            const selected = b.id === state.bhkId;
            return radioRow({
              attr: `data-bhk="${b.id}"`,
              label: b.label,
              meta: b.maxBedrooms ? 'Choose your rooms next' : roomSummary(b.rooms),
              selected,
              more: selected ? more(b) : '',
            });
          })
          .join('')}
      </div>`;
  }

  function roomsView() {
    return `
      ${kicker()}
      <h1 class="cp-title">Which rooms should we design?</h1>
      <p class="cp-sub">We have filled in the usual rooms for a <strong>${getBhkLabel()}</strong>. Use − and + to change them.</p>
      <div class="cp-stack">
        ${C.roomDefs
          .map((r) =>
            counterRow({ key: 'room', value: r.id, label: r.label, note: r.note, count: state.rooms[r.id] || 0, min: getRoomMin(r.id), max: getRoomMax(r.id) })
          )
          .join('')}
      </div>`;
  }

  function packageView() {
    return `
      ${kicker()}
      <h1 class="cp-title">Choose a package</h1>
      <p class="cp-sub">Pick the one that suits your budget. It decides which finishes and materials you can choose later.</p>
      ${pickGrid(
        D.packages.map((pkg) =>
          pickCard({
            attr: `data-pkg="${pkg.id}"`,
            title: pkg.name,
            tier: pkg.priceMark,
            picture: photo(pkg),
            body: `<p>${pkg.subtitle}</p><ul class="cp-check-list">${pkg.highlights.slice(0, 3).map((h) => `<li>${h}</li>`).join('')}</ul>`,
            meta: pkg.warranty,
            selected: pkg.id === state.packageId,
          })
        )
      )}`;
  }

  function detailsView() {
    return `
      ${kicker()}
      <h1 class="cp-title">Where can we reach you?</h1>
      <p class="cp-sub">Send your details to our team, then see the price of your kitchen, wardrobes and false ceiling.</p>
      <form class="cp-form" id="cpLeadForm" novalidate>
        <div class="cp-field">
          <label for="cpName">Your name *</label>
          <input type="text" id="cpName" autocomplete="name" value="${escapeAttr(state.name)}" placeholder="Your name" required />
        </div>
        <div class="cp-field">
          <label for="cpPhone">Phone or WhatsApp number *</label>
          <input type="tel" id="cpPhone" autocomplete="tel" value="${escapeAttr(state.phone)}" placeholder="+91 98XXX XXXXX" required />
        </div>
        <div class="cp-field">
          <label for="cpCity">City *</label>
          <select id="cpCity">
            ${D.brand.cities.map((city) => `<option value="${city}" ${state.city === city ? 'selected' : ''}>${city}</option>`).join('')}
          </select>
        </div>
        <div class="cp-field">
          <label for="cpEmail">Email (optional)</label>
          <input type="email" id="cpEmail" autocomplete="email" value="${escapeAttr(state.email)}" placeholder="name@example.com" />
        </div>
        <label class="cp-checkbox">
          <input type="checkbox" id="cpWaOpt" ${state.whatsappOptIn ? 'checked' : ''} />
          <span>You can contact me on WhatsApp</span>
        </label>
      </form>`;
  }

  function quotesView() {
    const rec = state.record;
    const wardrobesMissing = wardrobesRequired() && !state.quotes.wardrobe;
    const card = (p) => {
      const quote = rec.parts.find((q) => q.id === p.id);
      return `
        <article class="cp-quote-card ${quote ? 'is-done' : ''}" id="cpPart-${p.id}" tabindex="-1">
          <div class="cp-pick-img">${photo(p)}</div>
          <div class="cp-quote-card__body">
            <h2 class="cp-pick-title">${p.title}</h2>
            ${
              quote
                ? `
                  <p class="cp-quote-card__price">${quote.range}</p>
                  <dl class="cp-quote-card__rows">
                    ${quote.rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}
                  </dl>
                  <button type="button" class="cp-btn-outline" data-open="${p.id}">Change<span class="cp-sr"> the ${p.title.toLowerCase()} quote</span></button>`
                : `
                  <p>${p.text}</p>
                  ${p.id === 'wardrobe' && wardrobesMissing ? `<p class="cp-quote-card__need">Needed for a ${getBhk().label}</p>` : ''}
                  <button type="button" class="cp-btn-primary" data-open="${p.id}">Get ${p.title.toLowerCase()} quote</button>`
            }
          </div>
        </article>`;
    };

    const summary = !rec.parts.length
      ? ''
      : wardrobesMissing
        ? `<p class="cp-send"><strong>One more to go.</strong> A ${getBhk().label} quote includes wardrobes. Get your wardrobe quote to see the total.</p>`
        : `
          <div class="cp-result-hero">
            <p class="cp-result-kicker">Your estimated total</p>
            <p class="cp-result-range">${rec.estimateRange}</p>
            <p class="cp-result-note">
              ${rec.parts.map((p) => p.title).join(' + ')} for your <strong>${rec.bhkLabel}</strong> in <strong>${rec.city}</strong>,
              <strong>${rec.packageName}</strong> package. We confirm the final price after a site visit.
            </p>
            <div class="cp-btn-row">
              <button type="button" class="cp-btn-primary cp-btn-gold" data-do="pdf">Download as PDF</button>
              <a href="${whatsAppLink(buildQuoteText(rec))}" target="_blank" rel="noopener noreferrer" class="cp-btn-outline">Share on WhatsApp</a>
            </div>
          </div>`;

    return `
      <p class="cp-kicker"><span class="cp-send__tick" aria-hidden="true">✓</span> Thank you, ${escapeAttr(rec.name)}. Your details are with our team.</p>
      <h1 class="cp-title" id="cpQuotesTitle" tabindex="-1">Know your quote</h1>
      <p class="cp-sub">
        ${
          state.startedOver
            ? 'You changed your home or package, so please get these quotes again.'
            : rec.parts.length === visibleParts().length
              ? 'Here are your prices. You can still change any of them.'
              : 'Choose a part of your home to see its price. You can do one or all of them.'
        }
      </p>
      <div class="cp-quote-grid">${visibleParts().map(card).join('')}</div>
      ${summary}
      <div class="cp-result-actions">
        <p class="cp-send__ref">Your reference: ${rec.quoteId}. We will contact you on ${escapeAttr(rec.phone)}.</p>
        <div class="cp-btn-row">
          <button type="button" class="cp-text-link" data-do="edit">Change my home or package</button>
          <button type="button" class="cp-text-link" data-do="restart">Start again</button>
          <a href="index.html" class="cp-text-link">Back to home page</a>
        </div>
      </div>`;
  }

  /* ---- Kitchen ---- */
  function layoutView() {
    return `
      ${kicker()}
      <h1 class="cp-title">Select the layout of your kitchen</h1>
      <p class="cp-sub">The gold square is the fridge. We plan the exact places with you later.</p>
      <div class="cp-grid-4">
        ${C.kitchen.layouts
          .map((l) =>
            pickCard({ attr: `data-layout="${l.id}"`, title: l.label, picture: planDrawing(l), body: `<p>${l.note}</p>`, selected: l.id === state.kitchen.layoutId })
          )
          .join('')}
      </div>`;
  }

  function measureView() {
    const layout = getLayout();
    const { sides } = state.kitchen;
    const plan = MEASURE_PLANS[layout.id];
    const options = (value) => {
      let html = '';
      for (let ft = C.kitchen.minFt; ft <= C.kitchen.maxFt; ft += 1) html += `<option value="${ft}" ${ft === value ? 'selected' : ''}>${ft} ft</option>`;
      return html;
    };
    const sideSummary = sides
      .map(
        (ft, i) => `
        <span class="cp-measure__pill" data-plan-side="${i}">
          <span class="cp-side-badge" aria-hidden="true">${SIDE_NAMES[i]}</span>
          <span>${ft} ft</span>
        </span>`
      )
      .join('');
    return `
      ${kicker()}
      <h1 class="cp-title">Check the measurements</h1>
      <p class="cp-sub">We have filled in standard sizes for ${layout.id === 'l' ? 'an' : 'a'} ${layout.label} kitchen. Change each wall length below — the diagram updates live.</p>
      <div class="cp-measure" id="cpMeasure">
        <div class="cp-measure__visual">
          <div class="cp-measure__plan">${measurePlanDrawing(layout, sides)}</div>
          <div class="cp-measure__pills">${sideSummary}</div>
          <div class="cp-measure__legend" aria-hidden="true">
            <span><i class="cp-legend-key cp-legend-key--fridge"></i>Fridge</span>
            <span><i class="cp-legend-key cp-legend-key--sink"></i>Sink</span>
            <span><i class="cp-legend-key cp-legend-key--hob"></i>Hob</span>
          </div>
        </div>
        <div class="cp-measure__fields">
          ${sides
            .map(
              (ft, i) => `
              <div class="cp-field cp-side-field" data-side-wrap="${i}">
                <label class="cp-side-label" for="cpSide${i}">
                  <span class="cp-side-badge" aria-hidden="true">${SIDE_NAMES[i]}</span>
                  <span>Side ${SIDE_NAMES[i]}</span>
                  <span class="cp-side-hint">${plan.sides[i].hint}</span>
                </label>
                <select id="cpSide${i}" data-side="${i}">${options(ft)}</select>
              </div>`
            )
            .join('')}
          <p class="cp-measure__total">Total counter length: <strong>${sum(sides)} ft</strong></p>
        </div>
      </div>`;
  }

  /* ---- Finish and board, used by the kitchen and the wardrobe ---- */
  function finishView(part) {
    const finishes = getFinishes();
    const finish = getFinish(part);
    const boards = getBoards(part);
    const isKitchen = part === 'kitchen';
    const place = isKitchen ? 'kitchen cabinets' : 'wardrobe doors';
    return `
      ${kicker()}
      <h1 class="cp-title">Choose the outside finish</h1>
      <p class="cp-sub">
        This is the surface you see on the ${place}. ${finishes.length > 1 ? `These finishes come with your ${getPkg().name} package.` : `Your ${getPkg().name} package comes with ${finish.label.toLowerCase()}.`}
        ${isKitchen && finishes.length > 1 ? 'The estimate is the same for each of them.' : ''}
      </p>
      ${pickGrid(
        finishes.map((f) =>
          pickCard({ attr: `data-finish="${f.id}"`, title: f.label, tier: isKitchen ? '' : f.tier, picture: photo(f), body: `<p>${f.proTip}</p>`, selected: f.id === finish.id })
        )
      )}
      <fieldset class="cp-chips">
        <legend>${finish.looksTitle} <span>(optional)</span></legend>
        ${['', ...finish.looks]
          .map(
            (look) => `
            <button type="button" class="cp-chip ${look === state[part].look ? 'is-selected' : ''}" data-look="${look}" aria-pressed="${look === state[part].look}">${look || 'Help me decide'}</button>`
          )
          .join('')}
      </fieldset>
      ${boards.length === 1 ? `<p class="cp-note">Board inside: <strong>${boards[0].label}</strong>. ${boards[0].desc}</p>` : ''}`;
  }

  function boardView(part) {
    const boards = getBoards(part);
    const isKitchen = part === 'kitchen';
    const credits = C.corePhotoCredits.filter(([label]) => boards.some((b) => b.label.split(' ')[0] === label.split(' ')[0]));
    return `
      ${kicker()}
      <h1 class="cp-title">Choose the board inside</h1>
      <p class="cp-sub">
        This is the material under the finish. It decides how strong and moisture-resistant your ${isKitchen ? 'kitchen' : 'wardrobe'} is.
        ${isKitchen ? 'The estimate is the same for each of them.' : ''}
      </p>
      ${pickGrid(
        boards.map((b) =>
          pickCard({
            attr: `data-board="${b.id}"`,
            title: b.label,
            tier: isKitchen ? '' : b.tier,
            picture: photo(b),
            body: `<p>${b.desc}</p>`,
            meta: (isKitchen && b.kitchenTip) || b.proTip,
            selected: b.id === getBoard(part).id,
          })
        )
      )}
      <p class="cp-credit">
        Photos show the type of board. The exact sheet depends on the brand.
        ${
          credits.length
            ? `Credits: ${credits.map(([label, by, url]) => `${label} by <a href="${url}" target="_blank" rel="noopener noreferrer">${by}</a>`).join(', ')}, cropped, from Wikimedia Commons under
               <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>.`
            : ''
        }
      </p>`;
  }

  /* ---- Wardrobe ---- */
  function wardrobeSizeView() {
    return `
      ${kicker()}
      <h1 class="cp-title">How many wardrobes, and how tall?</h1>
      <p class="cp-sub">The usual choice is one 7 ft wardrobe for each bedroom.</p>
      <div class="cp-stack">
        ${counterRow({ key: 'wardrobes', value: 'count', label: 'Number of wardrobes', note: 'One for each bedroom', count: state.wardrobe.count, min: 1, max: state.rooms.bedroom })}
        <h2 class="cp-group-title">Height</h2>
        ${C.wardrobeHeights
          .map((h) => radioRow({ attr: `data-height="${h.id}"`, label: h.label, meta: `${h.note}${h.standard ? ' · Standard' : ''}`, selected: h.id === state.wardrobe.heightId }))
          .join('')}
      </div>`;
  }

  function doorsView() {
    return `
      ${kicker()}
      <h1 class="cp-title">Sliding or swing doors?</h1>
      <p class="cp-sub">This applies to all of your wardrobes.</p>
      ${pickGrid(
        C.wardrobeTypes.map((t) =>
          pickCard({ attr: `data-doors="${t.id}"`, title: t.label, picture: photo(t), body: `<p>${t.desc}</p>`, meta: t.tip, selected: t.id === state.wardrobe.typeId })
        )
      )}`;
  }

  /* ---- False ceiling ---- */
  function ceilingRoomsView() {
    return `
      ${kicker()}
      <h1 class="cp-title">Which rooms need a false ceiling?</h1>
      <p class="cp-sub">
        ${getSizeSqft() ? 'The room sizes come from the size of your home.' : `You did not give an area, so these sizes are for a home of ${getBhk().sqft.toLocaleString('en-IN')} sq ft.`}
        We measure every room at the site visit.
      </p>
      <div class="cp-stack">
        ${getCeilingRooms()
          .map((r) =>
            counterRow({
              key: 'ceiling',
              value: r.id,
              label: r.label,
              note: `About ${Math.round(getRoomArea(r.id))} sq ft${state.rooms[r.id] > 1 ? ' each' : ''}`,
              count: state.ceiling.rooms[r.id] || 0,
              min: 0,
              max: state.rooms[r.id],
            })
          )
          .join('')}
      </div>
      <p class="cp-measure__total">Total ceiling area: <strong>about ${Math.round(getCeilingArea()).toLocaleString('en-IN')} sq ft</strong></p>`;
  }

  function ceilingDesignView() {
    const designs = getDesigns();
    return `
      ${kicker()}
      <h1 class="cp-title">Choose the ceiling design</h1>
      <p class="cp-sub">
        ${designs.length > 1 ? `These designs come with your ${getPkg().name} package. The price depends on the design.` : `Your ${getPkg().name} package comes with a ${designs[0].label.toLowerCase()} ceiling.`}
      </p>
      ${pickGrid(
        designs.map((d) => pickCard({ attr: `data-design="${d.id}"`, title: d.label, picture: photo(d), body: `<p>${d.desc}</p>`, selected: d.id === getDesign().id }))
      )}`;
  }

  /* ---- Choices ----
     Each key is a data attribute, e.g. data-bhk="2bhk" runs CHOICES.bhk('2bhk'). */
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const flowOf = () => state[getStep().flow];
  const CHOICES = {
    bhk(id) {
      if (id === state.bhkId) return;
      state.bhkId = id;
      state.sizeId = getBhk().sizes ? getBhk().sizes[0].id : null;
      state.rooms = { ...getBhk().rooms };
    },
    size: (id) => (state.sizeId = id),
    room: (id, delta) => (state.rooms[id] = clamp((state.rooms[id] || 0) + delta, getRoomMin(id), getRoomMax(id))),
    pkg: (id) => (state.packageId = id),
    layout(id) {
      if (id === state.kitchen.layoutId) return;
      state.kitchen.layoutId = id;
      state.kitchen.sides = [...getLayout().sides];
    },
    finish(id) {
      if (id !== flowOf().finishId) Object.assign(flowOf(), { finishId: id, look: '' });
    },
    look: (look) => (flowOf().look = look),
    board: (id) => (flowOf().boardId = id),
    wardrobes: (_, delta) => (state.wardrobe.count = clamp(state.wardrobe.count + delta, 1, state.rooms.bedroom)),
    height: (id) => (state.wardrobe.heightId = id),
    doors: (id) => (state.wardrobe.typeId = id),
    ceiling: (id, delta) => (state.ceiling.rooms[id] = clamp((state.ceiling.rooms[id] || 0) + delta, 0, state.rooms[id])),
    design: (id) => (state.ceiling.designId = id),
  };

  const ACTIONS = {
    pdf: downloadPdf,
    back: goBack,
    edit: () => goTo('home', -1),
    restart() {
      Object.assign(state, { quoteId: null, record: null, quotes: {}, quotedFor: '', startedOver: false });
      goTo('home', -1);
    },
  };

  function setActiveSide(index) {
    const box = qs('#cpMeasure', viewport);
    if (!box) return;
    if (index === null || index === undefined || index === '') delete box.dataset.activeSide;
    else box.dataset.activeSide = String(index);
  }

  stepper.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step-jump]');
    if (!btn || state.sending) return;
    readDetails();
    goTo(btn.dataset.stepJump, -1);
  });

  viewport.addEventListener('click', (e) => {
    const planSide = e.target.closest('[data-plan-side]');
    if (planSide && state.step === 'kitchen-size') {
      const idx = planSide.dataset.planSide;
      const sel = qs(`#cpSide${idx}`, viewport);
      if (sel) {
        sel.focus();
        setActiveSide(idx);
      }
      return;
    }
    const btn = e.target.closest('button');
    if (!btn || state.sending) return;
    const [key] = Object.keys(btn.dataset);
    if (key === 'do') ACTIONS[btn.dataset.do](btn);
    else if (key === 'open') goTo(stepsIn(btn.dataset.open)[0].id, 1);
    else if (CHOICES[key]) {
      CHOICES[key](btn.dataset[key], Number(btn.dataset.delta));
      renderInPlace();
      if (btn.dataset.delta) bumpCount(btn.dataset[key]);
    }
  });
  viewport.addEventListener('focusin', (e) => {
    if (e.target.dataset && e.target.dataset.side !== undefined) setActiveSide(e.target.dataset.side);
  });
  viewport.addEventListener('focusout', (e) => {
    if (e.target.dataset && e.target.dataset.side !== undefined) setActiveSide(null);
  });
  viewport.addEventListener('pointerover', (e) => {
    if (state.step !== 'kitchen-size') return;
    const el = e.target.closest('[data-plan-side], [data-side-wrap]');
    if (el) {
      setActiveSide(el.dataset.planSide ?? el.dataset.sideWrap);
      return;
    }
    const active = document.activeElement;
    if (active && active.dataset && active.dataset.side !== undefined) setActiveSide(active.dataset.side);
    else setActiveSide(null);
  });
  viewport.addEventListener('pointerleave', () => {
    const active = document.activeElement;
    if (active && active.dataset && active.dataset.side !== undefined) setActiveSide(active.dataset.side);
    else setActiveSide(null);
  });
  viewport.addEventListener('input', (e) => {
    if (e.target.id !== 'cpArea') return;
    e.target.value = e.target.value.replace(/\D/g, '');
    state.area = e.target.value;
  });
  viewport.addEventListener('change', (e) => {
    if (!e.target.dataset.side) return;
    const sideIndex = Number(e.target.dataset.side);
    state.kitchen.sides[sideIndex] = Number(e.target.value);
    renderInPlace();
    setActiveSide(sideIndex);
  });

  function bumpCount(value) {
    const out = qs(`[data-count="${value}"]`, viewport);
    out.classList.remove('is-bumped');
    void out.offsetWidth;
    out.classList.add('is-bumped');
  }

  async function downloadPdf(btn) {
    const err = qs('#cpErr', viewport);
    btn.disabled = true;
    btn.textContent = 'Preparing…';
    err.textContent = '';
    try {
      const rec = state.record;
      await window.AAYREK_PDF.download(rec, { home: `${rec.bhkLabel}${areaText(rec.sizeSqft)}`, rooms: roomsText(rec.rooms) });
    } catch {
      err.textContent = 'The PDF could not be created. Please check your connection and try again.';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Download as PDF';
    }
  }

  /* ---- Moving between steps ---- */
  let stepTransition = null;

  /* Slides to another step (styles/transitions.css). Resolves once the new step is on the page. */
  function goTo(id, direction) {
    const show = () => {
      state.step = id;
      render();
    };
    if (reduceMotion || !document.startViewTransition) {
      show();
      return Promise.resolve();
    }
    const root = document.documentElement;
    root.dataset.step = direction > 0 ? 'next' : 'back';
    const transition = document.startViewTransition(show);
    stepTransition = transition;
    const finish = () => {
      if (stepTransition === transition) delete root.dataset.step;
    };
    transition.finished.then(finish, finish);
    transition.ready.catch(() => {}); // skipped when the next step starts early
    return transition.updateCallbackDone;
  }

  /* What must be right before leaving a step; returns a message when it is not */
  const CHECKS = {
    home: () => (getBhk().asksArea && state.area && (getSizeSqft() < 300 || getSizeSqft() > 50000) ? 'Please check the area, or leave it empty.' : ''),
    rooms: () => (getCeilingRooms().length ? '' : 'Please keep at least one living room, kitchen, bedroom or dining room.'),
    'ceiling-rooms': () => (getCeilingArea() > 0 ? '' : 'Please choose at least one room.'),
  };

  function goNext() {
    if (state.sending) return;
    const err = qs('#cpErr', viewport);
    const message = CHECKS[state.step] ? CHECKS[state.step]() : '';
    if (message) {
      err.textContent = message;
      return;
    }
    const place = getPlace();
    if (state.step === 'details') sendDetails(err);
    else if (isLastOfPart(place)) savePart(place.flow, err);
    else goTo(place.steps[place.index + 1].id, 1);
  }

  function goBack() {
    if (state.sending) return;
    readDetails();
    const { flow, steps, index } = getPlace();
    if (index > 0) goTo(steps[index - 1].id, -1);
    else if (flow) goTo('quotes', -1);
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

  /* Saves the lead, then runs onSaved. Nothing new is shown unless the backend confirms it. */
  async function saveLead(quotes, part, err, onSaved) {
    const record = buildRecord(quotes);
    err.textContent = '';
    state.sending = true;
    syncButtons();
    let saved = true;
    try {
      await LEADS.send({ ...record, part });
    } catch {
      saved = false;
    }
    state.sending = false;

    if (saved) {
      Object.assign(state, { quotes, record });
      await onSaved();
      return;
    }
    syncButtons();
    nextBtn.textContent = 'Try again';
    const text = `Hello AAYREK Interiors, I would like an estimate.\n\n${buildAnswersText(record)}`;
    err.innerHTML = `Your ${part ? 'choices' : 'details'} were not sent. Please check your connection and try again, or <a href="${whatsAppLink(text)}" target="_blank" rel="noopener noreferrer">send them on WhatsApp</a>.`;
  }

  /* The customer must send their details before "Know your quote" opens */
  function sendDetails(err) {
    readDetails();
    const fail = (message, field) => {
      err.textContent = message;
      qs(field, viewport).focus();
    };
    const digits = state.phone.replace(/\D/g, '').length;
    if (!state.name) return fail('Please enter your name.', '#cpName');
    if (digits < 10 || digits > 15) return fail('Please enter a valid phone or WhatsApp number.', '#cpPhone');
    if (state.email && !qs('#cpEmail').checkValidity()) return fail('Please check your email address.', '#cpEmail');

    /* Quotes made for another home or package no longer fit */
    const changed = state.quotedFor !== answersKey();
    const hadQuotes = Object.keys(state.quotes).length > 0;
    return saveLead(changed ? {} : state.quotes, '', err, async () => {
      if (changed) {
        state.startedOver = hadQuotes || state.startedOver;
        state.quotedFor = answersKey();
        resetChoices();
      }
      await goTo('quotes', 1);
      qs('#cpQuotesTitle').focus({ preventScroll: true });
    });
  }

  /* A finished flow: save it on the same lead, then show its price on "Know your quote" */
  function savePart(part, err) {
    return saveLead({ ...state.quotes, [part]: PARTS[part].quote() }, part, err, async () => {
      state.startedOver = false;
      await goTo('quotes', 1);
      const card = qs(`#cpPart-${part}`);
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'nearest' });
    });
  }

  backBtn.addEventListener('click', goBack);
  nextBtn.addEventListener('click', goNext);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !['BUTTON', 'A'].includes(e.target.tagName) && state.step !== 'quotes') {
      e.preventDefault();
      goNext();
    }
  });

  render();
})();
