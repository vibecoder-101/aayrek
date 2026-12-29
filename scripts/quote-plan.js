/* ==========================================================================
   AAYREK INTERIORS — Quotation plan
   Which quotes, questions, materials and hardware each package has.
   scripts/data.js holds the original plan. What the admin saves in Admin -> Quotation Builder
   is laid over it here, so the calculator, the builder and the pricing screen always agree.
   ========================================================================== */
(function () {
  'use strict';

  const D = window.AAYREK_DATA;
  if (!D || !D.calculator) return;
  const C = D.calculator;

  /* Where each kind of item is kept in data.js */
  const KINDS = {
    layouts: [C.kitchen, 'layouts'],
    finishes: [C, 'finishes'],
    boards: [C, 'coreMaterials'],
    hardware: [C, 'hardwareOptions'],
    widths: [C, 'wardrobeWidths'],
    heights: [C, 'wardrobeHeights'],
    doors: [C, 'wardrobeTypes'],
    designs: [C, 'ceilingDesigns'],
    materials: [C, 'ceilingMaterials'],
  };

  /* The questions of each quote, in the order the customer meets them */
  const STEPS = {
    kitchen: [
      { id: 'layout', label: 'Layout', kinds: ['layouts'] },
      { id: 'size', label: 'Measurements', kinds: [] },
      { id: 'finish', label: 'Finish', kinds: ['finishes'] },
      { id: 'board', label: 'Board', kinds: ['boards'] },
      { id: 'hardware', label: 'Hardware', kinds: ['hardware'] },
    ],
    wardrobe: [
      { id: 'size', label: 'Size', kinds: ['widths', 'heights'] },
      { id: 'doors', label: 'Doors', kinds: ['doors'] },
      { id: 'finish', label: 'Finish', kinds: ['finishes'] },
      { id: 'board', label: 'Board', kinds: ['boards'] },
      { id: 'hardware', label: 'Hardware', kinds: ['hardware'] },
    ],
    ceiling: [
      { id: 'rooms', label: 'Rooms', kinds: [] },
      { id: 'size', label: 'Measurements', kinds: [] },
      { id: 'design', label: 'Design', kinds: ['designs'] },
      { id: 'material', label: 'Material', kinds: ['materials'] },
      { id: 'hardware', label: 'Fittings', kinds: ['hardware'] },
    ],
  };
  const OPTIONAL = ['materials', 'hardware']; // a package may offer none of these
  const HARDWARE_MAX = { kitchen: 20, wardrobe: 20, ceiling: 100 }; // the most of one item a customer can add
  const RESERVED_IDS = ['kitchen', 'wardrobe', 'ceiling', 'totals', 'card'];
  const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;

  const copy = (value) => JSON.parse(JSON.stringify(value));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const kindsOf = (part) => STEPS[part].flatMap((step) => step.kinds);
  const original = Object.fromEntries(Object.entries(KINDS).map(([kind, [home, key]]) => [kind, copy(home[key])]));
  const originalRules = { wardrobesRequiredFrom: C.wardrobesRequiredFrom };

  /* Dynamic category helpers */
  const extrasList = (plan) => (plan && Array.isArray(plan.extraCategories) ? plan.extraCategories : []);
  const allParts = (plan) => [...Object.keys(STEPS), ...extrasList(plan).map((c) => c.id)];
  const extraOf = (plan, catId) => extrasList(plan).find((c) => c.id === catId) || null;
  const isExtra = (plan, partId) => Boolean(extraOf(plan, partId));

  function extraSetup(cat, pkgId) {
    const ask = {};
    const choices = {};
    ((cat && cat.steps) || []).forEach((step) => {
      if (!step || !step.id) return;
      ask[step.id] = true;
      if (step.type === 'size') return;
      const items = Array.isArray(step.items) ? step.items : [];
      let allowed = items.filter((item) => !Array.isArray(item.pkgTiers) || !item.pkgTiers.length || item.pkgTiers.includes(pkgId));
      const mustFill = step.required === true || (step.required === undefined && step.type !== 'multi');
      if (!allowed.length && mustFill) allowed = items;
      const list = allowed.map((item) => item.id);
      if (step.type === 'multi') choices[step.id] = { list, qty: {} };
      else choices[step.id] = { list, start: list[0] || '' };
    });
    return { on: true, ask, choices };
  }

  function normalizeExtraSetup(cat, rawSetup, pkgId) {
    const base = extraSetup(cat, pkgId);
    if (!rawSetup || typeof rawSetup !== 'object') return base;
    const on = rawSetup.on !== undefined ? Boolean(rawSetup.on) : base.on;
    const ask = { ...base.ask, ...(rawSetup.ask && typeof rawSetup.ask === 'object' ? rawSetup.ask : {}) };
    const choices = {};
    const rawChoices = rawSetup.choices && typeof rawSetup.choices === 'object' ? rawSetup.choices : {};
    ((cat && cat.steps) || []).forEach((step) => {
      if (!step || !step.id || step.type === 'size') return;
      const validIds = new Set((Array.isArray(step.items) ? step.items : []).map((i) => i.id));
      const rawChoice = rawChoices[step.id] || base.choices[step.id] || {};
      const seen = new Set();
      const list = (Array.isArray(rawChoice.list) ? rawChoice.list : []).filter((id) => {
        if (!validIds.has(id) || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
      if (step.type === 'multi') {
        const qty = {};
        const maxQty = Math.max(1, Number(step.maxQty) || 100);
        Object.entries((rawChoice.qty && typeof rawChoice.qty === 'object' && rawChoice.qty) || {}).forEach(([id, v]) => {
          if (!seen.has(id)) return;
          const n = Math.min(maxQty, Math.max(0, Math.floor(Number(v) || 0)));
          if (n > 0) qty[id] = n;
        });
        choices[step.id] = { list, qty };
      } else {
        const start = list.includes(rawChoice.start) ? rawChoice.start : list[0] || '';
        choices[step.id] = { list, start };
      }
    });
    return { on, ask, choices };
  }

  function addExtra(plan, cat, targetPkgId) {
    if (!cat || typeof cat !== 'object') throw new Error('Category definition is required.');
    const id = String(cat.id || '').trim().toLowerCase();
    if (!SLUG_RE.test(id)) throw new Error(`Invalid category id "${cat.id}". Use lowercase letters, numbers and hyphens.`);
    if (RESERVED_IDS.includes(id)) throw new Error(`Category id "${id}" is reserved.`);
    if (!Array.isArray(plan.extraCategories)) plan.extraCategories = [];
    if (plan.extraCategories.some((c) => c.id === id)) throw new Error(`Category "${id}" already exists.`);

    const onFor = targetPkgId && typeof targetPkgId === 'object' ? (targetPkgId.onFor || 'all') : (targetPkgId || 'all');
    const isOn = (pkgId) => onFor === 'all' || onFor === pkgId || (Array.isArray(onFor) && onFor.includes(pkgId));

    const cloned = copy({ ...cat, id });
    cloned.steps = Array.isArray(cloned.steps) ? cloned.steps : [];
    cloned.measure = cloned.measure || { model: 'area_sqft' };
    plan.extraCategories.push(cloned);

    D.packages.forEach((pkg) => {
      if (!plan.packages[pkg.id]) plan.packages[pkg.id] = {};
      if (!plan.packages[pkg.id].extras || typeof plan.packages[pkg.id].extras !== 'object') {
        plan.packages[pkg.id].extras = {};
      }
      const setup = extraSetup(cloned, pkg.id);
      setup.on = isOn(pkg.id);
      plan.packages[pkg.id].extras[id] = setup;
    });

    const rawDef = cloned.defaultPricing || {};
    const defaultPricing = {
      baseRate: Number(rawDef.baseRate) || 0,
      minVal: Number(rawDef.minVal) || 1,
      maxVal: Number(rawDef.maxVal) || 5000,
      packageFactors: Object.fromEntries(D.packages.map((p) => [p.id, Number((rawDef.packageFactors && rawDef.packageFactors[p.id]) ?? 1) || 1])),
      stepPrices: copy(rawDef.stepPrices || {}),
    };
    return { cat: cloned, defaultPricing };
  }

  function removeExtra(plan, catId) {
    if (!plan || !Array.isArray(plan.extraCategories)) return false;
    const before = plan.extraCategories.length;
    plan.extraCategories = plan.extraCategories.filter((c) => c.id !== catId);
    D.packages.forEach((pkg) => {
      if (plan.packages[pkg.id] && plan.packages[pkg.id].extras) {
        delete plan.packages[pkg.id].extras[catId];
      }
    });
    return plan.extraCategories.length < before;
  }

  function offeredExtra(plan, pkgId, catId, stepId) {
    const cat = extraOf(plan, catId);
    if (!cat) return [];
    const step = (cat.steps || []).find((s) => s.id === stepId);
    if (!step || !Array.isArray(step.items)) return [];
    const setup = plan.packages[pkgId] && plan.packages[pkgId].extras && plan.packages[pkgId].extras[catId];
    const list = setup && setup.choices && setup.choices[stepId] && Array.isArray(setup.choices[stepId].list) ? setup.choices[stepId].list : [];
    return list.map((id) => step.items.find((item) => item.id === id)).filter(Boolean);
  }

  function asksExtra(plan, pkgId, catId, stepId) {
    const cat = extraOf(plan, catId);
    if (!cat) return false;
    const setup = plan.packages[pkgId] && plan.packages[pkgId].extras && plan.packages[pkgId].extras[catId];
    if (!setup || !setup.on) return false;
    if (setup.ask && setup.ask[stepId] === false) return false;
    const step = (cat.steps || []).find((s) => s.id === stepId);
    if (!step) return false;
    if (step.type === 'size') return true;
    const items = Array.isArray(step.items) ? step.items : [];
    const list = (setup.choices && setup.choices[stepId] && Array.isArray(setup.choices[stepId].list) ? setup.choices[stepId].list : []);
    const validCount = list.filter((id) => items.some((item) => item.id === id)).length;
    if (step.type === 'multi') return validCount > 0;
    return validCount > 1;
  }

  /* What a package offers before the admin changes anything ("options" in data.js) */
  function originalSetup(pkg) {
    const { finishes, boards, ceilings } = pkg.options;
    const all = (kind) => original[kind].map((item) => item.id);
    const usual = (kind) => (original[kind].find((item) => item.standard) || original[kind][0]).id;
    const pick = (list, start = list[0] || '') => ({ list: [...list], start });
    const ask = (part) => Object.fromEntries(STEPS[part].map((step) => [step.id, true]));
    const packageFinishes = () => ({
      ...pick(finishes.map((offer) => offer.id)),
      own: Object.fromEntries(finishes.map(({ id, ...own }) => [id, copy(own)]).filter(([, own]) => Object.keys(own).length)),
    });
    return {
      highlights: [...originalHighlights[pkg.id]],
      kitchen: {
        on: true,
        ask: ask('kitchen'),
        layouts: pick(all('layouts')),
        finishes: packageFinishes(),
        boards: pick(boards.kitchen),
        hardware: { list: all('hardware'), qty: {} },
      },
      wardrobe: {
        on: true,
        ask: ask('wardrobe'),
        widths: pick(all('widths'), usual('widths')),
        heights: pick(all('heights'), usual('heights')),
        doors: pick(all('doors')),
        finishes: packageFinishes(),
        boards: pick(boards.wardrobe),
        hardware: { list: [], qty: {} },
      },
      ceiling: {
        on: true,
        ask: ask('ceiling'),
        designs: pick(ceilings),
        materials: pick([]),
        hardware: { list: [], qty: {} },
      },
    };
  }
  const originalHighlights = Object.fromEntries(D.packages.map((pkg) => [pkg.id, [...pkg.highlights]]));

  /* An added item starts from these, so no screen meets a missing text */
  const BLANK = {
    layouts: {},
    finishes: { label: '', tier: '', image: '', alt: '', proTip: '', looksTitle: 'Look', looks: [], allowedCores: original.boards.map((b) => b.id) },
    boards: { label: '', tier: '', image: '', alt: '', desc: '', proTip: '', multiplier: 1 },
    hardware: { label: '', note: '', parts: Object.keys(STEPS) },
    widths: { label: '', note: '' },
    heights: { label: '', note: '' },
    doors: { label: '', image: '', alt: '', desc: '', tip: '', multiplier: 1 },
    designs: { label: '', image: '', alt: '', desc: '' },
    materials: { label: '', image: '', alt: '', desc: '', multiplier: 1 },
  };

  /* The whole plan: data.js with the admin's saved changes on top */
  function merge(saved) {
    const changes = saved || {};
    const plan = { rules: { ...originalRules, ...changes.rules }, items: {}, packages: {} };
    Object.keys(KINDS).forEach((kind) => {
      const edits = (changes.items && changes.items[kind]) || [];
      const known = original[kind].map((item) => ({ ...copy(item), ...copy(edits.find((e) => e.id === item.id) || {}) }));
      const added = edits.filter((e) => !known.some((item) => item.id === e.id)).map((e) => ({ ...copy(BLANK[kind]), ...copy(e), added: true }));
      plan.items[kind] = [...known, ...added];
    });
    const rawExtrasList = Array.isArray(changes.extraCategories) ? changes.extraCategories : [];
    const seenCat = new Set();
    plan.extraCategories = rawExtrasList
      .filter((cat) => {
        if (!cat || typeof cat !== 'object' || typeof cat.id !== 'string') return false;
        const id = cat.id.trim().toLowerCase();
        if (!SLUG_RE.test(id) || RESERVED_IDS.includes(id) || seenCat.has(id)) return false;
        seenCat.add(id);
        return true;
      })
      .map((cat) => {
        const cloned = copy(cat);
        cloned.id = cloned.id.trim().toLowerCase();
        cloned.steps = Array.isArray(cloned.steps) ? cloned.steps : [];
        cloned.measure = cloned.measure || { model: 'area_sqft' };
        return cloned;
      });
    D.packages.forEach((pkg) => {
      const base = originalSetup(pkg);
      const mine = (changes.packages && changes.packages[pkg.id]) || {};
      const setup = { highlights: mine.highlights && mine.highlights.length ? [...mine.highlights] : base.highlights };
      Object.keys(STEPS).forEach((part) => {
        const saves = copy(mine[part] || {});
        setup[part] = { ...base[part], ...saves, ask: { ...base[part].ask, ...saves.ask } };
        kindsOf(part).forEach((kind) => {
          const choice = setup[part][kind];
          choice.list = choice.list.filter((id) => find(plan, kind, id));
          if (kind === 'hardware') choice.qty = choice.qty || {};
          else if (!choice.list.includes(choice.start)) choice.start = choice.list[0] || '';
          if (kind === 'finishes') choice.own = choice.own || {};
        });
      });
      const rawPkgExtras = mine.extras && typeof mine.extras === 'object' ? mine.extras : {};
      setup.extras = {};
      plan.extraCategories.forEach((cat) => {
        setup.extras[cat.id] = normalizeExtraSetup(cat, rawPkgExtras[cat.id], pkg.id);
      });
      plan.packages[pkg.id] = setup;
    });
    return plan;
  }

  const find = (plan, kind, id) => plan.items[kind].find((item) => item.id === id);

  /* The items a package offers, with any wording of its own */
  function offered(plan, pkgId, part, kind) {
    const choice = plan.packages[pkgId][part][kind];
    return choice.list.map((id) => ({ ...find(plan, kind, id), ...((choice.own && choice.own[id]) || {}) }));
  }

  /* The offered boards that can carry a finish. Never empty while the package offers a board. */
  function boardsFor(plan, pkgId, part, finish) {
    const boards = offered(plan, pkgId, part, 'boards');
    const fitting = finish ? boards.filter((b) => finish.allowedCores.includes(b.id)) : boards;
    return fitting.length ? fitting : boards;
  }

  /* Is this question shown? One with a single answer is skipped, and that answer is used. */
  function asks(plan, pkgId, part, stepId, finish) {
    const setup = plan.packages[pkgId][part];
    if (!setup.on || !setup.ask[stepId]) return false;
    if (stepId === 'hardware') return setup.hardware.list.length > 0;
    if (stepId === 'layout') return setup.layouts.list.length > 1;
    if (stepId === 'doors') return setup.doors.list.length > 1;
    if (stepId === 'material') return setup.materials.list.length > 1;
    if (stepId === 'board') {
      const finishes = finish ? [finish] : offered(plan, pkgId, part, 'finishes');
      return finishes.some((f) => boardsFor(plan, pkgId, part, f).length > 1);
    }
    return true;
  }

  /* What must be put right before a plan can be saved */
  const NEEDS = {
    layouts: 'a layout', finishes: 'a finish', boards: 'a board', widths: 'a width', heights: 'a height', doors: 'a door type', designs: 'a ceiling design',
  };
  function problems(plan) {
    const found = [];
    const extras = extrasList(plan);
    const seenIds = new Set();
    extras.forEach((cat) => {
      if (!cat || typeof cat.id !== 'string' || !SLUG_RE.test(cat.id) || RESERVED_IDS.includes(cat.id)) {
        found.push({ pkgId: '', part: (cat && cat.id) || '', text: `Invalid or reserved category id "${(cat && cat.id) || ''}".` });
      } else if (seenIds.has(cat.id)) {
        found.push({ pkgId: '', part: cat.id, text: `Duplicate category id "${cat.id}".` });
      } else {
        seenIds.add(cat.id);
      }
    });
    D.packages.forEach((pkg) => {
      const setup = plan.packages[pkg.id];
      const add = (part, text) => found.push({ pkgId: pkg.id, part, text: `${pkg.name}: ${text}` });
      const parts = Object.keys(STEPS).filter((part) => setup[part].on);
      const activeExtras = extras.filter((cat) => setup.extras && setup.extras[cat.id] && setup.extras[cat.id].on);
      if (!parts.length && !activeExtras.length) {
        add('kitchen', 'turn on at least one quote (kitchen, wardrobe, false ceiling or an added category).');
      }
      parts.forEach((part) => {
        const title = C.parts.find((p) => p.id === part).title;
        kindsOf(part)
          .filter((kind) => !OPTIONAL.includes(kind) && !setup[part][kind].list.length)
          .forEach((kind) => add(part, `${title} needs ${NEEDS[kind]}. Tick at least one.`));
        if (part === 'ceiling' || !setup[part].boards.list.length) return;
        setup[part].finishes.list.forEach((id) => {
          const finish = find(plan, 'finishes', id);
          if (!finish.allowedCores.some((board) => setup[part].boards.list.includes(board))) {
            add(part, `none of the ticked ${title.toLowerCase()} boards can be used with ${finish.label}. Tick another board, or untick ${finish.label}.`);
          }
        });
      });
      activeExtras.forEach((cat) => {
        const catSetup = setup.extras[cat.id];
        (cat.steps || []).forEach((step) => {
          if (!step || step.type === 'size') return;
          const isRequired = step.required === true || (step.required === undefined && step.type !== 'multi' && step.type !== 'material');
          if (!isRequired) return;
          const choice = (catSetup.choices && catSetup.choices[step.id]) || {};
          const items = Array.isArray(step.items) ? step.items : [];
          const valid = (Array.isArray(choice.list) ? choice.list : []).filter((id) => items.some((item) => item.id === id));
          if (!valid.length) {
            add(cat.id, `${cat.title || cat.id} needs at least one ${(step.label || step.id).toLowerCase()} option. Tick at least one.`);
          }
        });
      });
    });
    return found;
  }

  /* What is stored: only the wording that differs from data.js, every added item, and the package choices */
  function pack(plan) {
    const items = {};
    Object.keys(KINDS).forEach((kind) => {
      items[kind] = plan.items[kind]
        .map((item) => {
          if (item.added) return Object.fromEntries(Object.entries(item).filter(([key]) => key !== 'added'));
          const before = original[kind].find((o) => o.id === item.id);
          return { id: item.id, ...Object.fromEntries(Object.entries(item).filter(([key, value]) => !same(value, before[key]))) };
        })
        .filter((item) => Object.keys(item).length > 1);
    });
    const extras = extrasList(plan);
    const packages = {};
    Object.keys(plan.packages).forEach((pkgId) => {
      const { extras: pkgExtras, ...builtinPkg } = plan.packages[pkgId];
      if (extras.length) {
        const packedExtras = {};
        extras.forEach((cat) => {
          packedExtras[cat.id] = pkgExtras && pkgExtras[cat.id]
            ? normalizeExtraSetup(cat, pkgExtras[cat.id], pkgId)
            : extraSetup(cat, pkgId);
        });
        packages[pkgId] = { ...builtinPkg, extras: packedExtras };
      } else {
        packages[pkgId] = builtinPkg;
      }
    });
    const out = { rules: plan.rules, items, packages };
    if (extras.length) out.extraCategories = extras;
    return copy(out);
  }

  const api = {
    KINDS: Object.keys(KINDS),
    STEPS,
    OPTIONAL,
    HARDWARE_MAX,
    RESERVED_IDS,
    blank: (kind) => copy(BLANK[kind]),
    merge, find, offered, boardsFor, asks, problems, pack,
    allParts, isExtra, extraOf, extraSetup, addExtra, removeExtra, offeredExtra, asksExtra,
    current: null,
    /* Use a saved plan (or null for the original one) everywhere on this page */
    apply(saved) {
      const plan = merge(saved);
      Object.entries(KINDS).forEach(([kind, [home, key]]) => (home[key] = plan.items[kind]));
      C.wardrobesRequiredFrom = plan.rules.wardrobesRequiredFrom;
      D.packages.forEach((pkg) => (pkg.highlights = [...plan.packages[pkg.id].highlights]));
      api.current = plan;
      return plan;
    },
  };
  api.apply(null);
  window.AAYREK_PLAN = api;
})();
