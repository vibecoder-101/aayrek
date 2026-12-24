/* ==========================================================================
   AAYREK INTERIORS — "Download as PDF" on the estimate screen
   Builds a one-page A4 summary of the quote. The PDF library loads only when the button is pressed.
   ========================================================================== */
(function () {
  'use strict';

  const LIBRARY = {
    src: 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js',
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
  const plain = (text) => String(text).replace(/₹/g, 'Rs. ').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  const rupees = (amount) => `Rs. ${Math.round(amount).toLocaleString('en-IN')}`;

  function build(rec, { rooms, wardrobes }) {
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

    const heading = (text) => {
      y += 9;
      style(12, NAVY, 'bold');
      doc.text(text, LEFT, y);
      y += 3;
      line(GOLD);
      y += 6.5;
    };
    const row = (label, value) => {
      if (!value) return;
      style(10, SLATE);
      doc.text(plain(label), LEFT, y);
      style(10, INK);
      const lines = doc.splitTextToSize(plain(value), RIGHT - LEFT - 48);
      lines.forEach((part, i) => write(part, LEFT + 48, y + i * 4.8));
      y += lines.length * 4.8 + 1.8;
    };
    const price = (label, amount) => {
      style(10, INK);
      const lines = doc.splitTextToSize(plain(label), 122);
      doc.text(lines, LEFT, y);
      doc.text(plain(amount), RIGHT, y, { align: 'right' });
      y += (lines.length - 1) * 4.8 + 3;
      line();
      y += 6;
    };

    /* Top band */
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, PAGE, 34, 'F');
    style(19, [247, 243, 235], 'bold');
    doc.text('AAYREK', LEFT, 17, { charSpace: 1.6 });
    style(9.5, GOLD);
    doc.text('Interiors', LEFT, 24);
    style(12, [247, 243, 235], 'bold');
    doc.text('Your interior estimate', RIGHT, 16, { align: 'right' });
    style(9.5, [214, 208, 196]);
    doc.text(`${rec.quoteId}  |  ${plain(rec.dateLabel)}`, RIGHT, 23, { align: 'right' });
    y = 37;

    heading('Your details');
    row('Name', rec.name);
    row('Phone', rec.phone);
    row('Email', rec.email);
    row('City', rec.city);

    heading('Your choices');
    row('Home', `${rec.bhkLabel}, about ${rec.sizeSqft.toLocaleString('en-IN')} sq ft`);
    row('Rooms', rooms);
    row('Package', rec.packageName);
    if (rec.wardrobeCount > 0) {
      row('Wardrobes', String(rec.wardrobeCount));
      row('Height', rec.wardrobeHeight);
      row('Doors', rec.wardrobeType);
      row('Outside finish', rec.finishLabel);
      row('Board inside', rec.coreLabel);
      rec.specs.forEach(([label, value]) => row(label, value));
    } else {
      row('Wardrobes', 'None');
    }

    heading('Estimate');
    price(`Rooms (Living ${rec.rooms.living}, Bed ${rec.rooms.bedroom}, Bath ${rec.rooms.bathroom}, Dining ${rec.rooms.dining})`, rupees(rec.homeRoomsCost));
    price(`Modular kitchen (${rec.rooms.kitchen})`, rupees(rec.kitchenCost));
    if (rec.wardrobeCount > 0) price(wardrobes, rupees(rec.wardrobeCost));

    doc.setFillColor(247, 243, 235);
    doc.rect(LEFT, y - 3, RIGHT - LEFT, 15, 'F');
    style(11, NAVY, 'bold');
    doc.text('Estimated total', LEFT + 5, y + 6);
    style(14, NAVY, 'bold');
    doc.text(plain(rec.estimateRange), RIGHT - 5, y + 6.4, { align: 'right' });
    y += 19;

    style(9, SLATE);
    const extras = rec.specs.some(([label]) => label !== rec.looksTitle) ? ' Handles and accessories are not included; we price them in your final quote.' : '';
    doc.text(doc.splitTextToSize(`This is an estimate, not a final price. We confirm the final price after a site visit.${extras}`, RIGHT - LEFT), LEFT, y);

    /* Bottom contact line */
    y = 279;
    line(GOLD);
    style(9, INK);
    doc.text(`${brand.phoneDisplay}   |   ${brand.email}`, LEFT, 285);
    doc.text(brand.address, RIGHT, 285, { align: 'right' });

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
