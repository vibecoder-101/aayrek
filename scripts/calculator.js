/* ==========================================================================
   AAYREK INTERIORS — Quote calculator (v7)
   Home -> Rooms -> Package -> Your details -> Know your quote
   "Know your quote" opens three short flows: Kitchen, Wardrobe and False ceiling.
   The customer's details are sent to the backend (/api/leads) before any price is shown, and each
   finished flow updates that same lead, so the admin panel always has every choice.
   What each package offers comes from the quotation plan (scripts/quote-plan.js), which the admin
   edits in Admin -> Quotation Builder.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.AAYREK_DATA;
  const PLAN = window.AAYREK_PLAN;
  if (!D || !D.calculator || !PLAN) return;

  const C = D.calculator;
  const LEADS = window.AAYREK_LEADS;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Live pricing adjustments loaded from /api/pricing (managed in Admin -> Pricing).
     Keep one rate snapshot throughout the customer session. */
  const PRICING_RULES = {
    kitchenHardware: {},
    wardrobeHardware: {},
    ceilingHardware: {},
    extras: {},
    discountPct: 0,
    handlingFeePct: 0,
    gstPct: 0,
    rangeLowFactor: 0.92,
    rangeHighFactor: 1.1,
    roundStep: 5000,
  };

  function applyLivePricing(pricing) {
    if (!pricing || typeof pricing !== 'object') return;
    if (pricing.kitchen) {
      const k = pricing.kitchen;
      if (k.ratePerFt != null) C.kitchen.ratePerFt = Number(k.ratePerFt);
      if (k.minFt > 0) C.kitchen.minFt = Number(k.minFt);
      if (k.maxFt >= C.kitchen.minFt) C.kitchen.maxFt = Number(k.maxFt);
      if (k.packageFactors) {
        D.packages.forEach((pkg) => {
          if (k.packageFactors[pkg.id] != null) pkg.kitchenFactor = Number(k.packageFactors[pkg.id]);
        });
      }
      if (k.layoutSides) {
        C.kitchen.layouts.forEach((layout) => {
          const nextSides = k.layoutSides[layout.id];
          if (Array.isArray(nextSides) && nextSides.length === layout.sides.length) {
            layout.sides = nextSides.map((v) => Number(v));
          }
        });
      }
      if (k.hardwarePrices) PRICING_RULES.kitchenHardware = { ...k.hardwarePrices };
    }
    if (pricing.wardrobe) {
      const w = pricing.wardrobe;
      if (w.finishRates) C.finishes.forEach((f) => { if (w.finishRates[f.id] != null) f.ratePerSqft = Number(w.finishRates[f.id]); });
      if (w.doorMultipliers) C.wardrobeTypes.forEach((t) => { if (w.doorMultipliers[t.id] != null) t.multiplier = Number(w.doorMultipliers[t.id]); });
      if (w.boardMultipliers) C.coreMaterials.forEach((b) => { if (w.boardMultipliers[b.id] != null) b.multiplier = Number(w.boardMultipliers[b.id]); });
      if (w.heightSqft) C.wardrobeHeights.forEach((h) => { if (w.heightSqft[h.id] != null) h.widthSqft = Number(w.heightSqft[h.id]); });
      if (w.widthFt) C.wardrobeWidths.forEach((wd) => {
        if (w.widthFt[wd.id] == null) return;
        wd.ft = Number(w.widthFt[wd.id]);
        wd.label = wd.ft + ' ft';
      });
      if (w.hardwarePrices) PRICING_RULES.wardrobeHardware = { ...w.hardwarePrices };
    }
    if (pricing.ceiling) {
      const c = pricing.ceiling;
      if (c.minFt > 0) C.ceiling.minFt = Number(c.minFt);
      if (c.maxFt >= C.ceiling.minFt) C.ceiling.maxFt = Number(c.maxFt);
      if (c.designRates) C.ceilingDesigns.forEach((d) => { if (c.designRates[d.id] != null) d.ratePerSqft = Number(c.designRates[d.id]); });
      if (c.materialMultipliers) C.ceilingMaterials.forEach((m) => { if (c.materialMultipliers[m.id] != null) m.multiplier = Number(c.materialMultipliers[m.id]); });
      if (c.hardwarePrices) PRICING_RULES.ceilingHardware = { ...c.hardwarePrices };
    }
    if (pricing.totals) {
      const t = pricing.totals;
      if (t.cityMultipliers) Object.assign(C.cityMultiplier, t.cityMultipliers);
      if (t.discountPct != null) PRICING_RULES.discountPct = Number(t.discountPct);
      if (t.handlingFeePct != null) PRICING_RULES.handlingFeePct = Number(t.handlingFeePct);
      if (t.gstPct != null) PRICING_RULES.gstPct = Number(t.gstPct);
      if (t.rangeLowFactor != null) PRICING_RULES.rangeLowFactor = Number(t.rangeLowFactor);
      if (t.rangeHighFactor != null) PRICING_RULES.rangeHighFactor = Number(t.rangeHighFactor);
      if (t.roundStep > 0) PRICING_RULES.roundStep = Number(t.roundStep);
    }
    PRICING_RULES.extras = pricing.extras && typeof pricing.extras === 'object'
      ? JSON.parse(JSON.stringify(pricing.extras))
      : {};
  }

  async function loadLivePricing() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch('/api/pricing', { cache: 'no-store', signal: controller.signal });
      if (!res.ok) return false;
      const { pricing, plan } = await res.json();
      if (!pricing?.totals || !pricing.kitchen || !pricing.wardrobe || !pricing.ceiling) return false;
      PLAN.apply(plan); // the names and choices first, then their prices
      applyLivePricing(pricing);
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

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
    bedroomTypes: ['Master bedroom', "Children's bedroom"],
    packageId: D.packages.some((p) => p.id === presetPkg) ? presetPkg : 'aarav',
    name: '',
    email: '',
    phone: '',
    whatsappOptIn: true,
    city: 'Hyderabad',

    /* Choices in the built-in and dynamic flows. They count only once the flow is finished (see "quotes"). */
    kitchen: { layoutId: 'l', sides: [...C.kitchen.layouts[0].sides], finishId: '', look: '', boardId: '', hardware: {} },
    wardrobe: { count: 2, widthId: '6ft', heightId: '7ft', typeId: 'sliding', finishId: '', look: '', boardId: '', hardware: {} },
    ceiling: { selectedRooms: [], dims: {}, designId: '', materialId: '', hardware: {} },
    extras: {}, // { [catId]: { a, b, len, qty, count, picks: {}, looks: {}, multi: {} } }
    stoneFilters: {}, // { [`${catId}:${stepId}`]: 'All' | familyName }

    quotes: {}, // finished flows: { kitchen: { cost, rows, text, ... }, [catId]: { ... } }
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
  /* A name inside a sentence: "Standard laminate" -> "standard laminate", but "PU paint" stays */
  const inSentence = (label) => (/^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);

  const quoteMath = window.AAYREK_QUOTE;
  const formatINR = quoteMath.money;
  const roomSummary = (rooms) => `${rooms.bedroom} bed · ${rooms.bathroom} bath · ${rooms.kitchen} kitchen`;
  const bedroomDefault = (i) => (i === 0 ? 'Master bedroom' : i <= 2 ? "Children's bedroom" : i === 3 ? 'Guest bedroom' : i === 4 ? "Parents' bedroom" : 'Guest bedroom');
  function syncBedroomTypes() {
    const count = state.rooms.bedroom || 0;
    const next = state.bedroomTypes.slice(0, count);
    while (next.length < count) next.push(bedroomDefault(next.length));
    state.bedroomTypes = next;
  }
  const bedroomSummary = () => {
    if (!state.bedroomTypes.length) return '';
    const counts = {};
    state.bedroomTypes.forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
    return Object.entries(counts)
      .map(([type, n]) => (n > 1 ? `${n} × ${type}` : type))
      .join(', ');
  };
  const roomsText = (rooms, bTypes = []) =>
    C.roomDefs
      .filter((r) => rooms[r.id] > 0)
      .map((r) => (r.id === 'bedroom' && bTypes.length ? `${r.label} ${rooms[r.id]} (${bTypes.join(', ')})` : `${r.label} ${rooms[r.id]}`))
      .join(', ');
  const hardwareEntries = (part) =>
    offered(part, 'hardware')
      .map((opt) => ({ opt, qty: Math.max(0, Math.round(Number(state[part].hardware[opt.id] || 0))) }))
      .filter((entry) => entry.qty > 0);
  const hardwareText = (part) => hardwareEntries(part).map(({ opt, qty }) => `${opt.label} × ${qty}`).join(', ');
  const hardwareCost = (part) => sum(hardwareEntries(part).map(({ opt, qty }) => Number(PRICING_RULES[`${part}Hardware`][opt.id] || 0) * qty));
  const whatsAppLink = (text) => `https://wa.me/${D.brand.phoneRaw}?text=${encodeURIComponent(text)}`;

  /* ---- Home ---- */

  /* Wardrobes are part of the quote for larger homes (3 BHK and above) when enabled in the package */
  const wardrobesRequired = () => {
    const wardrobeSetup = PLAN.current.packages[state.packageId] && PLAN.current.packages[state.packageId].wardrobe;
    return Boolean(wardrobeSetup && wardrobeSetup.on) && C.wardrobesRequiredFrom > 0 && getBhk().rooms.bedroom >= C.wardrobesRequiredFrom;
  };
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
  const setupOf = (part) => PLAN.current.packages[state.packageId][part];
  const offered = (part, kind) => PLAN.offered(PLAN.current, state.packageId, part, kind);
  const getFinishes = (part) => offered(part, 'finishes');
  const getFinish = (part) => byId(getFinishes(part), state[part].finishId);
  const getBoards = (part) => PLAN.boardsFor(PLAN.current, state.packageId, part, getFinish(part));
  const getBoard = (part) => getBoards(part).find((b) => b.id === state[part].boardId) || byId(getBoards(part), setupOf(part).boards.start);
  const getDesigns = () => offered('ceiling', 'designs');
  const getDesign = () => byId(getDesigns(), state.ceiling.designId);
  const getMaterial = () => byId(offered('ceiling', 'materials'), state.ceiling.materialId); // undefined when the package offers none
  /* Is this question part of the flow? When it is not, the package's starting choice is used. */
  const asks = (part, step) => PLAN.asks(PLAN.current, state.packageId, part, step, setupOf(part).finishes && getFinish(part));

  /* Individual rooms eligible for a false ceiling, using the chosen bedroom names */
  function getCeilingRoomList() {
    syncBedroomTypes();
    const list = [];
    const nameCounts = {};
    C.ceilingRooms.forEach((roomId) => {
      const count = state.rooms[roomId] || 0;
      const def = byId(C.roomDefs, roomId);
      if (roomId === 'bedroom') {
        const totals = {};
        state.bedroomTypes.forEach((t) => { totals[t] = (totals[t] || 0) + 1; });
        for (let i = 0; i < count; i += 1) {
          const base = state.bedroomTypes[i] || bedroomDefault(i);
          nameCounts[base] = (nameCounts[base] || 0) + 1;
          const label = totals[base] > 1 ? `${base} ${nameCounts[base]}` : base;
          list.push({ key: `bedroom-${i}`, type: 'bedroom', label });
        }
      } else {
        for (let i = 0; i < count; i += 1) {
          const label = count > 1 ? `${def.label} ${i + 1}` : def.label;
          list.push({ key: count > 1 ? `${roomId}-${i}` : roomId, type: roomId, label });
        }
      }
    });
    return list;
  }
  const getCeilingRooms = () => C.ceilingRooms.map((id) => byId(C.roomDefs, id)).filter((r) => state.rooms[r.id] > 0);
  const clampDim = (val) => Math.min(C.ceiling.maxFt, Math.max(C.ceiling.minFt, Math.round(val)));
  function defaultRoomDims(roomType) {
    const area = Math.max(C.ceiling.minFt * C.ceiling.minFt, getRoomArea(roomType));
    const ratio = roomType === 'living' ? 1.2 : roomType === 'kitchen' ? 1.25 : 1.1;
    const a = clampDim(Math.sqrt(area * ratio));
    const b = clampDim(area / a);
    return { a, b };
  }
  function getRoomDims(room) {
    if (!state.ceiling.dims[room.key]) state.ceiling.dims[room.key] = defaultRoomDims(room.type);
    return state.ceiling.dims[room.key];
  }
  const getSelectedCeilingRooms = () => {
    const all = getCeilingRoomList();
    return all.filter((r) => state.ceiling.selectedRooms.includes(r.key));
  };
  const getCeilingArea = () =>
    sum(
      getSelectedCeilingRooms().map((r) => {
        const { a, b } = getRoomDims(r);
        return a * b;
      })
    );

  /* ---- Dynamic extra categories helpers ---- */
  const extraCategories = () => (PLAN.current && Array.isArray(PLAN.current.extraCategories) ? PLAN.current.extraCategories : []);
  const extraOf = (id) => PLAN.extraOf(PLAN.current, id);
  const isExtra = (id) => Boolean(extraOf(id));
  const extraSetupOf = (catId) =>
    (PLAN.current.packages[state.packageId] &&
      PLAN.current.packages[state.packageId].extras &&
      PLAN.current.packages[state.packageId].extras[catId]) ||
    null;
  const extraPricingOf = (catId) => (PRICING_RULES.extras && PRICING_RULES.extras[catId]) || {};
  const extraPkgFactor = (catId) => {
    const ps = extraPricingOf(catId);
    const cat = extraOf(catId);
    const dp = (cat && cat.defaultPricing) || {};
    const raw = ps.packageFactors && ps.packageFactors[state.packageId] != null
      ? ps.packageFactors[state.packageId]
      : dp.packageFactors && dp.packageFactors[state.packageId] != null
        ? dp.packageFactors[state.packageId]
        : 1;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 1;
  };
  const noPriceStr = (str) => String(str || '').replace(/₹\s?\d[\d,.]*/g, '').replace(/\s{2,}/g, ' ').trim();
  const prettyTag = (tag) => {
    const clean = String(tag || '').replace(/[-_]+/g, ' ').trim();
    if (!clean) return '';
    return clean.replace(/\b(tv|wfh|led|cnc|pvc|wpc|hpl|mdf|pu)\b/gi, (m) => m.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
  };
  const unitWord = (unit, qty) => {
    const u = String(unit || 'unit').trim();
    if (!u || qty === 1 || /\b(sq\s?ft|rft|ft|m|cm|mm)\b/i.test(u) || /s$/i.test(u)) return u;
    return u.endsWith('y') && !/[aeiou]y$/i.test(u) ? `${u.slice(0, -1)}ies` : `${u}s`;
  };
  function extraMeasureBounds(cat) {
    const m = (cat && cat.measure) || {};
    const ps = extraPricingOf(cat.id);
    const minVal = clamp(Math.round(Number(ps.minVal ?? m.min ?? 1) || 1), 1, 10000);
    const maxVal = Math.max(minVal, clamp(Math.round(Number(ps.maxVal ?? m.max ?? 100) || minVal), minVal, 50000));
    const countMin = clamp(Math.round(Number(m.countMin ?? 1) || 1), 1, 50);
    const countMax = Math.max(countMin, clamp(Math.round(Number(m.countMax ?? 10) || countMin), countMin, 100));
    return { minVal, maxVal, countMin, countMax };
  }
  function seedExtra(cat) {
    const m = (cat && cat.measure) || {};
    const setup = extraSetupOf(cat.id);
    const { minVal, maxVal, countMin, countMax } = extraMeasureBounds(cat);
    const defA = Math.max(1, Math.round(Number(m.defaultA) || 8));
    const defB = Math.max(1, Math.round(Number(m.defaultB) || 6));
    const rawLen = Number(m.defaultA) > 1 ? Number(m.defaultA) : (Number(m.defaultQty) || minVal);
    const len = clamp(Math.round(rawLen), minVal, maxVal);
    const qty = clamp(Math.round(Number(m.defaultQty) || minVal), minVal, maxVal);
    const count = clamp(Math.round(Number(m.defaultCount) || countMin), countMin, countMax);
    const picks = {};
    const looks = {};
    const multi = {};
    if (setup && setup.choices) {
      (cat.steps || []).forEach((step) => {
        if (!step || step.type === 'size') return;
        const ch = setup.choices[step.id];
        if (!ch) return;
        if (step.type === 'multi') {
          const maxQ = Math.max(1, Math.round(Number(step.maxQty) || 20));
          multi[step.id] = Object.fromEntries(
            Object.entries(ch.qty || {})
              .map(([k, v]) => [k, clamp(Math.round(Number(v) || 0), 0, maxQ)])
              .filter(([, v]) => v > 0)
          );
        } else if (ch.start) {
          picks[step.id] = ch.start;
        }
      });
    }
    return { a: defA, b: defB, len, qty, count, picks, looks, multi };
  }
  function ensureExtraAnswer(cat) {
    if (!state.extras[cat.id]) state.extras[cat.id] = seedExtra(cat);
    return state.extras[cat.id];
  }
  function dynStepPick(cat, step, offeredItems) {
    const ans = ensureExtraAnswer(cat);
    const setup = extraSetupOf(cat.id);
    const startId = setup && setup.choices && setup.choices[step.id] ? setup.choices[step.id].start : '';
    const currentId = ans.picks[step.id];
    const match =
      offeredItems.find((i) => i.id === currentId) ||
      offeredItems.find((i) => i.id === startId) ||
      offeredItems[0] ||
      null;
    if (match && ans.picks[step.id] !== match.id) ans.picks[step.id] = match.id;
    return match;
  }

  /* Start each flow from sensible choices whenever the home or package changes */
  function resetChoices() {
    syncBedroomTypes();
    const start = (part, kind) => setupOf(part)[kind].start;
    const included = (part) =>
      Object.fromEntries(Object.entries(setupOf(part).hardware.qty).map(([id, qty]) => [id, Math.min(qty, PLAN.HARDWARE_MAX[part])]));
    const finishAndBoard = (part) => ({ finishId: start(part, 'finishes'), look: '', boardId: start(part, 'boards'), hardware: included(part) });
    const layoutId = start('kitchen', 'layouts');
    state.kitchen = { layoutId, sides: [...byId(C.kitchen.layouts, layoutId).sides], ...finishAndBoard('kitchen') };
    state.wardrobe = {
      count: state.rooms.bedroom,
      widthId: start('wardrobe', 'widths'),
      heightId: start('wardrobe', 'heights'),
      typeId: start('wardrobe', 'doors'),
      ...finishAndBoard('wardrobe'),
    };
    const list = getCeilingRoomList();
    const usual = list.filter((r) => r.type !== 'kitchen');
    const dims = Object.fromEntries(list.map((r) => [r.key, defaultRoomDims(r.type)]));
    state.ceiling = {
      designId: start('ceiling', 'designs'),
      materialId: start('ceiling', 'materials'),
      hardware: included('ceiling'),
      selectedRooms: (usual.length ? usual : list).map((r) => r.key),
      dims,
    };
    state.extras = {};
    state.stoneFilters = {};
    extraCategories().forEach((cat) => {
      state.extras[cat.id] = seedExtra(cat);
    });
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
        const hw = hardwareText('kitchen');
        const size = sides.length > 1 ? `${sides.map((ft, i) => `${SIDE_NAMES[i]} ${ft} ft`).join(', ')} (${feet} ft in total)` : `${feet} ft`;
        return {
          cost: quoteMath.kitchen(count, feet, C.kitchen.ratePerFt, getPkg().kitchenFactor, hardwareCost('kitchen')),
          rows: [
            ['Layout', layout.label],
            ['Measurements', size],
            ['Finish', finish.label],
            [finish.looksTitle, look],
            ['Board', board.label],
            ['Hardware', hw || (asks('kitchen', 'hardware') ? 'To decide later' : '')],
            ['Kitchens', count > 1 ? `${count} of this size` : ''],
          ].filter(([, value]) => value),
          text: `${count > 1 ? `${count} kitchens, each ` : ''}${layout.label}, ${size}. ${finish.label}${look ? ` (${look})` : ''} on ${board.label}.${hw ? ` Hardware: ${hw}.` : ''}`,
        };
      },
    },
    wardrobe: {
      applies: () => state.rooms.bedroom > 0,
      quote() {
        const { count, look } = state.wardrobe;
        const width = byId(C.wardrobeWidths, state.wardrobe.widthId);
        const height = byId(C.wardrobeHeights, state.wardrobe.heightId);
        const type = byId(C.wardrobeTypes, state.wardrobe.typeId);
        const finish = getFinish('wardrobe');
        const board = getBoard('wardrobe');
        const hw = hardwareText('wardrobe');
        const hwRow = ['Hardware', hw ? `${hw}${count > 1 ? ' in each' : ''}` : asks('wardrobe', 'hardware') ? 'To decide later' : ''];
        return {
          cost: quoteMath.wardrobe(count, height.widthSqft, width.ft, finish.ratePerSqft, type.multiplier, board.multiplier, hardwareCost('wardrobe')),
          rows: [
            ['Wardrobes', `${count}, each ${width.label} wide × ${height.label} tall`],
            ['Doors', type.label],
            ['Finish', finish.label],
            [finish.looksTitle, look],
            ['Board', board.label],
            hwRow,
          ].filter(([, value]) => value),
          text: `${plural(count, 'wardrobe')}, ${width.label} wide × ${height.label} tall, ${inSentence(type.label)} doors. ${finish.label}${look ? ` (${look})` : ''} on ${board.label}.${hw ? ` Hardware: ${hwRow[1]}.` : ''}`,
          /* The other wardrobe choices have their own fields on the lead */
          specs: [
            ['Width', width.label],
            ...(look ? [[finish.looksTitle, look]] : []),
            ...(hwRow[1] ? [hwRow] : []),
          ],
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
        const material = getMaterial();
        const hw = hardwareText('ceiling');
        const selected = getSelectedCeilingRooms();
        const area = Math.round(getCeilingArea());
        const roomNames = selected.map((r) => r.label).join(', ');
        const sizeSummary = selected
          .map((r) => {
            const { a, b } = getRoomDims(r);
            return `${r.label}: ${a} × ${b} ft (${a * b} sq ft)`;
          })
          .join('; ');
        return {
          cost: quoteMath.ceiling(area, design.ratePerSqft, material ? material.multiplier : 1, hardwareCost('ceiling')),
          rows: [
            ['Rooms', roomNames],
            ['Room sizes', sizeSummary],
            ['Design', design.label],
            ['Material', material ? material.label : ''],
            ['Fittings', hw || (asks('ceiling', 'hardware') ? 'To decide later' : '')],
            ['Ceiling area', `${area.toLocaleString('en-IN')} sq ft`],
          ].filter(([, value]) => value),
          text: `${design.label}${material ? ` (${material.label})` : ''} in ${sizeSummary}. Total: ${area.toLocaleString('en-IN')} sq ft.${hw ? ` Fittings: ${hw}.` : ''}`,
        };
      },
    },
  };
  const SIDE_NAMES = ['A', 'B', 'C'];
  const getPart = (id) => C.parts.find((p) => p.id === id) || extraOf(id) || C.parts[0];
  const visibleParts = () => {
    const builtIns = C.parts.filter((p) => setupOf(p.id).on && PARTS[p.id].applies());
    const extras = extraCategories().filter((cat) => {
      const setup = extraSetupOf(cat.id);
      return Boolean(setup && setup.on);
    });
    return [...builtIns, ...extras];
  };
  function quotePart(partId) {
    if (PARTS[partId]) return PARTS[partId].quote();
    const cat = extraOf(partId);
    if (!cat) return { cost: 0, rows: [], text: '' };
    return quoteMath.computeExtraPart(cat, extraSetupOf(partId), extraPricingOf(partId), ensureExtraAnswer(cat), extraPkgFactor(partId));
  }

  /* ---- The lead: every answer the customer gave ---- */
  const answersKey = () => JSON.stringify([state.bhkId, state.sizeId, getSizeSqft(), state.rooms, state.bedroomTypes, state.packageId]);

  function buildRecord(quotes) {
    const cityMul = Number(C.cityMultiplier[state.city] || 1);
    const allKnown = [...C.parts, ...extraCategories()];
    const items = allKnown.filter((p) => quotes[p.id]).map((p) => ({ ...quotes[p.id], id: p.id, title: p.title }));
    const result = quoteMath.calculate(items, PRICING_RULES, cityMul);
    const estimate = quoteMath.estimate(result, PRICING_RULES, cityMul);
    const { parts, handlingFee: fee, handlingFeeLow: feeLow, handlingFeeHigh: feeHigh, handlingFeePct, discountPct, gstPct } = estimate;
    const feeRange = feeLow === feeHigh ? formatINR(feeLow) : `${formatINR(feeLow)} – ${formatINR(feeHigh)}`;
    const cost = (id) => (parts.find((p) => p.id === id) || { cost: 0 }).cost;
    const categoryCosts = Object.fromEntries(parts.map((p) => [p.id, p.cost]));
    const pkg = getPkg();
    const bedSpec = state.rooms.bedroom > 0 ? [['Home: Bedrooms', bedroomSummary()]] : [];
    return {
      quoteId: state.quoteId || '',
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
      bedroomTypes: [...state.bedroomTypes],
      packageName: pkg.name,
      packagePriceMark: pkg.priceMark,
      kitchenCost: cost('kitchen'),
      wardrobeCost: cost('wardrobe'),
      ceilingCost: cost('ceiling'),
      categoryCosts,
      ...estimate,
      /* Shown in the admin panel under the heading before the colon */
      specs: [
        ...bedSpec,
        ...parts.map((p) => [`Quote: ${p.title}`, p.range]),
        ...(fee > 0 ? [[`Quote: Handling fee (${handlingFeePct}%)`, feeRange]] : []),
        ...parts.flatMap((p) =>
          [...(p.specs || p.rows), ...(p.id === 'ceiling' ? [['Adjusted cost', formatINR(p.cost)]] : [])].map(([label, value]) => [`${p.title}: ${label}`, value])
        ),
        ...(discountPct > 0 ? [['Home: Discount applied', `${discountPct}%`]] : []),
        ...(gstPct > 0 ? [['Home: GST included', `${gstPct}%`]] : []),
        ...(fee > 0 ? [[`Home: Handling fee (${handlingFeePct}%)`, formatINR(fee)]] : []),
      ],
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
      `Rooms: ${roomsText(rec.rooms, rec.bedroomTypes)}`,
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
      ...(rec.discountPct > 0 ? [`Includes ${rec.discountPct}% discount`] : []),
      ...(rec.gstPct > 0 ? [`Includes ${rec.gstPct}% GST`] : []),
      ...(rec.handlingFee > 0 ? [`Handling fee (${rec.handlingFeePct}% of total incl. GST): ${rec.handlingFeeLow === rec.handlingFeeHigh ? formatINR(rec.handlingFeeLow) : `${formatINR(rec.handlingFeeLow)} – ${formatINR(rec.handlingFeeHigh)}`}`] : []),
      `Estimated total: ${rec.estimateRange}`,
    ].join('\n');

  /* ---- The steps in order ----
     "flow" is empty for the main steps, or the id of one of the three quotes.
     "label" is shown in the progress bar. The part of the id after the dash is the question in the
     quotation plan: a question the admin turned off, or with only one answer, is left out. */
  const STEPS = [
    { id: 'home', label: 'Home', view: homeView },
    { id: 'rooms', label: 'Rooms', view: roomsView },
    { id: 'package', label: 'Package', view: packageView, wide: true },
    { id: 'details', label: 'Your details', view: detailsView },
    { id: 'quotes', label: 'Know your quote', view: quotesView, wide: true },

    { id: 'kitchen-layout', flow: 'kitchen', label: 'Layout', view: layoutView, wide: true },
    { id: 'kitchen-size', flow: 'kitchen', label: 'Measurements', view: measureView },
    { id: 'kitchen-finish', flow: 'kitchen', label: 'Finish', view: () => finishView('kitchen'), wide: true },
    { id: 'kitchen-board', flow: 'kitchen', label: 'Board', view: () => boardView('kitchen'), wide: true },
    { id: 'kitchen-hardware', flow: 'kitchen', label: 'Hardware', view: () => hardwareView('kitchen'), wide: true },

    { id: 'wardrobe-size', flow: 'wardrobe', label: 'Size', view: wardrobeSizeView },
    { id: 'wardrobe-doors', flow: 'wardrobe', label: 'Doors', view: doorsView, wide: true },
    { id: 'wardrobe-finish', flow: 'wardrobe', label: 'Finish', view: () => finishView('wardrobe'), wide: true },
    { id: 'wardrobe-board', flow: 'wardrobe', label: 'Board', view: () => boardView('wardrobe'), wide: true },
    { id: 'wardrobe-hardware', flow: 'wardrobe', label: 'Hardware', view: () => hardwareView('wardrobe'), wide: true },

    { id: 'ceiling-rooms', flow: 'ceiling', label: 'Rooms', view: ceilingRoomsView },
    { id: 'ceiling-size', flow: 'ceiling', label: 'Measurements', view: ceilingSizeView, wide: true },
    { id: 'ceiling-design', flow: 'ceiling', label: 'Design', view: ceilingDesignView, wide: true },
    { id: 'ceiling-material', flow: 'ceiling', label: 'Material', view: ceilingMaterialView, wide: true },
    { id: 'ceiling-hardware', flow: 'ceiling', label: 'Fittings', view: () => hardwareView('ceiling'), wide: true },
  ];
  function extraStepsFor(cat) {
    const setup = extraSetupOf(cat.id);
    if (!setup || !setup.on) return [];
    return (cat.steps || [])
      .filter((step) => step && step.id && PLAN.asksExtra(PLAN.current, state.packageId, cat.id, step.id))
      .map((step) => ({
        id: `extra--${cat.id}--${step.id}`,
        flow: cat.id,
        extraStep: step,
        label: step.label || step.id,
        wide: step.type !== 'size' || (cat.measure && cat.measure.model === 'area_sqft'),
        view: () =>
          step.type === 'size'
            ? dynSizeView(cat, step)
            : step.type === 'multi'
              ? dynMultiView(cat, step)
              : dynPickView(cat, step),
      }));
  }
  const getAllSteps = () => [...STEPS, ...extraCategories().flatMap(extraStepsFor)];
  const getStep = () => getAllSteps().find((s) => s.id === state.step) || STEPS[0];
  const stepsIn = (flow) => {
    if (!flow) return STEPS.filter((s) => !s.flow);
    if (PARTS[flow]) return STEPS.filter((s) => s.flow === flow && asks(flow, s.id.slice(flow.length + 1)));
    const cat = extraOf(flow);
    return cat ? extraStepsFor(cat) : [];
  };

  /* Where we are: the steps of this flow, and our place in them */
  function getPlace() {
    const step = getStep();
    const steps = stepsIn(step.flow);
    return { flow: step.flow, steps, index: steps.findIndex((s) => s.id === step.id) };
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
        <span class="cp-pick-title">${escapeAttr(title)}</span>
        ${tier ? `<span class="cp-pick-tier">${escapeAttr(tier)}</span>` : ''}
      </div>
      <div class="cp-pick-img">${picture}</div>
      <div class="cp-pick-body">
        ${body}
        ${meta ? `<p class="cp-pick-meta">${escapeAttr(meta)}</p>` : ''}
      </div>
    </button>`;
  /* An item the admin added without a photo shows its first letter */
  const photo = (item) =>
    item.image
      ? `<img src="${escapeAttr(item.image)}" alt="${escapeAttr(item.alt || item.label)}" />`
      : `<span class="cp-pick-blank" aria-hidden="true">${escapeAttr(item.label.slice(0, 1))}</span>`;
  const line = (text) => (text ? `<p>${escapeAttr(text)}</p>` : '');
  const pickGrid = (cards) => {
    const columns = cards.length === 1 ? 1 : cards.length === 2 || cards.length === 4 ? 2 : 3;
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
    syncBedroomTypes();
    const bedroomPicker = state.rooms.bedroom > 0
      ? `
        <div class="cp-bed-types">
          <p class="cp-bed-types__title">Specify your bedroom types</p>
          <p class="cp-bed-types__sub">Tell us which rooms are master, children's, guest or parents' bedrooms.</p>
          <div class="cp-bed-types__list">
            ${state.bedroomTypes
              .map(
                (chosen, i) => `
                <div class="cp-bed-row">
                  <span class="cp-bed-row__label">Bedroom ${i + 1}</span>
                  <div class="cp-bed-chips" role="group" aria-label="Bedroom ${i + 1} type">
                    ${C.bedroomTypes
                      .map(
                        (type) => `
                        <button type="button" class="cp-chip cp-chip--sm ${chosen === type ? 'is-selected' : ''}" data-bed-type="${i}:${escapeAttr(type)}" aria-pressed="${chosen === type}">${type}</button>`
                      )
                      .join('')}
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </div>`
      : '';
    return `
      ${kicker()}
      <h1 class="cp-title">Which rooms should we design?</h1>
      <p class="cp-sub">We have filled in the usual rooms for a <strong>${getBhkLabel()}</strong>. Use − and + to change them.</p>
      <div class="cp-stack">
        ${C.roomDefs
          .map(
            (r) =>
              counterRow({ key: 'room', value: r.id, label: r.label, note: r.note, count: state.rooms[r.id] || 0, min: getRoomMin(r.id), max: getRoomMax(r.id) }) +
              (r.id === 'bedroom' ? bedroomPicker : '')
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
            body: `<p>${pkg.subtitle}</p><ul class="cp-check-list">${pkg.highlights.slice(0, 3).map((h) => `<li>${escapeAttr(h)}</li>`).join('')}</ul>`,
            meta: pkg.warranty,
            selected: pkg.id === state.packageId,
          })
        )
      )}`;
  }

  function detailsView() {
    const names = visibleParts().map((p) => (p.id === 'wardrobe' ? 'wardrobes' : p.title.toLowerCase()));
    const scopeText =
      names.length > 3
        ? `${names.slice(0, 2).join(', ')} and more`
        : names.length > 1
          ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
          : names[0] || 'home interiors';
    return `
      ${kicker()}
      <h1 class="cp-title">Where can we reach you?</h1>
      <p class="cp-sub">Send your details to our team, then see the price of your ${escapeAttr(scopeText)}.</p>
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
    const partsVisible = visibleParts();
    const quotedCount = partsVisible.filter((p) => rec.parts.some((q) => q.id === p.id)).length;
    const wardrobesMissing = wardrobesRequired() && partsVisible.some((p) => p.id === 'wardrobe') && !state.quotes.wardrobe;
    const card = (p) => {
      const quote = rec.parts.find((q) => q.id === p.id);
      const safeTitle = escapeAttr(p.title);
      return `
        <article class="cp-quote-card ${quote ? 'is-done' : ''}" id="cpPart-${escapeAttr(p.id)}" tabindex="-1">
          <div class="cp-pick-img">${photo(p)}</div>
          <div class="cp-quote-card__body">
            <h2 class="cp-pick-title">${safeTitle}</h2>
            ${
              quote
                ? `
                  <p class="cp-quote-card__price">${quote.range}</p>
                  <dl class="cp-quote-card__rows">
                    ${quote.rows.map(([label, value]) => `<div><dt>${escapeAttr(label)}</dt><dd>${escapeAttr(value)}</dd></div>`).join('')}
                  </dl>
                  ${stepsIn(p.id).length ? `<button type="button" class="cp-btn-outline" data-open="${escapeAttr(p.id)}">Change<span class="cp-sr"> the ${escapeAttr(p.title.toLowerCase())} quote</span></button>` : ''}`
                : `
                  <p>${escapeAttr(p.text)}</p>
                  ${p.id === 'wardrobe' && wardrobesMissing ? `<p class="cp-quote-card__need">Needed for a ${getBhk().label}</p>` : ''}
                  <button type="button" class="cp-btn-primary" data-open="${escapeAttr(p.id)}">Get ${escapeAttr(p.title.toLowerCase())} quote</button>`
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
              ${rec.parts.map((p) => escapeAttr(p.title)).join(' + ')}${rec.handlingFee > 0 ? ` + Handling fee ${rec.handlingFeePct}% (${rec.handlingFeeLow === rec.handlingFeeHigh ? formatINR(rec.handlingFeeLow) : `${formatINR(rec.handlingFeeLow)} – ${formatINR(rec.handlingFeeHigh)}`})` : ''} for your <strong>${rec.bhkLabel}</strong> in <strong>${rec.city}</strong>,
              <strong>${rec.packageName}</strong> package.
              ${rec.discountPct > 0 ? `Includes <strong>${rec.discountPct}% discount</strong>. ` : ''}
              ${rec.gstPct > 0 ? `Includes <strong>${rec.gstPct}% GST</strong>. ` : ''}
              We confirm the final price after a site visit.
            </p>
            <div class="cp-btn-row">
              <button type="button" class="cp-btn-primary cp-btn-gold" data-do="pdf">Download as PDF</button>
              <a href="${whatsAppLink(buildQuoteText(rec))}" target="_blank" rel="noopener noreferrer" class="cp-btn-outline">Share on WhatsApp</a>
            </div>
          </div>`;

    const progressBadge = partsVisible.length
      ? `<p class="cp-quote-progress-wrap"><span class="cp-quote-progress ${quotedCount === partsVisible.length ? 'is-complete' : ''}">${quotedCount} of ${partsVisible.length} quoted</span></p>`
      : '';

    return `
      <p class="cp-kicker"><span class="cp-send__tick" aria-hidden="true">✓</span> Thank you, ${escapeAttr(rec.name)}. Your details are with our team.</p>
      <h1 class="cp-title" id="cpQuotesTitle" tabindex="-1">Know your quote</h1>
      <p class="cp-sub">
        ${
          !partsVisible.length
            ? `We do not have an online price for these rooms in the ${getPkg().name} package. Our team will call you with one, or you can choose another package below.`
            : state.startedOver
            ? 'You changed your home or package, so please get these quotes again.'
            : quotedCount === partsVisible.length
              ? 'Here are your prices. You can still change any of them.'
              : 'Choose a part of your home to see its price. You can do one, several, or all of them.'
        }
      </p>
      ${progressBadge}
      <div class="cp-quote-grid ${partsVisible.length >= 4 ? 'cp-quote-grid--many' : ''}">${partsVisible.map(card).join('')}</div>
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
    const cards = offered('kitchen', 'layouts').map((l) =>
      pickCard({ attr: `data-layout="${l.id}"`, title: l.label, picture: planDrawing(l), body: line(l.note), selected: l.id === state.kitchen.layoutId })
    );
    return `
      ${kicker()}
      <h1 class="cp-title">Select the layout of your kitchen</h1>
      <p class="cp-sub">The gold square is the fridge. We plan the exact places with you later.</p>
      ${cards.length === 4 ? `<div class="cp-grid-4">${cards.join('')}</div>` : pickGrid(cards)}`;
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
    const finishes = getFinishes(part);
    const finish = getFinish(part);
    const board = getBoard(part);
    const isKitchen = part === 'kitchen';
    const place = isKitchen ? 'kitchen cabinets' : 'wardrobe doors';
    return `
      ${kicker()}
      <h1 class="cp-title">Choose the outside finish</h1>
      <p class="cp-sub">
        This is the surface you see on the ${place}. ${finishes.length > 1 ? `These finishes come with your ${getPkg().name} package.` : `Your ${getPkg().name} package comes with ${escapeAttr(inSentence(finish.label))}.`}
        ${isKitchen && finishes.length > 1 ? 'The estimate is the same for each of them.' : ''}
      </p>
      ${pickGrid(
        finishes.map((f) =>
          pickCard({ attr: `data-finish="${f.id}"`, title: f.label, tier: isKitchen ? '' : f.tier, picture: photo(f), body: line(f.proTip), selected: f.id === finish.id })
        )
      )}
      ${
        finish.looks.length
          ? `
      <fieldset class="cp-chips">
        <legend>${escapeAttr(finish.looksTitle)} <span>(optional)</span></legend>
        ${['', ...finish.looks]
          .map(
            (look) => `
            <button type="button" class="cp-chip ${look === state[part].look ? 'is-selected' : ''}" data-look="${escapeAttr(look)}" aria-pressed="${look === state[part].look}">${escapeAttr(look) || 'Help me decide'}</button>`
          )
          .join('')}
      </fieldset>`
          : ''
      }
      ${asks(part, 'board') ? '' : `<p class="cp-note">Board inside: <strong>${escapeAttr(board.label)}</strong>. ${escapeAttr(board.desc)}</p>`}`;
  }

  function boardView(part) {
    const boards = getBoards(part);
    const isKitchen = part === 'kitchen';
    const credits = C.corePhotoCredits.filter(([id]) => boards.some((b) => b.id === id && b.image.startsWith('assets/')));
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
            body: line(b.desc),
            meta: (isKitchen && b.kitchenTip) || b.proTip,
            selected: b.id === getBoard(part).id,
          })
        )
      )}
      <p class="cp-credit">
        Photos show the type of board. The exact sheet depends on the brand.
        ${
          credits.length
            ? `Credits: ${credits.map(([, label, by, url]) => `${label} by <a href="${url}" target="_blank" rel="noopener noreferrer">${by}</a>`).join(', ')}, cropped, from Wikimedia Commons under
               <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a>.`
            : ''
        }
      </p>`;
  }

  /* ---- Hardware with quantities, used by all three quotes ---- */
  const HARDWARE_WORDS = {
    kitchen: ['Choose your kitchen hardware', 'you need per kitchen'],
    wardrobe: ['Choose your wardrobe hardware', 'you need in each wardrobe'],
    ceiling: ['Choose your ceiling fittings', 'you need in total'],
  };
  function hardwareView(part) {
    const [title, amount] = HARDWARE_WORDS[part];
    const summaryText = hardwareText(part);
    return `
      ${kicker()}
      <h1 class="cp-title">${title}</h1>
      <p class="cp-sub">Use − and + to set how many of each fitting ${amount}. Leave at 0 if you want to skip or decide later.</p>
      <div class="cp-hw-grid">
        ${offered(part, 'hardware')
          .map((item) => {
            const hw = { id: item.id, label: escapeAttr(item.label), note: escapeAttr(item.note) };
            const qty = Math.max(0, Math.round(Number(state[part].hardware[hw.id] || 0)));
            return `
            <div class="cp-hw-card cp-hw-card--qty ${qty > 0 ? 'is-selected' : ''}">
              <div class="cp-hw-copy">
                <strong>${hw.label}</strong>
                <span>${hw.note}</span>
              </div>
              <div class="cp-counter cp-hw-counter">
                <button type="button" data-hwqty="${hw.id}" data-delta="-1" aria-label="Fewer ${hw.label}" ${qty <= 0 ? 'disabled' : ''}>−</button>
                <output data-count="${hw.id}" aria-live="polite">${qty}</output>
                <button type="button" data-hwqty="${hw.id}" data-delta="1" aria-label="More ${hw.label}" ${qty >= PLAN.HARDWARE_MAX[part] ? 'disabled' : ''}>+</button>
              </div>
            </div>`;
          })
          .join('')}
      </div>
      <div class="cp-hw-foot">
        <p class="cp-hw-summary">${
          summaryText
            ? `Selected: <strong>${escapeAttr(summaryText)}</strong>`
            : 'No hardware selected yet — our team will guide you during the design visit.'
        }</p>
        ${summaryText ? `<button type="button" class="cp-text-link" data-hardware-clear="1">Clear all</button>` : ''}
      </div>`;
  }

  /* ---- Wardrobe ---- */
  function wardrobeSizeView() {
    const width = byId(C.wardrobeWidths, state.wardrobe.widthId);
    const height = byId(C.wardrobeHeights, state.wardrobe.heightId);
    const widths = offered('wardrobe', 'widths');
    const heights = offered('wardrobe', 'heights');
    const usual = [widths, heights].map((list) => list.find((size) => size.standard));
    const note = (size) => [escapeAttr(size.note), size.standard ? 'Standard' : ''].filter(Boolean).join(' · ');
    return `
      ${kicker()}
      <h1 class="cp-title">How many wardrobes, and what size?</h1>
      <p class="cp-sub">Choose the number of wardrobes, width, and height. ${usual[0] && usual[1] ? `The standard bedroom wardrobe is ${escapeAttr(usual[0].label)} wide × ${escapeAttr(usual[1].label)} tall.` : ''}</p>
      <div class="cp-stack">
        ${counterRow({ key: 'wardrobes', value: 'count', label: 'Number of wardrobes', note: 'One for each bedroom', count: state.wardrobe.count, min: 1, max: state.rooms.bedroom })}
        <h2 class="cp-group-title">Width</h2>
        <div class="cp-width-grid">
          ${widths
            .map((w) => {
              const on = w.id === state.wardrobe.widthId;
              return `
              <button type="button" class="cp-size-tile ${on ? 'is-selected' : ''}" data-width="${w.id}" aria-pressed="${on}">
                <strong>${escapeAttr(w.label)}</strong>
                <span>${note(w)}</span>
              </button>`;
            })
            .join('')}
        </div>
        <h2 class="cp-group-title">Height</h2>
        ${heights
          .map((h) => radioRow({ attr: `data-height="${h.id}"`, label: escapeAttr(h.label), meta: note(h), selected: h.id === state.wardrobe.heightId }))
          .join('')}
      </div>
      <p class="cp-measure__total">Each wardrobe: <strong>${escapeAttr(width.label)} wide × ${escapeAttr(height.label)} tall</strong></p>`;
  }

  function doorsView() {
    const doors = offered('wardrobe', 'doors');
    return `
      ${kicker()}
      <h1 class="cp-title">${doors.length === 2 ? `${escapeAttr(doors[0].label)} or ${escapeAttr(inSentence(doors[1].label))} doors?` : 'Which doors would you like?'}</h1>
      <p class="cp-sub">This applies to all of your wardrobes.</p>
      ${pickGrid(
        doors.map((t) =>
          pickCard({ attr: `data-doors="${t.id}"`, title: t.label, picture: photo(t), body: line(t.desc), meta: t.tip, selected: t.id === state.wardrobe.typeId })
        )
      )}`;
  }

  /* ---- False ceiling ---- */
  function ceilingRoomPlan(room, dims) {
    const { a, b } = dims;
    const area = a * b;
    /* Scale rectangle proportions subtly while staying cleanly inside viewBox="0 0 240 148" */
    const maxW = 132;
    const maxH = 82;
    const ratio = Math.min(1.65, Math.max(0.65, a / b));
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    const x = Math.round((240 - w - 34) / 2);
    const y = Math.round((148 - h - 22) / 2);
    const rx = Math.round(x + w);
    const ry = Math.round(y + h);
    const dimAY = ry + 14;
    const dimBX = rx + 14;
    const label = `${room.label} ceiling: Length (Side A) ${a} ft, Width (Side B) ${b} ft, area ${area} sq ft`;
    return `
      <svg viewBox="0 0 240 148" class="cp-plan cp-plan--ceiling" role="img" aria-label="${label}">
        <rect x="${x}" y="${y}" width="${Math.round(w)}" height="${Math.round(h)}" class="cp-plan__counter cp-plan__ceiling-rect"/>
        <text x="${Math.round(x + w / 2)}" y="${Math.round(y + h / 2 - 6)}" class="cp-plan__room-name">${escapeAttr(room.label)}</text>
        <text x="${Math.round(x + w / 2)}" y="${Math.round(y + h / 2 + 10)}" class="cp-plan__room-area">${area} sq ft</text>
        <g class="cp-plan__dim" data-ceil-dim="a">
          <line x1="${x}" y1="${dimAY}" x2="${rx}" y2="${dimAY}"/>
          <line x1="${x}" y1="${dimAY - 4}" x2="${x}" y2="${dimAY + 4}"/>
          <line x1="${rx}" y1="${dimAY - 4}" x2="${rx}" y2="${dimAY + 4}"/>
          <text x="${Math.round(x + w / 2)}" y="${dimAY + 12}" class="cp-plan__dim-inline">A · ${a} ft</text>
        </g>
        <g class="cp-plan__dim" data-ceil-dim="b">
          <line x1="${dimBX}" y1="${y}" x2="${dimBX}" y2="${ry}"/>
          <line x1="${dimBX - 4}" y1="${y}" x2="${dimBX + 4}" y2="${y}"/>
          <line x1="${dimBX - 4}" y1="${ry}" x2="${dimBX + 4}" y2="${ry}"/>
          <text x="${dimBX + 24}" y="${Math.round(y + h / 2 - 6)}" class="cp-plan__dim-name">B</text>
          <text x="${dimBX + 24}" y="${Math.round(y + h / 2 + 7)}" class="cp-plan__dim-val">${b} ft</text>
        </g>
      </svg>`;
  }

  function ceilingRoomsView() {
    const rooms = getCeilingRoomList();
    return `
      ${kicker()}
      <h1 class="cp-title">Which rooms need a false ceiling?</h1>
      <p class="cp-sub">Select each room you want to include. On the next step you can enter the length (A) and width (B) for every selected room.</p>
      <div class="cp-stack">
        ${rooms
          .map((r) => {
            const on = state.ceiling.selectedRooms.includes(r.key);
            const dims = getRoomDims(r);
            return `
            <button type="button" class="cp-hw-card ${on ? 'is-selected' : ''}" data-ceiling-room="${escapeAttr(r.key)}" aria-pressed="${on}">
              <span class="cp-hw-check" aria-hidden="true">${on ? '✓' : ''}</span>
              <span class="cp-hw-copy">
                <strong>${r.label}</strong>
                <span>Default estimate: ${dims.a} × ${dims.b} ft (${dims.a * dims.b} sq ft)</span>
              </span>
            </button>`;
          })
          .join('')}
      </div>
      <p class="cp-measure__total">Selected: <strong>${getSelectedCeilingRooms().length} room${getSelectedCeilingRooms().length === 1 ? '' : 's'}</strong> · Estimated total: <strong>${Math.round(getCeilingArea()).toLocaleString('en-IN')} sq ft</strong></p>`;
  }

  function ceilingSizeView() {
    const selected = getSelectedCeilingRooms();
    const dimOptions = (value) => {
      let html = '';
      for (let ft = C.ceiling.minFt; ft <= C.ceiling.maxFt; ft += 1) {
        html += `<option value="${ft}" ${ft === value ? 'selected' : ''}>${ft} ft</option>`;
      }
      return html;
    };
    return `
      ${kicker()}
      <h1 class="cp-title">Enter each room's ceiling size</h1>
      <p class="cp-sub">Enter Length (A) and Width (B) for each room — just like the kitchen measurements. The diagram updates live.</p>
      <div class="cp-ceil-list">
        ${selected
          .map((r) => {
            const dims = getRoomDims(r);
            const area = dims.a * dims.b;
            return `
            <div class="cp-ceil-card" data-ceil-card="${escapeAttr(r.key)}">
              <div class="cp-ceil-card__visual">${ceilingRoomPlan(r, dims)}</div>
              <div class="cp-ceil-card__fields">
                <h2 class="cp-ceil-card__title">${r.label}</h2>
                <div class="cp-field">
                  <label class="cp-side-label" for="cpCeilA-${escapeAttr(r.key)}">
                    <span class="cp-side-badge" aria-hidden="true">A</span>
                    <span>Length (Side A)</span>
                  </label>
                  <select id="cpCeilA-${escapeAttr(r.key)}" data-ceil-room="${escapeAttr(r.key)}" data-ceil-axis="a">${dimOptions(dims.a)}</select>
                </div>
                <div class="cp-field">
                  <label class="cp-side-label" for="cpCeilB-${escapeAttr(r.key)}">
                    <span class="cp-side-badge" aria-hidden="true">B</span>
                    <span>Width (Side B)</span>
                  </label>
                  <select id="cpCeilB-${escapeAttr(r.key)}" data-ceil-room="${escapeAttr(r.key)}" data-ceil-axis="b">${dimOptions(dims.b)}</select>
                </div>
                <p class="cp-ceil-card__area">Room area: <strong>${area.toLocaleString('en-IN')} sq ft</strong></p>
              </div>
            </div>`;
          })
          .join('')}
      </div>
      <p class="cp-measure__total cp-ceil-total">Total ceiling area: <strong>${Math.round(getCeilingArea()).toLocaleString('en-IN')} sq ft</strong></p>`;
  }

  function ceilingDesignView() {
    const designs = getDesigns();
    return `
      ${kicker()}
      <h1 class="cp-title">Choose the ceiling design</h1>
      <p class="cp-sub">
        ${designs.length > 1 ? `These designs come with your ${getPkg().name} package. The price depends on the design.` : `Your ${getPkg().name} package comes with this design.`}
      </p>
      ${pickGrid(
        designs.map((d) => pickCard({ attr: `data-design="${d.id}"`, title: d.label, picture: photo(d), body: line(d.desc), selected: d.id === getDesign().id }))
      )}`;
  }

  function ceilingMaterialView() {
    return `
      ${kicker()}
      <h1 class="cp-title">Choose the ceiling material</h1>
      <p class="cp-sub">These materials come with your ${getPkg().name} package. The price can depend on the material.</p>
      ${pickGrid(
        offered('ceiling', 'materials').map((m) =>
          pickCard({ attr: `data-material="${m.id}"`, title: m.label, picture: photo(m), body: line(m.desc), selected: m.id === getMaterial().id })
        )
      )}`;
  }

  /* ---- Reusable dynamic category views ---- */
  function dynAreaSvg(title, a, b, unitLabel) {
    const area = a * b;
    const maxW = 132;
    const maxH = 82;
    const ratio = clamp(a / Math.max(1, b), 0.6, 1.75);
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    const x = Math.round((240 - w - 34) / 2);
    const y = Math.round((148 - h - 22) / 2);
    const rx = Math.round(x + w);
    const ry = Math.round(y + h);
    const dimAY = ry + 14;
    const dimBX = rx + 14;
    const shortTitle = title.length > 22 ? `${title.slice(0, 20)}…` : title;
    const aria = `${title}: Length (A) ${a} ft, Width (B) ${b} ft, area ${area} ${unitLabel}`;
    return `
      <svg viewBox="0 0 240 148" class="cp-plan cp-plan--ceiling" role="img" aria-label="${escapeAttr(aria)}">
        <rect x="${x}" y="${y}" width="${Math.round(w)}" height="${Math.round(h)}" class="cp-plan__counter cp-plan__ceiling-rect"/>
        <text x="${Math.round(x + w / 2)}" y="${Math.round(y + h / 2 - 6)}" class="cp-plan__room-name">${escapeAttr(shortTitle)}</text>
        <text x="${Math.round(x + w / 2)}" y="${Math.round(y + h / 2 + 10)}" class="cp-plan__room-area">${area.toLocaleString('en-IN')} ${escapeAttr(unitLabel)}</text>
        <g class="cp-plan__dim" data-ceil-dim="a">
          <line x1="${x}" y1="${dimAY}" x2="${rx}" y2="${dimAY}"/>
          <line x1="${x}" y1="${dimAY - 4}" x2="${x}" y2="${dimAY + 4}"/>
          <line x1="${rx}" y1="${dimAY - 4}" x2="${rx}" y2="${dimAY + 4}"/>
          <text x="${Math.round(x + w / 2)}" y="${dimAY + 12}" class="cp-plan__dim-inline">A · ${a} ft</text>
        </g>
        <g class="cp-plan__dim" data-ceil-dim="b">
          <line x1="${dimBX}" y1="${y}" x2="${dimBX}" y2="${ry}"/>
          <line x1="${dimBX - 4}" y1="${y}" x2="${dimBX + 4}" y2="${y}"/>
          <line x1="${dimBX - 4}" y1="${ry}" x2="${dimBX + 4}" y2="${ry}"/>
          <text x="${dimBX + 24}" y="${Math.round(y + h / 2 - 6)}" class="cp-plan__dim-name">B</text>
          <text x="${dimBX + 24}" y="${Math.round(y + h / 2 + 7)}" class="cp-plan__dim-val">${b} ft</text>
        </g>
      </svg>`;
  }

  function dynLinearSvg(title, len, minVal, maxVal, unitLabel) {
    const span = Math.max(1, maxVal - minVal);
    const frac = clamp((len - minVal) / span, 0, 1);
    const barW = Math.round(74 + frac * 126);
    const x = Math.round((260 - barW) / 2);
    const rx = x + barW;
    const aria = `${title}: length ${len} ${unitLabel}`;
    return `
      <svg viewBox="0 0 260 96" class="cp-plan cp-plan--linear" role="img" aria-label="${escapeAttr(aria)}">
        <line x1="${x - 10}" y1="30" x2="${rx + 10}" y2="30" class="cp-linear-bar__wall"/>
        <rect x="${x}" y="30" width="${barW}" height="24" class="cp-linear-bar"/>
        <text x="130" y="42" class="cp-plan__room-name">${len.toLocaleString('en-IN')} ${escapeAttr(unitLabel)}</text>
        <g class="cp-plan__dim">
          <line x1="${x}" y1="70" x2="${rx}" y2="70"/>
          <line x1="${x}" y1="65" x2="${x}" y2="75"/>
          <line x1="${rx}" y1="65" x2="${rx}" y2="75"/>
          <text x="130" y="84" class="cp-plan__dim-inline">Length · ${len.toLocaleString('en-IN')} ${escapeAttr(unitLabel)}</text>
        </g>
      </svg>`;
  }

  function dynSizeView(cat, step) {
    const ans = ensureExtraAnswer(cat);
    const m = cat.measure || {};
    const model = m.model || 'area_sqft';
    const unitLabel = m.unitLabel || (model === 'area_sqft' ? 'sq ft' : model === 'linear_ft' ? 'ft' : 'unit');
    const qtyLabel = m.qtyLabel || prettyTag(unitLabel) || 'Units';
    const { minVal, maxVal, countMin, countMax } = extraMeasureBounds(cat);
    const countRow = m.allowCount
      ? counterRow({
          key: 'dyn-count',
          value: 'count',
          label: `Number of ${escapeAttr(qtyLabel.toLowerCase())}`,
          note: escapeAttr(cat.roomHint || 'Count how many of this size you need'),
          count: clamp(ans.count, countMin, countMax),
          min: countMin,
          max: countMax,
        })
      : '';
    const subtitle = noPriceStr((step && step.help) || cat.roomHint || 'Adjust the measurements below to match your space.');
    const heading = escapeAttr((step && step.label) || 'Measurements');

    if (model === 'area_sqft') {
      const defA = Math.max(1, Math.round(Number(m.defaultA) || 8));
      const defB = Math.max(1, Math.round(Number(m.defaultB) || 6));
      const axisMax = Math.max(ans.a, ans.b, defA, defB, Math.min(120, Math.max(24, Math.ceil(Math.sqrt(maxVal) * 1.6))));
      const axisOpts = (val) => {
        let html = '';
        for (let ft = 1; ft <= axisMax; ft += 1) {
          html += `<option value="${ft}" ${ft === val ? 'selected' : ''}>${ft} ft</option>`;
        }
        return html;
      };
      const eachArea = ans.a * ans.b;
      const totalArea = m.allowCount ? eachArea * ans.count : eachArea;
      return `
        ${kicker()}
        <h1 class="cp-title">${heading}</h1>
        <p class="cp-sub">${escapeAttr(subtitle)}</p>
        <div class="cp-dyn-size-wrap">
          <div class="cp-ceil-card" data-dyn-size-card="${escapeAttr(cat.id)}">
            <div class="cp-ceil-card__visual">${dynAreaSvg(cat.title, ans.a, ans.b, unitLabel)}</div>
            <div class="cp-ceil-card__fields">
              <h2 class="cp-ceil-card__title">${escapeAttr(cat.title)}</h2>
              <div class="cp-field">
                <label class="cp-side-label" for="cpDynA-${escapeAttr(cat.id)}">
                  <span class="cp-side-badge" aria-hidden="true">A</span>
                  <span>Length (Side A)</span>
                </label>
                <select id="cpDynA-${escapeAttr(cat.id)}" data-dyn-axis="a">${axisOpts(ans.a)}</select>
              </div>
              <div class="cp-field">
                <label class="cp-side-label" for="cpDynB-${escapeAttr(cat.id)}">
                  <span class="cp-side-badge" aria-hidden="true">B</span>
                  <span>Width (Side B)</span>
                </label>
                <select id="cpDynB-${escapeAttr(cat.id)}" data-dyn-axis="b">${axisOpts(ans.b)}</select>
              </div>
              <p class="cp-ceil-card__area">Area: <strong>${eachArea.toLocaleString('en-IN')} ${escapeAttr(unitLabel)}</strong></p>
            </div>
          </div>
          ${countRow}
        </div>
        <p class="cp-measure__total cp-ceil-total">
          ${m.allowCount && ans.count > 1 ? `Total area (${ans.count} × ${eachArea.toLocaleString('en-IN')} ${escapeAttr(unitLabel)}): ` : 'Total area: '}
          <strong>${totalArea.toLocaleString('en-IN')} ${escapeAttr(unitLabel)}</strong>
        </p>`;
    }

    if (model === 'linear_ft') {
      const lenOpts = () => {
        const vals = new Set();
        for (let ft = minVal; ft <= maxVal; ft += 1) vals.add(ft);
        vals.add(ans.len);
        return Array.from(vals)
          .sort((x, y) => x - y)
          .map((ft) => `<option value="${ft}" ${ft === ans.len ? 'selected' : ''}>${ft} ${escapeAttr(unitLabel)}</option>`)
          .join('');
      };
      const totalLen = m.allowCount ? ans.len * ans.count : ans.len;
      return `
        ${kicker()}
        <h1 class="cp-title">${heading}</h1>
        <p class="cp-sub">${escapeAttr(subtitle)}</p>
        <div class="cp-dyn-size-wrap">
          <div class="cp-ceil-card" data-dyn-size-card="${escapeAttr(cat.id)}">
            <div class="cp-ceil-card__visual">${dynLinearSvg(cat.title, ans.len, minVal, maxVal, unitLabel)}</div>
            <div class="cp-ceil-card__fields">
              <h2 class="cp-ceil-card__title">${escapeAttr(cat.title)}</h2>
              <div class="cp-field">
                <label class="cp-side-label" for="cpDynLen-${escapeAttr(cat.id)}">
                  <span class="cp-side-badge" aria-hidden="true">L</span>
                  <span>Running length</span>
                </label>
                <select id="cpDynLen-${escapeAttr(cat.id)}" data-dyn-len="1">${lenOpts()}</select>
              </div>
              <p class="cp-ceil-card__area">Selected length: <strong>${ans.len.toLocaleString('en-IN')} ${escapeAttr(unitLabel)}</strong></p>
            </div>
          </div>
          ${countRow}
        </div>
        <p class="cp-measure__total cp-ceil-total">
          ${m.allowCount && ans.count > 1 ? `Total length (${ans.count} × ${ans.len.toLocaleString('en-IN')} ${escapeAttr(unitLabel)}): ` : 'Total length: '}
          <strong>${totalLen.toLocaleString('en-IN')} ${escapeAttr(unitLabel)}</strong>
        </p>`;
    }

    if (model === 'unit_count') {
      const clampedQty = clamp(ans.qty, minVal, maxVal);
      return `
        ${kicker()}
        <h1 class="cp-title">${heading}</h1>
        <p class="cp-sub">${escapeAttr(subtitle)}</p>
        <div class="cp-dyn-size-wrap">
          ${counterRow({
            key: 'dyn-qty',
            value: 'qty',
            label: escapeAttr(qtyLabel),
            note: escapeAttr(cat.roomHint || `Between ${minVal} and ${maxVal} ${unitWord(unitLabel, maxVal)}`),
            count: clampedQty,
            min: minVal,
            max: maxVal,
          })}
        </div>
        <p class="cp-measure__total cp-ceil-total">Selected: <strong>${clampedQty.toLocaleString('en-IN')} ${escapeAttr(unitWord(unitLabel, clampedQty))}</strong></p>`;
    }

    return `
      ${kicker()}
      <h1 class="cp-title">${heading}</h1>
      <p class="cp-sub">${escapeAttr(subtitle)}</p>
      <div class="cp-dyn-size-wrap">
        <p class="cp-note">Your <strong>${escapeAttr(cat.title)}</strong> estimate is shaped by the style, materials and add-ons you choose next.${cat.roomHint ? ` Typical space: ${escapeAttr(cat.roomHint)}.` : ''}</p>
        ${countRow}
      </div>`;
  }

  function dynPickView(cat, step) {
    const ans = ensureExtraAnswer(cat);
    const offeredItems = PLAN.offeredExtra(PLAN.current, state.packageId, cat.id, step.id);
    const selectedItem = dynStepPick(cat, step, offeredItems);
    const isStone = step.type === 'stone';
    const filterKey = `${cat.id}:${step.id}`;

    let familyBar = '';
    let hiddenSelectedNote = '';
    let displayed = offeredItems;

    if (isStone) {
      const catalogOrder = (window.AAYREK_CATALOG && Array.isArray(window.AAYREK_CATALOG.stoneFamilies))
        ? window.AAYREK_CATALOG.stoneFamilies.map((f) => f.label)
        : [];
      const rawFamilies = Array.from(new Set(offeredItems.map((i) => i.family).filter(Boolean)));
      rawFamilies.sort((a, b) => {
        if (a === 'None') return 1;
        if (b === 'None') return -1;
        const ia = catalogOrder.indexOf(a);
        const ib = catalogOrder.indexOf(b);
        if (ia === -1 && ib === -1) return a.localeCompare(b);
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
      const validFilters = ['All', ...rawFamilies];
      let activeFilter = state.stoneFilters[filterKey] || 'All';
      if (!validFilters.includes(activeFilter)) {
        activeFilter = 'All';
        state.stoneFilters[filterKey] = 'All';
      }
      if (rawFamilies.length > 1) {
        familyBar = `
          <div class="cp-stone-filters" role="group" aria-label="Filter stones by family">
            ${validFilters
              .map(
                (fam) => `
                <button type="button" class="cp-chip cp-chip--sm ${fam === activeFilter ? 'is-selected' : ''}" data-stone-filter="${escapeAttr(fam)}" aria-pressed="${fam === activeFilter}">${escapeAttr(fam)}</button>`
              )
              .join('')}
          </div>`;
      }
      if (activeFilter !== 'All') {
        displayed = offeredItems.filter((i) => i.family === activeFilter);
        if (!displayed.length) {
          activeFilter = 'All';
          state.stoneFilters[filterKey] = 'All';
          displayed = offeredItems;
        } else if (selectedItem && !displayed.some((i) => i.id === selectedItem.id)) {
          hiddenSelectedNote = `
            <p class="cp-note">Current selection: <strong>${escapeAttr(selectedItem.label)}</strong>${selectedItem.family ? ` (${escapeAttr(selectedItem.family)})` : ''}. <button type="button" class="cp-text-link" data-stone-filter="All">Show all stones</button></p>`;
        }
      }
    }

    const cards = displayed.map((item) => {
      const safeTier = item.tier && !/\d/.test(String(item.tier)) ? String(item.tier) : '';
      const descLine = line(noPriceStr(item.desc || item.proTip || item.note || ''));
      let metaHtml = '';
      if (isStone && item.family !== 'None') {
        const lines = [];
        if (item.origin) lines.push(`<p><strong>Origin:</strong> ${escapeAttr(noPriceStr(item.origin))}</p>`);
        if (Array.isArray(item.finishes) && item.finishes.length) {
          lines.push(`<p><strong>Finishes:</strong> ${escapeAttr(item.finishes.map(noPriceStr).join(' · '))}</p>`);
        }
        if (Array.isArray(item.bestFor) && item.bestFor.length) {
          lines.push(`<p><strong>Best for:</strong> ${escapeAttr(item.bestFor.slice(0, 4).map(prettyTag).join(', '))}</p>`);
        }
        if (lines.length) metaHtml = `<div class="cp-stone-meta">${lines.join('')}</div>`;
      }
      const bodyHtml = `${descLine}${metaHtml}`;
      return pickCard({
        attr: `data-dyn-pick="${escapeAttr(item.id)}"`,
        title: noPriceStr(item.label),
        tier: safeTier,
        picture: photo(item),
        body: bodyHtml,
        meta: !isStone && item.tip ? noPriceStr(item.tip) : '',
        selected: Boolean(selectedItem && item.id === selectedItem.id),
      });
    });

    const looks = selectedItem && Array.isArray(selectedItem.looks) ? selectedItem.looks : [];
    const currentLook = ans.looks[step.id] || '';
    const looksFieldset = looks.length
      ? `
      <fieldset class="cp-chips">
        <legend>${escapeAttr(selectedItem.looksTitle || 'Look')} <span>(optional)</span></legend>
        ${['', ...looks]
          .map(
            (look) => `
            <button type="button" class="cp-chip ${look === currentLook ? 'is-selected' : ''}" data-dyn-look="${escapeAttr(look)}" aria-pressed="${look === currentLook}">${escapeAttr(look) || 'Help me decide'}</button>`
          )
          .join('')}
      </fieldset>`
      : '';

    const subText = noPriceStr(step.help || (isStone
      ? `Filter by stone family to compare surfaces available in your ${getPkg().name} package.`
      : `Choose from the options included with your ${getPkg().name} package.`));

    return `
      ${kicker()}
      <h1 class="cp-title">${escapeAttr(noPriceStr(step.label || `Choose ${cat.title.toLowerCase()}`))}</h1>
      <p class="cp-sub">${escapeAttr(subText)}</p>
      ${familyBar}
      ${hiddenSelectedNote}
      ${pickGrid(cards)}
      ${looksFieldset}`;
  }

  function dynMultiView(cat, step) {
    const ans = ensureExtraAnswer(cat);
    const offeredItems = PLAN.offeredExtra(PLAN.current, state.packageId, cat.id, step.id);
    const maxQty = Math.max(1, Math.round(Number(step.maxQty) || 20));
    const qtyMap = ans.multi[step.id] || {};
    const summaryText = offeredItems
      .map((item) => ({ item, qty: Math.max(0, Math.round(Number(qtyMap[item.id] || 0))) }))
      .filter((entry) => entry.qty > 0)
      .map(({ item, qty }) => `${noPriceStr(item.label)} × ${qty}`)
      .join(', ');
    const subText = noPriceStr(step.help || 'Use − and + to set how many of each add-on you want. Leave at 0 to skip or decide later.');

    return `
      ${kicker()}
      <h1 class="cp-title">${escapeAttr(noPriceStr(step.label || 'Add-ons'))}</h1>
      <p class="cp-sub">${escapeAttr(subText)}</p>
      <div class="cp-hw-grid">
        ${offeredItems
          .map((item) => {
            const label = escapeAttr(noPriceStr(item.label));
            const note = escapeAttr(noPriceStr(item.desc || item.note || ''));
            const qty = clamp(Math.round(Number(qtyMap[item.id] || 0)), 0, maxQty);
            return `
            <div class="cp-hw-card cp-hw-card--qty ${qty > 0 ? 'is-selected' : ''}">
              <div class="cp-hw-copy">
                <strong>${label}</strong>
                ${note ? `<span>${note}</span>` : ''}
              </div>
              <div class="cp-counter cp-hw-counter">
                <button type="button" data-dyn-multi="${escapeAttr(item.id)}" data-delta="-1" aria-label="Fewer ${label}" ${qty <= 0 ? 'disabled' : ''}>−</button>
                <output data-count="${escapeAttr(item.id)}" aria-live="polite">${qty}</output>
                <button type="button" data-dyn-multi="${escapeAttr(item.id)}" data-delta="1" aria-label="More ${label}" ${qty >= maxQty ? 'disabled' : ''}>+</button>
              </div>
            </div>`;
          })
          .join('')}
      </div>
      <div class="cp-hw-foot">
        <p class="cp-hw-summary">${
          summaryText
            ? `Selected: <strong>${escapeAttr(summaryText)}</strong>`
            : 'No add-ons selected yet — our team will guide you during the design visit.'
        }</p>
        ${summaryText ? `<button type="button" class="cp-text-link" data-dyn-multi-clear="1">Clear all</button>` : ''}
      </div>`;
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
      state.bedroomTypes = [];
      syncBedroomTypes();
    },
    size: (id) => (state.sizeId = id),
    room(id, delta) {
      state.rooms[id] = clamp((state.rooms[id] || 0) + delta, getRoomMin(id), getRoomMax(id));
      if (id === 'bedroom') syncBedroomTypes();
    },
    bedType(raw) {
      const splitAt = raw.indexOf(':');
      const idx = Number(raw.slice(0, splitAt));
      const label = raw.slice(splitAt + 1);
      state.bedroomTypes[idx] = label;
    },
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
    hwqty(id, delta) {
      const { hardware } = flowOf();
      const next = clamp(Math.round(Number(hardware[id] || 0)) + delta, 0, PLAN.HARDWARE_MAX[getStep().flow]);
      if (next > 0) hardware[id] = next;
      else delete hardware[id];
    },
    hardwareClear: () => (flowOf().hardware = {}),
    wardrobes: (_, delta) => (state.wardrobe.count = clamp(state.wardrobe.count + delta, 1, state.rooms.bedroom)),
    width: (id) => (state.wardrobe.widthId = id),
    height: (id) => (state.wardrobe.heightId = id),
    doors: (id) => (state.wardrobe.typeId = id),
    ceilingRoom(key) {
      const list = state.ceiling.selectedRooms || [];
      state.ceiling.selectedRooms = list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
    },
    design: (id) => (state.ceiling.designId = id),
    material: (id) => (state.ceiling.materialId = id),
    dynPick(id) {
      const step = getStep();
      const cat = extraOf(step.flow);
      if (!cat || !step.extraStep) return;
      const ans = ensureExtraAnswer(cat);
      if (ans.picks[step.extraStep.id] !== id) {
        ans.picks[step.extraStep.id] = id;
        delete ans.looks[step.extraStep.id];
      }
    },
    dynLook(look) {
      const step = getStep();
      const cat = extraOf(step.flow);
      if (!cat || !step.extraStep) return;
      const ans = ensureExtraAnswer(cat);
      ans.looks[step.extraStep.id] = look;
    },
    stoneFilter(family) {
      const step = getStep();
      if (!step || !step.extraStep) return;
      state.stoneFilters[`${step.flow}:${step.extraStep.id}`] = family;
    },
    dynMulti(id, delta) {
      const step = getStep();
      const cat = extraOf(step.flow);
      if (!cat || !step.extraStep) return;
      const ans = ensureExtraAnswer(cat);
      const sId = step.extraStep.id;
      const maxQty = Math.max(1, Math.round(Number(step.extraStep.maxQty) || 20));
      if (!ans.multi[sId]) ans.multi[sId] = {};
      const next = clamp(Math.round(Number(ans.multi[sId][id] || 0)) + delta, 0, maxQty);
      if (next > 0) ans.multi[sId][id] = next;
      else delete ans.multi[sId][id];
    },
    dynMultiClear() {
      const step = getStep();
      const cat = extraOf(step.flow);
      if (!cat || !step.extraStep) return;
      const ans = ensureExtraAnswer(cat);
      ans.multi[step.extraStep.id] = {};
    },
    dynQty(_, delta) {
      const cat = extraOf(getStep().flow);
      if (!cat) return;
      const ans = ensureExtraAnswer(cat);
      const { minVal, maxVal } = extraMeasureBounds(cat);
      ans.qty = clamp(ans.qty + delta, minVal, maxVal);
    },
    dynCount(_, delta) {
      const cat = extraOf(getStep().flow);
      if (!cat) return;
      const ans = ensureExtraAnswer(cat);
      const { countMin, countMax } = extraMeasureBounds(cat);
      ans.count = clamp(ans.count + delta, countMin, countMax);
    },
  };

  const ACTIONS = {
    pdf: downloadPdf,
    back: goBack,
    edit: () => goTo('home', -1),
    restart() {
      Object.assign(state, { quoteId: null, record: null, quotes: {}, extras: {}, stoneFilters: {}, quotedFor: '', startedOver: false });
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
    else if (key === 'open') openPart(btn.dataset.open);
    else if (CHOICES[key]) {
      CHOICES[key](btn.dataset[key], Number(btn.dataset.delta));
      renderInPlace();
      if (btn.dataset.delta) bumpCount(btn.dataset[key]);
    }
  });
  viewport.addEventListener('focusin', (e) => {
    if (e.target.dataset && e.target.dataset.side !== undefined) setActiveSide(e.target.dataset.side);
    if (e.target.dataset && e.target.dataset.ceilAxis) {
      const card = e.target.closest('[data-ceil-card]');
      if (card) card.dataset.activeAxis = e.target.dataset.ceilAxis;
    }
    if (e.target.dataset && (e.target.dataset.dynAxis || e.target.dataset.dynLen)) {
      const card = e.target.closest('[data-dyn-size-card]');
      if (card) card.dataset.activeAxis = e.target.dataset.dynAxis || 'len';
    }
  });
  viewport.addEventListener('focusout', (e) => {
    if (e.target.dataset && e.target.dataset.side !== undefined) setActiveSide(null);
    if (e.target.dataset && e.target.dataset.ceilAxis) {
      const card = e.target.closest('[data-ceil-card]');
      if (card) delete card.dataset.activeAxis;
    }
    if (e.target.dataset && (e.target.dataset.dynAxis || e.target.dataset.dynLen)) {
      const card = e.target.closest('[data-dyn-size-card]');
      if (card) delete card.dataset.activeAxis;
    }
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
    if (e.target.dataset.ceilRoom && e.target.dataset.ceilAxis) {
      const key = e.target.dataset.ceilRoom;
      const axis = e.target.dataset.ceilAxis;
      if (!state.ceiling.dims[key]) state.ceiling.dims[key] = { a: 12, b: 12 };
      state.ceiling.dims[key][axis] = Number(e.target.value);
      renderInPlace();
      const card = qs(`[data-ceil-card="${CSS.escape(key)}"]`, viewport);
      if (card) card.dataset.activeAxis = axis;
      return;
    }
    if (e.target.dataset.dynAxis) {
      const cat = extraOf(getStep().flow);
      if (!cat) return;
      const axis = e.target.dataset.dynAxis;
      ensureExtraAnswer(cat)[axis] = Number(e.target.value);
      renderInPlace();
      const card = qs(`[data-dyn-size-card="${CSS.escape(cat.id)}"]`, viewport);
      if (card) card.dataset.activeAxis = axis;
      return;
    }
    if (e.target.dataset.dynLen) {
      const cat = extraOf(getStep().flow);
      if (!cat) return;
      ensureExtraAnswer(cat).len = Number(e.target.value);
      renderInPlace();
      const card = qs(`[data-dyn-size-card="${CSS.escape(cat.id)}"]`, viewport);
      if (card) card.dataset.activeAxis = 'len';
      return;
    }
    if (!e.target.dataset.side) return;
    const sideIndex = Number(e.target.dataset.side);
    state.kitchen.sides[sideIndex] = Number(e.target.value);
    renderInPlace();
    setActiveSide(sideIndex);
  });

  function bumpCount(value) {
    const out = qs(`[data-count="${CSS.escape(value)}"]`, viewport);
    if (!out) return;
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
      await window.AAYREK_PDF.download(rec, { home: `${rec.bhkLabel}${areaText(rec.sizeSqft)}`, rooms: roomsText(rec.rooms, rec.bedroomTypes) });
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
    rooms: () => {
      const ceilingOn = Boolean(PLAN.current.packages[state.packageId] && PLAN.current.packages[state.packageId].ceiling && PLAN.current.packages[state.packageId].ceiling.on);
      if (!ceilingOn) return '';
      return getCeilingRooms().length ? '' : 'Please keep at least one living room, kitchen, bedroom or dining room.';
    },
    'ceiling-rooms': () => (getSelectedCeilingRooms().length > 0 ? '' : 'Please select at least one room.'),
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
      const partTitle = part ? (getPart(part) && getPart(part).title) || '' : '';
      const resp = await LEADS.send({ ...record, part, ...(partTitle ? { partTitle } : {}) });
      const assigned = (resp && (resp.quoteId || resp.quote_id)) || state.quoteId;
      if (assigned) {
        state.quoteId = assigned;
        record.quoteId = assigned;
      }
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

  /* Starts a quote. When the plan asks nothing for it, the package's own choices give the price at once. */
  function openPart(part) {
    if (isExtra(part)) {
      const cat = extraOf(part);
      if (cat) ensureExtraAnswer(cat);
    }
    const [first] = stepsIn(part);
    return first ? goTo(first.id, 1) : savePart(part, qs('#cpErr', viewport));
  }

  /* A finished flow: save it on the same lead, then show its price on "Know your quote" */
  function savePart(part, err) {
    return saveLead({ ...state.quotes, [part]: quotePart(part) }, part, err, async () => {
      state.startedOver = false;
      await goTo('quotes', 1);
      const card = qs(`#cpPart-${CSS.escape(part)}`);
      if (card) {
        card.focus({ preventScroll: true });
        card.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  backBtn.addEventListener('click', goBack);
  nextBtn.addEventListener('click', goNext);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.defaultPrevented && !['BUTTON', 'A'].includes(e.target.tagName) && state.step !== 'quotes') {
      e.preventDefault();
      goNext();
    }
  });

  async function startCalculator() {
    nextBtn.disabled = backBtn.disabled = true;
    viewport.textContent = 'Loading current rates…';
    if (await loadLivePricing()) {
      render();
      return;
    }
    viewport.innerHTML = '<p role="alert">Current rates could not be loaded. Check your connection and try again.</p><button type="button" class="cp-btn-primary" id="cpRetryRates">Try again</button>';
    qs('#cpRetryRates').addEventListener('click', startCalculator);
  }
  startCalculator();
})();
