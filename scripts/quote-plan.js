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

  const copy = (value) => JSON.parse(JSON.stringify(value));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const kindsOf = (part) => STEPS[part].flatMap((step) => step.kinds);
  const original = Object.fromEntries(Object.entries(KINDS).map(([kind, [home, key]]) => [kind, copy(home[key])]));
  const originalRules = { wardrobesRequiredFrom: C.wardrobesRequiredFrom };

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
    D.packages.forEach((pkg) => {
      const setup = plan.packages[pkg.id];
      const add = (part, text) => found.push({ pkgId: pkg.id, part, text: `${pkg.name}: ${text}` });
      const parts = Object.keys(STEPS).filter((part) => setup[part].on);
      if (!parts.length) add('kitchen', 'turn on at least one quote (kitchen, wardrobe or false ceiling).');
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
    return copy({ rules: plan.rules, items, packages: plan.packages });
  }

  const api = {
    KINDS: Object.keys(KINDS),
    STEPS,
    OPTIONAL,
    HARDWARE_MAX,
    blank: (kind) => copy(BLANK[kind]),
    merge, find, offered, boardsFor, asks, problems, pack,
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
