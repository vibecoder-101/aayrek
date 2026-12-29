/* ==========================================================================
   AAYREK INTERIORS — "Download as PDF" on the estimate screen
   Builds a paginated A4 summary of the quote. The PDF library loads only when the button is pressed.
   ========================================================================== */
(function () {
  'use strict';

  const LIBRARY = {
    src: '/scripts/vendor/jspdf-4.2.1.umd.min.js',
    integrity: 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3',
  };
  const NAVY = [11, 31, 59];
  const GOLD = [219, 182, 106];
  const INK = [31, 31, 31];
  const SLATE = [107, 114, 128];
  const PAGE = 210; // A4 width in mm
  const LEFT = 18;
  const RIGHT = PAGE - 18;

  let loading = null;
  function loadLibrary() {
    if (window.jspdf) return Promise.resolve();
    loading =
      loading ||
      new Promise((resolve, reject) => {
        const script = document.createElement('script');
        Object.assign(script, { ...LIBRARY, crossOrigin: 'anonymous', onload: resolve });
        script.onerror = () => {
          loading = null; // allow another try
          script.remove();
          reject(new Error('The PDF library could not be loaded.'));
        };
        document.head.append(script);
      });
    return loading;
  }

  /* The built-in PDF fonts have no rupee sign or long dash */
  const plain = (text) => String(text ?? '').replace(/₹/g, 'Rs. ').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

  function build(rec, { home, rooms }) {
    const brand = window.AAYREK_DATA.brand;
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    let y = 0;

    const style = (size, color, weight = 'normal') => {
      doc.setFont('helvetica', weight);
      doc.setFontSize(size);
      doc.setTextColor(...color);
    };
    const line = (color = [214, 210, 202]) => {
      doc.setDrawColor(...color);
      doc.setLineWidth(0.2);
      doc.line(LEFT, y, RIGHT, y);
    };

    /* Text in scripts the built-in fonts do not cover (Telugu, Hindi) is drawn as a small image */
    const write = (text, x, top) => {
      if (/^[\x20-\x7E\xA0-\xFF\n]*$/.test(text)) {
        doc.text(text, x, top);
        return;
      }
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const font = '48px sans-serif';
      ctx.font = font;
      canvas.width = Math.ceil(ctx.measureText(text).width) + 4;
      canvas.height = 72;
      ctx.font = font;
      ctx.fillStyle = '#1f1f1f';
      ctx.fillText(text, 0, 52);
      const scale = (10 * 0.3528) / 48; // match 10 pt text
      const width = Math.min(canvas.width * scale, RIGHT - x);
      doc.addImage(canvas.toDataURL('image/png'), 'PNG', x, top - 52 * scale, width, canvas.height * scale);
    };

    const header = () => {
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, PAGE, 29, 'F');
      style(18, [247, 243, 235], 'bold');
      doc.text('AAYREK', LEFT, 17, { charSpace: 1.4 });
      style(12, [255, 255, 255], 'bold');
      doc.text(rec.sample ? 'Sample estimate' : 'Your interior estimate', RIGHT, 13, { align: 'right' });
      style(9, GOLD);
      doc.text(plain(`${rec.quoteId}   /   ${rec.dateLabel}`), RIGHT, 20, { align: 'right' });
      y = 36;
    };
    const ensureSpace = height => {
      if (y <= 262 && y + height <= 268) return;
      doc.addPage();
      header();
    };
    const heading = text => {
      ensureSpace(24);
      y += 5;
      style(12, NAVY, 'bold');
      doc.text(text, LEFT, y);
      y += 3;
      line(GOLD);
      y += 6;
    };
    const row = (label, value) => {
      if (!value) return;
      style(10, INK);
      const lines = doc.splitTextToSize(plain(value), RIGHT - LEFT - 42);
      ensureSpace(Math.min(210, Math.max(8, lines.length * 4.8)));
      style(10, SLATE);
      doc.text(plain(label), LEFT, y);
      for (const part of lines) {
        ensureSpace(5);
        style(10, INK);
        write(part, LEFT + 42, y);
        y += 4.8;
      }
      y += 1.5;
    };
    header();
    heading(rec.sample ? 'Project preview' : 'Project details');
    row('Name', rec.name);
    row('Phone', rec.phone);
    row('Email', rec.email);
    row('City', rec.city);
    row('Package', rec.packageName);

    // Use the exact endpoints shown on screen, including the fee once on each side.
    const amount = n => plain(window.AAYREK_QUOTE.money(n));
    const prices = (title, low, high, isLight = false) => {
      const safeTitle = plain(title);
      const titleLines = doc.splitTextToSize(safeTitle, 76);
      const rowHeight = Math.max(9, titleLines.length * 4.6 + 4);
      if (!isLight) ensureSpace(rowHeight);
      if (titleLines.length === 1 && !isLight) {
        write(safeTitle, LEFT + 3, y);
      } else {
        titleLines.forEach((lineText, idx) => {
          if (isLight) doc.text(lineText, LEFT + 3, y + idx * 4.6);
          else write(lineText, LEFT + 3, y + idx * 4.6);
        });
      }
      doc.text(low, 134, y, {align: 'right'});
      doc.text(high, RIGHT - 3, y, {align: 'right'});
      y += rowHeight;
    };
    heading('Estimated prices');
    style(9, SLATE, 'bold');
    prices('Work', 'Low', 'High');
    style(10, INK);
    rec.parts.forEach(part => {
      style(10, INK);
      prices(part.title, amount(part.rangeLow), amount(part.rangeHigh));
    });
    if (rec.handlingFee) {
      const fLow = rec.handlingFeeLow ?? rec.handlingFee;
      const fHigh = rec.handlingFeeHigh ?? rec.handlingFee;
      style(10, INK);
      prices(`Handling fee (${rec.handlingFeePct || 0}%)`, amount(fLow), amount(fHigh));
    }
    ensureSpace(18);
    doc.setFillColor(...NAVY);
    doc.rect(LEFT, y - 5, RIGHT - LEFT, 12, 'F');
    style(10, [255,255,255], 'bold');
    y += 2;
    prices('Total', amount(rec.estimateLow), amount(rec.estimateHigh), true);
    style(9, SLATE);
    const cityPct = Number(((rec.cityFactor - 1) * 100).toFixed(2));
    const adjustments = [
      cityPct ? `City adjustment ${cityPct > 0 ? '+' : ''}${cityPct}%` : '',
      rec.discountPct ? `${rec.discountPct}% discount on work` : '',
      rec.gstPct ? `${rec.gstPct}% GST included` : 'No GST added',
      rec.handlingFee ? `${rec.handlingFeePct}% handling fee on total incl. GST` : '',
    ].filter(Boolean);
    const notes = doc.splitTextToSize(adjustments.join('   |   '), RIGHT - LEFT);
    ensureSpace(notes.length * 4.8 + 10);
    doc.text(notes, LEFT, y);
    y += notes.length * 4.8;
    doc.text(rec.sample ? 'For review only. This sample does not publish prices or create a lead.'
      : 'We confirm the final price after a site visit.', LEFT, y);
    y += 4;
    heading('Project scope');
    row('Home', home);
    row('Rooms', rooms);
    rec.parts.forEach(part => row(part.title, part.text));

    const pages = doc.getNumberOfPages();
    for (let page = 1; page <= pages; page++) {
      doc.setPage(page);
      y = 277;
      line(GOLD);
      style(9, INK);
      doc.text(`${brand.phoneDisplay}   |   ${brand.email}`, LEFT, 283);
      style(8, SLATE);
      doc.text(brand.address, LEFT, 288);
      doc.text(`${page} / ${pages}`, RIGHT, 285, {align: 'right'});
    }

    doc.setProperties({ title: `AAYREK Interiors estimate ${rec.quoteId}`, author: brand.name });
    return doc;
  }

  window.AAYREK_PDF = {
    async download(record, labels) {
      await loadLibrary();
      await build(record, labels).save(`AAYREK-estimate-${record.quoteId}.pdf`, { returnPromise: true });
    },
  };
})();
