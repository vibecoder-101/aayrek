/* Shared by the public calculator and admin quote preview. */
(function () {
  'use strict';

  const money = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const range = (low, high) => `${money(low)} – ${money(high)}`;

  // Keep the issued amounts together. Neither PDF export nor sharing fetches fresh rates.
  function estimate(result, rules, cityFactor) {
    const { parts, fee, totalLow, totalHigh } = result;
    return {
      parts: parts.map(part => ({ ...part, range: range(part.rangeLow, part.rangeHigh) })),
      designFee: fee, discountPct: rules.discountPct, gstPct: rules.gstPct, cityFactor,
      estimateLow: totalLow, estimateHigh: totalHigh,
      estimateRange: parts.length ? range(totalLow, totalHigh) : '',
    };
  }

  function calculate(items, rules, cityFactor) {
    const discount = 1 - rules.discountPct / 100;
    const tax = 1 + rules.gstPct / 100;
    const round = n => Math.round(n / rules.roundStep) * rules.roundStep;
    const parts = items.map(item => {
      const cost = Math.round(item.cost * cityFactor * discount * tax);
      return {
        ...item, base: item.cost, cost,
        rangeLow: round(cost * rules.rangeLowFactor),
        rangeHigh: round(cost * rules.rangeHighFactor),
      };
    });
    const fee = parts.length ? Math.round(rules.designFee * tax) : 0;
    const total = key => parts.reduce((sum, part) => sum + part[key], fee);
    return { parts, fee, totalLow: total('rangeLow'), totalHigh: total('rangeHigh'), exactGrand: total('cost') };
  }

  window.AAYREK_QUOTE = {
    calculate,
    kitchen: (count, feet, rate, factor, hardware) => count * (feet * rate * factor + hardware),
    wardrobe: (count, area, width, rate, door, board, hardware) =>
      count * (area * (width / 6) * rate * door * board + hardware),
    ceiling: (area, rate) => area * rate,
    money, estimate, range,
  };
})();
