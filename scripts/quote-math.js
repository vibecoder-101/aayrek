/* Shared by the public calculator and admin quote preview. */
(function () {
  'use strict';

  const money = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const range = (low, high) => (Math.round(low) === Math.round(high) ? money(low) : `${money(low)} – ${money(high)}`);

  // Keep the issued amounts together. Neither PDF export nor sharing fetches fresh rates.
  function estimate(result, rules, cityFactor) {
    const { parts, fee, feeLow = fee, feeHigh = fee, handlingFeePct = 0, totalLow, totalHigh } = result;
    return {
      parts: parts.map(part => ({ ...part, range: range(part.rangeLow, part.rangeHigh) })),
      handlingFee: fee,
      handlingFeeLow: feeLow,
      handlingFeeHigh: feeHigh,
      handlingFeePct,
      discountPct: rules.discountPct,
      gstPct: rules.gstPct,
      cityFactor,
      estimateLow: totalLow,
      estimateHigh: totalHigh,
      estimateRange: parts.length ? range(totalLow, totalHigh) : '',
    };
  }

  // Handling fee is a percentage of overall billing including GST.
  function calculate(items, rules, cityFactor) {
    const discount = 1 - rules.discountPct / 100;
    const tax = 1 + rules.gstPct / 100;
    const feePct = Math.max(0, Number(rules.handlingFeePct || 0));
    const round = n => Math.round(n / rules.roundStep) * rules.roundStep;
    const parts = items.map(item => {
      const cost = Math.round(item.cost * cityFactor * discount * tax);
      return {
        ...item, base: item.cost, cost,
        rangeLow: round(cost * rules.rangeLowFactor),
        rangeHigh: round(cost * rules.rangeHighFactor),
      };
    });
    const sumExact = parts.reduce((sum, part) => sum + part.cost, 0);
    const sumLow = parts.reduce((sum, part) => sum + part.rangeLow, 0);
    const sumHigh = parts.reduce((sum, part) => sum + part.rangeHigh, 0);
    const fee = parts.length ? Math.round(sumExact * feePct / 100) : 0;
    const feeLow = parts.length ? Math.round(sumLow * feePct / 100) : 0;
    const feeHigh = parts.length ? Math.round(sumHigh * feePct / 100) : 0;
    return {
      parts,
      fee,
      feeLow,
      feeHigh,
      handlingFeePct: feePct,
      totalLow: sumLow + feeLow,
      totalHigh: sumHigh + feeHigh,
      exactGrand: sumExact + fee,
    };
  }

  const num = (v, fb = 0) => {
    if (v === undefined || v === null || v === '') return fb;
    const n = Number(v);
    return Number.isFinite(n) ? n : fb;
  };
  const fmtNum = n => Number(Number(n).toFixed(2)).toLocaleString('en-IN');

  function dynamic({ measureUnits = 1, count = 1, baseRate = 0, pkgFactor = 1, multiplier = 1, unitAddons = 0, flatAddons = 0 } = {}) {
    return (
      Math.max(0, num(count, 1)) *
      (Math.max(0, num(measureUnits, 1)) *
        (Math.max(0, num(baseRate, 0)) * num(pkgFactor, 1) * num(multiplier, 1) + num(unitAddons, 0)) +
        num(flatAddons, 0))
    );
  }

  function computeExtraPart(cat, pkgSetup, pricingSlice, answer, pkgFactor) {
    if (!cat) {
      return { cost: 0, measureUnits: 0, count: 0, effectiveRate: 0, multiplier: 1, unitAddons: 0, flatAddons: 0, rows: [], text: '' };
    }
    const measure = cat.measure || {};
    const model = measure.model || 'area_sqft';
    const dp = cat.defaultPricing || {};
    const ps = pricingSlice || {};
    const ans = answer || {};
    const setup = pkgSetup || {};
    const choices = setup.choices || {};
    const picks = ans.picks || {};
    const looks = ans.looks || {};
    const multi = ans.multi || {};
    const factor = num(pkgFactor, 1);

    const priceOf = (stepId, itemId) => {
      const savedStep = ps.stepPrices && ps.stepPrices[stepId];
      if (savedStep && savedStep[itemId] !== undefined && savedStep[itemId] !== null && savedStep[itemId] !== '' && Number.isFinite(Number(savedStep[itemId]))) {
        return Number(savedStep[itemId]);
      }
      const defStep = dp.stepPrices && dp.stepPrices[stepId];
      if (defStep && defStep[itemId] !== undefined && defStep[itemId] !== null && defStep[itemId] !== '' && Number.isFinite(Number(defStep[itemId]))) {
        return Number(defStep[itemId]);
      }
      return undefined;
    };

    const unitLabel = measure.unitLabel || (model === 'area_sqft' ? 'sq ft' : model === 'linear_ft' ? 'ft' : 'unit');
    let measureUnits = 1;
    let count = 1;
    let sizeLabel = '';

    if (model === 'area_sqft') {
      if (Array.isArray(ans.rooms) && ans.rooms.length) {
        measureUnits = ans.rooms.reduce((sum, r) => {
          if (r && r.a !== undefined && r.b !== undefined) {
            return sum + Math.max(0, num(r.a, 0)) * Math.max(0, num(r.b, 0));
          }
          return sum + Math.max(0, num(r && r.area, 0));
        }, 0);
        sizeLabel = `${ans.rooms.length} ${ans.rooms.length === 1 ? 'room' : 'rooms'} (${fmtNum(measureUnits)} ${unitLabel})`;
      } else {
        const a = Math.max(0, num(ans.a, measure.defaultA ?? 0));
        const b = Math.max(0, num(ans.b, measure.defaultB ?? 0));
        measureUnits = a * b;
        sizeLabel = `${fmtNum(a)} × ${fmtNum(b)} ft (${fmtNum(measureUnits)} ${unitLabel})`;
      }
      count = Math.max(0, num(ans.count, measure.defaultCount ?? 1));
    } else if (model === 'linear_ft') {
      measureUnits = Math.max(0, num(ans.len, measure.defaultQty ?? 0));
      count = Math.max(0, num(ans.count, measure.defaultCount ?? 1));
      sizeLabel = `${fmtNum(measureUnits)} ${unitLabel}`;
    } else if (model === 'unit_count') {
      measureUnits = Math.max(0, num(ans.qty, measure.defaultQty ?? 1));
      count = 1;
      sizeLabel = `${fmtNum(measureUnits)} ${measure.qtyLabel || unitLabel}`;
    } else {
      measureUnits = 1;
      count = Math.max(0, num(ans.count, measure.defaultCount ?? 1));
      sizeLabel = count > 1 ? `${fmtNum(count)} units` : '';
    }

    const rows = [];
    const textParts = [];
    if (sizeLabel) {
      if (model === 'style_only') {
        rows.push(['Quantity', sizeLabel]);
        textParts.push(sizeLabel);
      } else {
        rows.push(['Measurements', sizeLabel]);
        if (count > 1 && model !== 'unit_count') {
          rows.push(['Quantity', fmtNum(count)]);
          textParts.push(`${fmtNum(count)} × ${sizeLabel}`);
        } else {
          textParts.push(sizeLabel);
        }
      }
    }

    let effectiveRate = Math.max(0, num(ps.baseRate !== undefined ? ps.baseRate : dp.baseRate, 0));
    let multiplier = 1;
    let unitAddons = 0;
    let flatAddons = 0;

    (cat.steps || []).forEach(step => {
      if (!step || step.type === 'size') return;
      const items = Array.isArray(step.items) ? step.items : [];
      const hasChoice = Object.prototype.hasOwnProperty.call(choices, step.id);
      const stepChoice = hasChoice ? choices[step.id] : null;
      const offeredIds = stepChoice && Array.isArray(stepChoice.list) ? stepChoice.list : null;
      const mode = step.pricingMode || 'none';
      const stepLabel = step.label || step.id;

      if (step.type === 'multi') {
        const qtyMap = multi[step.id] !== undefined ? (multi[step.id] || {}) : ((stepChoice && stepChoice.qty) || {});
        const maxQty = Math.max(1, num(step.maxQty, 100));
        const pickedLabels = [];
        Object.entries(qtyMap).forEach(([itemId, rawQty]) => {
          const item = items.find(i => i.id === itemId);
          if (!item) return;
          if (offeredIds && !offeredIds.includes(itemId)) return;
          const q = Math.min(maxQty, Math.max(0, Math.floor(num(rawQty, 0))));
          if (q <= 0) return;
          const p = priceOf(step.id, itemId);
          if (mode === 'addon_per_unit') unitAddons += q * (p !== undefined ? Math.max(0, p) : 0);
          else if (mode === 'addon_flat') flatAddons += q * (p !== undefined ? Math.max(0, p) : 0);
          else if (mode === 'multiplier' && p !== undefined && p > 0) multiplier *= p;
          pickedLabels.push(q > 1 ? `${item.label} × ${q}` : item.label);
        });
        if (pickedLabels.length) {
          const val = pickedLabels.join(', ');
          rows.push([stepLabel, val]);
          textParts.push(`${stepLabel}: ${val}`);
        } else if (setup.on && setup.ask && setup.ask[step.id] && offeredIds && offeredIds.length) {
          rows.push([stepLabel, 'To decide later']);
        }
        return;
      }

      const isAllowed = id => Boolean(id) && items.some(i => i.id === id) && (!offeredIds || offeredIds.includes(id));
      let pickedId = '';
      if (isAllowed(picks[step.id])) pickedId = picks[step.id];
      else if (stepChoice && isAllowed(stepChoice.start)) pickedId = stepChoice.start;
      else if (offeredIds) pickedId = offeredIds.find(isAllowed) || '';
      else pickedId = (items[0] && items[0].id) || '';

      const item = items.find(i => i.id === pickedId);
      if (!item) return;

      const p = priceOf(step.id, item.id);
      if (mode === 'rate') {
        if (p !== undefined && p > 0) effectiveRate = p;
      } else if (mode === 'multiplier') {
        multiplier *= p !== undefined && p > 0 ? p : 1;
      } else if (mode === 'addon_per_unit') {
        unitAddons += p !== undefined ? Math.max(0, p) : 0;
      } else if (mode === 'addon_flat') {
        flatAddons += p !== undefined ? Math.max(0, p) : 0;
      }

      const look = looks[step.id] ? String(looks[step.id]) : '';
      rows.push([stepLabel, item.label]);
      if (look) rows.push([item.looksTitle || 'Look', look]);
      textParts.push(look ? `${item.label} (${look})` : item.label);
    });

    const cost = dynamic({
      measureUnits,
      count,
      baseRate: effectiveRate,
      pkgFactor: factor,
      multiplier,
      unitAddons,
      flatAddons,
    });

    return {
      cost,
      measureUnits,
      count,
      effectiveRate,
      multiplier,
      unitAddons,
      flatAddons,
      rows,
      text: textParts.join('. '),
    };
  }

  window.AAYREK_QUOTE = {
    calculate,
    kitchen: (count, feet, rate, factor, hardware) => count * (feet * rate * factor + hardware),
    wardrobe: (count, area, width, rate, door, board, hardware) =>
      count * (area * (width / 6) * rate * door * board + hardware),
    ceiling: (area, rate, material = 1, hardware = 0) => area * rate * material + hardware,
    dynamic,
    computeExtraPart,
    money, estimate, range,
  };
})();
