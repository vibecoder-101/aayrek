/* ==========================================================================
   AAYREK INTERIORS — Modular Kitchens & Wardrobes Interactive Content
   All material, finish, hardware, surface, and brand details sourced directly
   from assets/Document/int.pdf.
   ========================================================================== */
(function () {
  'use strict';

  const qs = (s, c = document) => c.querySelector(s);
  const qsa = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* 1. Kitchen Layout Diagrams (pure minimal SVG top-down plans) */
  const LAYOUTS = [
    {
      name: 'L-Shaped Kitchen',
      bestFor: 'Open & mid-size homes',
      desc: 'Two perpendicular walls keep the cooking zone open to living or dining spaces with smooth corner movement.',
      svg: `
        <svg viewBox="0 0 180 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="kw-layout-svg" aria-hidden="true">
          <path d="M24 18 H150 V42 H48 V84 H24 Z" fill="#0B1F3B" fill-opacity="0.1" stroke="#0B1F3B" stroke-width="2"/>
          <rect x="30" y="54" width="12" height="20" fill="#DBB66A"/>
          <circle cx="96" cy="30" r="6" stroke="#0B1F3B" stroke-width="1.5"/>
          <rect x="128" y="24" width="16" height="12" stroke="#0B1F3B" stroke-width="1.5"/>
          <path d="M42 64 L96 36 L128 30" stroke="#DBB66A" stroke-width="1.2" stroke-dasharray="3 3"/>
        </svg>`,
    },
    {
      name: 'U-Shaped Kitchen',
      bestFor: 'Large families & heavy cooking',
      desc: 'Three connected walls maximise continuous counter length, tall pantry storage, and dedicated work zones.',
      svg: `
        <svg viewBox="0 0 180 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="kw-layout-svg" aria-hidden="true">
          <path d="M26 18 H154 V84 H130 V42 H50 V84 H26 Z" fill="#0B1F3B" fill-opacity="0.1" stroke="#0B1F3B" stroke-width="2"/>
          <rect x="32" y="56" width="12" height="18" fill="#DBB66A"/>
          <circle cx="90" cy="30" r="6" stroke="#0B1F3B" stroke-width="1.5"/>
          <rect x="136" y="56" width="12" height="18" stroke="#0B1F3B" stroke-width="1.5"/>
          <path d="M44 64 L90 36 L136 64" stroke="#DBB66A" stroke-width="1.2" stroke-dasharray="3 3"/>
        </svg>`,
    },
    {
      name: 'Parallel Kitchen',
      bestFor: 'Efficient narrow spaces',
      desc: 'Two facing counters separate wet and dry work cleanly — ideal for high-speed everyday Indian cooking.',
      svg: `
        <svg viewBox="0 0 180 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="kw-layout-svg" aria-hidden="true">
          <rect x="24" y="18" width="132" height="22" fill="#0B1F3B" fill-opacity="0.1" stroke="#0B1F3B" stroke-width="2"/>
          <rect x="24" y="64" width="132" height="22" fill="#0B1F3B" fill-opacity="0.1" stroke="#0B1F3B" stroke-width="2"/>
          <rect x="38" y="69" width="22" height="12" fill="#DBB66A"/>
          <circle cx="90" cy="29" r="6" stroke="#0B1F3B" stroke-width="1.5"/>
          <rect x="122" y="23" width="20" height="12" stroke="#0B1F3B" stroke-width="1.5"/>
          <path d="M49 69 L90 35 L122 29" stroke="#DBB66A" stroke-width="1.2" stroke-dasharray="3 3"/>
        </svg>`,
    },
    {
      name: 'Straight Kitchen',
      bestFor: '1 BHK & compact studios',
      desc: 'All modules align neatly along a single wall, leaving the rest of the room open and uncluttered.',
      svg: `
        <svg viewBox="0 0 180 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="kw-layout-svg" aria-hidden="true">
          <rect x="20" y="36" width="140" height="28" fill="#0B1F3B" fill-opacity="0.1" stroke="#0B1F3B" stroke-width="2"/>
          <rect x="30" y="42" width="22" height="16" fill="#DBB66A"/>
          <circle cx="90" cy="50" r="6.5" stroke="#0B1F3B" stroke-width="1.5"/>
          <rect x="128" y="42" width="22" height="16" stroke="#0B1F3B" stroke-width="1.5"/>
          <line x1="52" y1="50" x2="128" y2="50" stroke="#DBB66A" stroke-width="1.2" stroke-dasharray="3 3"/>
        </svg>`,
    },
    {
      name: 'C-Shaped / Peninsular Kitchen',
      bestFor: 'Semi-open dining & breakfast bars',
      desc: 'A connected counter extends out from one wall like an attached island — adding seating, serving space, and extra drawers.',
      svg: `
        <svg viewBox="0 0 180 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="kw-layout-svg" aria-hidden="true">
          <path d="M26 18 H152 V82 H128 V42 H50 V66 H98 V82 H26 Z" fill="#0B1F3B" fill-opacity="0.1" stroke="#0B1F3B" stroke-width="2"/>
          <rect x="64" y="69" width="24" height="9" fill="#DBB66A"/>
          <circle cx="90" cy="30" r="6" stroke="#0B1F3B" stroke-width="1.5"/>
          <rect x="134" y="54" width="12" height="18" stroke="#0B1F3B" stroke-width="1.5"/>
          <path d="M76 69 L90 36 L134 62" stroke="#DBB66A" stroke-width="1.2" stroke-dasharray="3 3"/>
        </svg>`,
    },
    {
      name: 'Island Kitchen',
      bestFor: 'Villas & open-plan residences',
      desc: 'Adds a freestanding central counter for prep, breakfast seating, and effortless hosting.',
      svg: `
        <svg viewBox="0 0 180 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="kw-layout-svg" aria-hidden="true">
          <rect x="24" y="16" width="132" height="22" fill="#0B1F3B" fill-opacity="0.1" stroke="#0B1F3B" stroke-width="2"/>
          <rect x="52" y="56" width="76" height="28" fill="#DBB66A" fill-opacity="0.28" stroke="#0B1F3B" stroke-width="2"/>
          <circle cx="90" cy="27" r="5.5" stroke="#0B1F3B" stroke-width="1.5"/>
          <rect x="126" y="21" width="18" height="12" stroke="#0B1F3B" stroke-width="1.5"/>
          <path d="M90 56 L90 33 L126 27" stroke="#DBB66A" stroke-width="1.2" stroke-dasharray="3 3"/>
        </svg>`,
    },
  ];

  const layoutsEl = qs('#kwLayouts');
  if (layoutsEl) {
    layoutsEl.innerHTML = LAYOUTS.map(
      (l) => `
      <article class="kw-layout-card">
        ${l.svg}
        <h3>${l.name}</h3>
        <p>${l.desc}</p>
        <span class="kw-layout-tag">Best for: ${l.bestFor}</span>
      </article>`
    ).join('');
  }

  /* 2. Material & Hardware Anatomy (100% from assets/Document/int.pdf) */
  const SPEC_TABS = {
    boards: [
      {
        title: 'HDHMR Board',
        badge: 'Confirmed',
        image: 'assets/images/materials/hdhmr.webp',
        desc: 'High-density moisture-resistant engineered board used in kitchen carcass and shutter package specifications.',
      },
      {
        title: 'MDF Board',
        badge: 'Confirmed',
        image: 'assets/images/materials/mdf.webp',
        desc: 'Smooth engineered board used in wardrobe costing and package specifications. Moisture-resistant & fire-retardant variants noted.',
        chips: ['Pre-laminated MDF', 'Moisture-resistant', 'Fire-retardant'],
      },
      {
        title: 'BWP / Marine Plywood',
        image: 'assets/images/materials/bwp-plywood.webp',
        desc: 'Boiling-water-proof grade recommended for wet areas and under-sink kitchen cabinets.',
      },
      {
        title: 'BWR Plywood',
        image: 'assets/images/materials/bwr-plywood.webp',
        desc: 'Boiling-water-resistant plywood widely used for durable kitchen cabinets and general furniture.',
      },
      {
        title: 'MR / Commercial Plywood',
        image: 'assets/images/materials/mr-plywood.webp',
        desc: 'Moisture-resistant grade commonly specified for wardrobes and dry-zone residential furniture.',
      },
      {
        title: 'Other Boards & Cores',
        desc: 'Additional structural board options referenced in our material sheet for doors, curved profiles, and modular builds.',
        chips: ['Calibrated Plywood', 'Flexible Plywood', 'Block Board', 'HDF', 'Particle Board', 'Pre-laminated Particle'],
      },
    ],
    finishes: [
      {
        title: 'Laminates',
        image: 'assets/images/materials/laminate.webp',
        desc: 'Decorative laminate sheets listed in common 0.8 mm, 1.0 mm, 1.25 mm & 1.5 mm catalogue thicknesses.',
        chips: ['SF Standard', 'Anti-fingerprint', 'Exterior-grade', 'Matte', 'High Gloss / HGL', 'Suede', 'Satin', 'Wood grain', 'Fabric / linen', 'Stone / marble', 'Metallic', 'Textured', 'Fluted', 'Concrete', 'Leather'],
      },
      {
        title: 'Acrylic',
        image: 'assets/images/materials/acrylic.webp',
        desc: 'Ultra-smooth modern shutter finish offering sleek reflection or deep anti-fingerprint matte surfaces.',
        chips: ['High gloss', 'Matte', 'Super matte', 'Metallic', 'Anti-fingerprint'],
      },
      {
        title: 'Natural & Reconstituted Veneer',
        image: 'assets/images/materials/veneer.webp',
        desc: 'Real timber veneer sheets finished in matte, gloss, PU, or melamine polish.',
        chips: ['Natural', 'Reconstituted', 'Teak', 'Walnut', 'Oak', 'Smoked', 'Crown cut', 'Quarter cut'],
      },
      {
        title: 'Paint & Polish Coatings',
        image: 'assets/images/materials/paint.webp',
        desc: 'Factory-sprayed liquid coatings for seamless shutters, grooves, and custom furniture.',
        chips: ['PU', 'Duco', 'Melamine polish', 'Matte', 'High gloss', 'Textured', 'Metallic', 'Distressed'],
      },
    ],
    hardware: [
      {
        title: 'Kitchen Accessories',
        desc: 'Ergonomic internal pull-outs and corner systems for clutter-free daily cooking.',
        chips: ['Cutlery baskets', 'Bottle baskets', 'Plate baskets', 'Magic corner', 'Pantry unit', 'Tandem drawers'],
      },
      {
        title: 'Wardrobe Accessories',
        desc: 'Smart internal organisation tailored for sliding and swing bedroom wardrobes.',
        chips: ['Trouser pull-out', 'Tie rack', 'Hanger lift', 'Wardrobe sliding channels'],
      },
      {
        title: 'Hinges & Lift-Up Systems',
        desc: 'Reliable everyday cabinet movement across overhead and base shutters.',
        chips: ['Normal hinges', 'Soft-close hinges', 'Hydraulic hinges', 'Hydraulic lift-up', 'Folding lift-up', 'Bi-fold lift-up'],
      },
      {
        title: 'Drawer Channels, Handles & Locks',
        desc: 'Full hardware suite from clean handleless profiles to secure cabinet locking.',
        chips: ['Telescopic', 'Tandem', 'Slim box', 'Profile handle', 'G-profile', 'Concealed', 'Knob', 'Cabinet locks', 'Digital locks'],
      },
    ],
    surfaces: [
      {
        title: 'Countertops',
        desc: 'Durable kitchen worktops balancing heat resistance, stain protection, and aesthetics.',
        chips: ['Granite', 'Quartz', 'Marble', 'Solid surface', 'Porcelain / sintered stone', 'Compact laminate'],
      },
      {
        title: 'Architectural Glass',
        desc: 'Used across kitchen tall shutters, crockery units, wardrobe doors, and partitions.',
        chips: ['Clear', 'Frosted', 'Toughened', 'Lacquered', 'Tinted', 'Fluted', 'Reeded', 'Back-painted'],
      },
      {
        title: 'Mirrors',
        desc: 'Full-height wardrobe mirrors and accent dressing panels in curated tones.',
        chips: ['Antique', 'Bronze', 'Grey'],
      },
      {
        title: 'Metal & Wall Finishes',
        desc: 'Supporting architectural trims and panels coordinated alongside modular work.',
        chips: ['Stainless steel', 'Brass', 'Aluminium profiles', 'PVC / WPC / MDF fluted panels'],
      },
    ],
  };

  const panelEl = qs('#kwPanel');
  function renderTab(key) {
    const items = SPEC_TABS[key] || SPEC_TABS.boards;
    panelEl.innerHTML = `<div class="kw-grid">${items
      .map(
        (item) => `
        <article class="kw-spec-card">
          ${item.image ? `<div class="kw-spec-card__img"><img src="${item.image}" alt="${item.title}" loading="lazy" /></div>` : ''}
          <div class="kw-spec-card__body">
            <div class="kw-spec-card__head">
              <h3>${item.title}</h3>
              ${item.badge ? `<span class="kw-badge">${item.badge}</span>` : ''}
            </div>
            <p>${item.desc}</p>
            ${item.chips ? `<div class="kw-chips">${item.chips.map((c) => `<span class="kw-chip">${c}</span>`).join('')}</div>` : ''}
          </div>
        </article>`
      )
      .join('')}</div>`;
  }

  qsa('#kwTabs .kw-tab').forEach((btn) =>
    btn.addEventListener('click', () => {
      qsa('#kwTabs .kw-tab').forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      renderTab(btn.dataset.tab);
    })
  );
  renderTab('boards');

  /* 3. Brands We Work With (from int.pdf page 3) */
  const BRANDS = [
    { group: 'Hardware & Fittings', items: ['Ebco', 'Hettich', 'Häfele'] },
    { group: 'Plywood & Boards', items: ['CenturyPly', 'Greenply', 'Kitply'] },
    { group: 'MDF / HDHMR', items: ['Century', 'Action TESA', 'Greenpanel'] },
    { group: 'Laminates', items: ['Greenlam', 'Merino', 'CenturyLaminates', 'Stylam'] },
    { group: 'Acrylic & Veneer', items: ['Rehau', 'Royale Touche', 'Greenlam Decowood', 'Century Veneers'] },
    { group: 'Paint, Glass & Countertops', items: ['Asian Paints', 'ICA', 'Saint-Gobain', 'KalingaStone', 'Caesarstone', 'AGL'] },
  ];

  const brandsEl = qs('#kwBrands');
  if (brandsEl) {
    brandsEl.innerHTML = BRANDS.map(
      (b) => `
      <div class="kw-brand-group">
        <h3>${b.group}</h3>
        <div class="kw-brand-list">${b.items.map((n) => `<span>${n}</span>`).join('')}</div>
      </div>`
    ).join('');
  }

  /* 4. Mobile menu toggle */
  const menuBtn = qs('#menuBtn');
  const mobileSheet = qs('#mobileSheet');
  const menuClose = qs('#menuClose');
  if (menuBtn && mobileSheet && menuClose) {
    const toggle = (open) => {
      mobileSheet.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('no-scroll', open);
    };
    menuBtn.addEventListener('click', () => toggle(true));
    menuClose.addEventListener('click', () => toggle(false));
    qsa('a', mobileSheet).forEach((a) => a.addEventListener('click', () => toggle(false)));
  }

  /* 5. Back to top & year */
  const topBtn = qs('#topBtn');
  if (topBtn) topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  const yearEl = qs('#yearNow');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* 6. Lead submission form (wired to POST /api/leads) */
  const form = qs('#kwForm');
  const errEl = qs('#kwErr');
  const sendBtn = qs('#kwSend');
  const doneEl = qs('#kwDone');
  const doneText = qs('#kwDoneText');

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';
      const name = qs('#kwName').value.trim();
      const phone = qs('#kwPhone').value.trim();
      const interest = qs('#kwInterest').value;
      const city = qs('#kwCity').value.trim() || 'Hyderabad';
      const note = qs('#kwNote').value.trim();

      if (!name) return (errEl.textContent = 'Please enter your name.');
      if (phone.replace(/\D/g, '').length < 8) return (errEl.textContent = 'Please enter a valid phone number.');

      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending…';
      const quoteId = window.AAYREK_LEADS ? window.AAYREK_LEADS.newRef('KW') : `KW-${Date.now()}`;
      try {
        if (!window.AAYREK_LEADS) throw new Error('Lead service unavailable');
        await window.AAYREK_LEADS.send({
          quoteId,
          source: 'kitchen_wardrobe',
          stage: 'BRIEF',
          name,
          phone,
          city,
          projectType: interest,
          notes: note,
          submitted: true,
        });
        form.hidden = true;
        doneText.textContent = `Thank you, ${name}. We have received your inquiry for ${interest} (${city}). Ref: ${quoteId}.`;
        doneEl.hidden = false;
      } catch {
        errEl.textContent = 'Could not save your details right now. Please tap "Ask on WhatsApp" to reach us directly.';
      } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = 'Send my details';
      }
    });
  }
})();
