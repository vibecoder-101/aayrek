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

  window.AAYREK_QUOTE = {
    calculate,
    kitchen: (count, feet, rate, factor, hardware) => count * (feet * rate * factor + hardware),
    wardrobe: (count, area, width, rate, door, board, hardware) =>
      count * (area * (width / 6) * rate * door * board + hardware),
    ceiling: (area, rate, material = 1, hardware = 0) => area * rate * material + hardware,
    money, estimate, range,
  };
})();
