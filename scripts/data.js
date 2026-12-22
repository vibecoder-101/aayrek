/* ==========================================================================
   AAYREK INTERIORS — Monograph Archive, Navigation, Packages & Calculator Data
   ========================================================================== */

window.AAYREK_DATA = {
  brand: {
    name: 'AAYREK Interiors',
    phoneDisplay: '+91 91006 09218',
    phoneRaw: '919100609218',
    email: 'hello@aayrekinteriors.com',
    address: 'Plot 412, Road No. 36, Jubilee Hills, Hyderabad 500033',
    cities: ['Hyderabad', 'Machilipatnam', 'Vijayawada', 'Guntur', 'Other'],
  },

  /* Hero Cover Slides */
  heroSlides: [
    {
      index: '01',
      image: 'assets/images/hero-living.jpg',
      alt: 'Double-height residence in Jubilee Hills with limewash walls, smoked walnut paneling, linen sectional, and midnight navy cushions',
      title: 'Jubilee Hills Pavilion',
      meta: '5,200 sq.ft · Completed 2026',
      projectId: 'jubilee-pavilion',
    },
    {
      index: '02',
      image: 'assets/images/hero-dining.jpg',
      alt: 'Dining room in Banjara Hills featuring smoked oak table, bouclé chairs, linear brass light, and navy canvas',
      title: 'Banjara Dining Salon',
      meta: '4,400 sq.ft · Interior Architecture',
      projectId: 'banjara-salon',
    },
    {
      index: '03',
      image: 'assets/images/project-villa.jpg',
      alt: 'Kokapet courtyard living room opening onto a stone terrace with travertine floor and walnut slat ceiling',
      title: 'Kokapet Courtyard House',
      meta: '4,800 sq.ft · Turnkey Villa',
      projectId: 'kokapet-courtyard',
    },
  ],

  /* 3 Signature Packages (replacing Basic / Premium / Ultra Premium) */
  packages: [
    {
      id: 'essential',
      code: 'TIER 01',
      name: 'Essential Living',
      subtitle: 'Practical modern interiors built for everyday clarity',
      priceMark: '₹₹',
      ratePerSqft: 1150,
      image: 'assets/images/project-bedroom.jpg',
      alt: 'Clean modern Essential Living apartment interior with warm ivory walls and oak TV unit',
      idealFor: '1 BHK & 2 BHK apartments, rental-ready or value-smart homes',
      warranty: '5-Year Modular Warranty',
      featured: false,
      highlights: [
        'Clean modular layouts & ergonomic space planning',
        'Standard matte / suede laminates on MDF or BWR ply',
        'Essential soft-close hinges & telescoping channels',
        'Basic false ceiling, TV unit & lighting coordination',
      ],
      details: 'Affordable pricing · Smart designs · Essential accessories',
    },
    {
      id: 'signature',
      code: 'TIER 02 · MOST CHOSEN',
      name: 'Signature Residence',
      subtitle: 'Elevated finishes and custom detailing tailored to your home',
      priceMark: '₹₹₹',
      ratePerSqft: 1650,
      image: 'assets/images/after-finished.jpg',
      alt: 'Signature Residence living room with fluted walnut media wall, cove lighting, and bouclé sofa',
      idealFor: '2 BHK & 3 BHK family homes seeking refined everyday luxury',
      warranty: '10-Year Modular Warranty',
      featured: true,
      highlights: [
        '3D design studies & curated finish trays in studio',
        'Membrane, acrylic & matte PU options on HDF/HMR or BWP ply',
        'Hettich / Häfele soft-close tandem boxes & wardrobe organizers',
        'Fluted feature walls, cove lighting & custom curtains / blinds',
      ],
      details: 'Balanced pricing · Elevated designs · Wide European accessories',
    },
    {
      id: 'atelier',
      code: 'TIER 03',
      name: 'Atelier Reserve',
      subtitle: 'Bespoke interior architecture and white-glove turnkey build',
      priceMark: '₹₹₹₹',
      ratePerSqft: 2450,
      image: 'assets/images/hero-living.jpg',
      alt: 'Atelier Reserve double-height residence with honed travertine, walnut paneling, and brushed brass',
      idealFor: '3 BHK+, penthouses & independent villas in Hyderabad & Machilipatnam',
      warranty: '10-Year Structural & Joinery Warranty',
      featured: false,
      highlights: [
        'Dedicated principal architect from site visit through styling',
        'Honed travertine, quarter-cut smoked walnut, PU matte & smoked glass',
        'Blum top-tier hardware, concealed LED lighting & home automation prep',
        'Full custom furniture (sofa, beds, dining), invisible grills & wallpaper',
      ],
      details: 'Bespoke investment · Architectural craft · Complete turnkey curation',
    },
  ],

  /* 6-Step Design Journey (Elevated professional alternative to "Process") */
  journeySteps: [
    {
      num: '01',
      tag: 'Step 01 · Day 1–3',
      title: 'Home Visit & Introduction',
      summary:
        'Book a site visit in Hyderabad or Machilipatnam. Our designer inspects your layout, daylight, and measurements while understanding your daily routines.',
    },
    {
      num: '02',
      tag: 'Step 02 · Week 01',
      title: 'Select Package & Get Quote',
      summary:
        'Choose your BHK, rooms, wardrobe specifications, and preferred package using our calculator or studio desk to receive a transparent, itemized estimate.',
    },
    {
      num: '03',
      tag: 'Step 03 · Week 02–04',
      title: 'Design & Customization',
      summary:
        'Finalize floor plans, 3D room views, laminate/PU finishes, core materials, lighting schemes, curtains, blinds, and bespoke furniture details.',
    },
    {
      num: '04',
      tag: 'Step 04 · Week 05–08',
      title: 'Factory Production & Prep',
      summary:
        'Precision CNC modular cabinets and wardrobes are manufactured in our dust-controlled unit while civil, electrical, and ceiling work advances on site.',
    },
    {
      num: '05',
      tag: 'Step 05 · Week 09–14',
      title: 'Site Execution & Supervision',
      summary:
        'Dedicated site engineers install kitchens, wardrobes, wall paneling, wallpaper, invisible grills, and custom furniture with weekly photographic updates.',
    },
    {
      num: '06',
      tag: 'Step 06 · Week 15–16',
      title: 'Quality Audit & Handover',
      summary:
        'A 42-point snag inspection, lighting check, deep cleaning, and move-in key handover backed by our 10-year joinery warranty and responsive aftercare.',
    },
  ],

  /* Livspace-Inspired Quote & Wardrobe Calculator Matrix */
  calculator: {
    bhkTypes: [
      {
        id: '1bhk',
        label: '1 BHK',
        defaultSqft: 550,
        rooms: { living: 1, kitchen: 1, bedroom: 1, bathroom: 1, dining: 0 },
        sizes: null,
      },
      {
        id: '2bhk',
        label: '2 BHK',
        defaultSqft: 800,
        rooms: { living: 1, kitchen: 1, bedroom: 2, bathroom: 2, dining: 1 },
        sizes: [
          { id: 'small', label: 'Small', sub: 'Below 800 sq ft', sqft: 740 },
          { id: 'large', label: 'Large', sub: 'Above 800 sq ft', sqft: 1020 },
        ],
      },
      {
        id: '3bhk',
        label: '3 BHK',
        defaultSqft: 1250,
        rooms: { living: 1, kitchen: 1, bedroom: 3, bathroom: 3, dining: 1 },
        sizes: [
          { id: 'small', label: 'Small', sub: 'Below 1,200 sq ft', sqft: 1120 },
          { id: 'large', label: 'Large', sub: 'Above 1,200 sq ft', sqft: 1550 },
        ],
      },
      {
        id: '4bhk',
        label: '4 BHK',
        defaultSqft: 1950,
        rooms: { living: 2, kitchen: 1, bedroom: 4, bathroom: 4, dining: 1 },
        sizes: [
          { id: 'small', label: 'Small', sub: 'Below 1,800 sq ft', sqft: 1680 },
          { id: 'large', label: 'Large', sub: 'Above 1,800 sq ft', sqft: 2350 },
        ],
      },
      {
        id: '5bhk',
        label: '5 BHK+ / Villa',
        defaultSqft: 3000,
        rooms: { living: 2, kitchen: 1, bedroom: 5, bathroom: 5, dining: 1 },
        sizes: null,
      },
    ],

    roomDefs: [
      { id: 'living', label: 'Living Room', note: 'TV unit, paneling, false ceiling & seating layout', baseRate: 135000 },
      { id: 'kitchen', label: 'Kitchen', note: 'Modular base, wall units, hardware & utility', baseRate: 210000 },
      { id: 'bedroom', label: 'Bedroom', note: 'Headboard paneling, side tables, study & ceiling', baseRate: 110000 },
      { id: 'bathroom', label: 'Bathroom', note: 'Vanity storage, mirror cabinet & dry/wet partition', baseRate: 52000 },
      { id: 'dining', label: 'Dining', note: 'Crockery credenza, accent wall & pendant framing', baseRate: 78000 },
    ],

    wardrobeHeights: [
      { id: '4ft', label: '4 ft', note: 'Low / Kids storage', widthSqft: 24 },
      { id: '6ft', label: '6 ft', note: 'Compact bedroom height', widthSqft: 36 },
      { id: '7ft', label: '7 ft', note: 'Standard full height', widthSqft: 44, standard: true },
      { id: '9ft', label: '9 ft', note: 'Floor-to-ceiling with loft', widthSqft: 58 },
    ],

    wardrobeTypes: [
      {
        id: 'sliding',
        label: 'Sliding',
        image: 'assets/images/project-wardrobe.jpg',
        alt: 'Modern floor-to-ceiling sliding door wardrobe with matte ivory panels and bronze mirror band',
        desc: 'Movable doors that slide horizontally along a metal rail and save floor space.',
        tip: 'Ideal for compact bedrooms and clean contemporary lines.',
        multiplier: 1.18,
      },
      {
        id: 'swing',
        label: 'Swing',
        image: 'assets/images/project-study.jpg',
        alt: 'Hinged swing-door wardrobe in smoked walnut with slender brushed brass handles and open display niche',
        desc: 'Hinged doors that swing out to open, giving full internal visibility and extra storage.',
        tip: 'Timeless, cost-effective choice with easy corner access.',
        multiplier: 1.0,
      },
    ],

    wardrobeFinishes: [
      {
        id: 'laminate',
        label: 'Standard — Laminate',
        tier: '₹₹',
        ratePerSqft: 1450,
        image: 'assets/images/studio-atelier.jpg',
        proTip: 'Seamless, scratch-resistant finish suited for busy everyday Indian homes.',
        allowedCores: ['mdf', 'hdf', 'bwp'],
      },
      {
        id: 'membrane',
        label: 'Premium — Membrane',
        tier: '₹₹₹',
        ratePerSqft: 1850,
        image: 'assets/images/project-kitchen.jpg',
        proTip: 'Smooth sculpted look with seamless edges and effortless low maintenance.',
        allowedCores: ['mdf', 'hdf', 'bwp'],
      },
      {
        id: 'acrylic',
        label: 'Luxe — Acrylic / PU',
        tier: '₹₹₹₹',
        ratePerSqft: 2450,
        image: 'assets/images/project-wardrobe.jpg',
        proTip: 'High-depth gallery finish bringing quiet luxury to modular wardrobes.',
        allowedCores: ['hdf', 'bwp'],
      },
    ],

    coreMaterials: [
      {
        id: 'mdf',
        label: 'MDF',
        tier: '₹₹',
        desc: 'Seamless, free of knots, and smooth surface for consistent laminate or membrane bonding.',
        proTip: 'Best suited for dry interior bedrooms.',
        image: 'assets/images/material-flatlay.jpg',
        multiplier: 1.0,
      },
      {
        id: 'hdf',
        label: 'HDF / HMR',
        tier: '₹₹₹',
        desc: 'Sturdy, high-density moisture-resistant core with solid screw-holding strength.',
        proTip: 'Strong load-bearing upgrade for tall 7 ft & 9 ft wardrobes.',
        image: 'assets/images/studio-atelier.jpg',
        multiplier: 1.14,
      },
      {
        id: 'bwp',
        label: 'BWP Marine Ply',
        tier: '₹₹₹₹',
        desc: 'Boiling-water-proof calibrated plywood built to resist coastal humidity and warping.',
        proTip: 'Recommended for Machilipatnam coastal homes, kitchens & wet-adjacent rooms.',
        image: 'assets/images/project-kitchen.jpg',
        multiplier: 1.28,
      },
    ],

    cityMultiplier: {
      Hyderabad: 1.0,
      Machilipatnam: 0.94,
      Vijayawada: 0.96,
      Guntur: 0.95,
      Other: 1.0,
    },
  },

  /* Portfolio Monograph Archive */
  projects: [
    {
      id: 'kokapet-courtyard',
      index: '01',
      title: 'Kokapet Courtyard House',
      category: 'residences',
      categoryLabel: 'Residence',
      location: 'Kokapet',
      area: '4,800 sq.ft',
      year: '2026',
      timeline: '18 Weeks',
      plateClass: 'plate--a',
      image: 'assets/images/project-villa.jpg',
      alt: 'Courtyard living room opening onto planted stone terrace with walnut ceiling slats and travertine floor',
      summary:
        'A ground-level living hall opened across a 22-foot sliding aperture to a planted stone court. Unfilled Roman travertine runs continuously indoors to out; slatted smoked walnut on the soffit controls glare and echo.',
      materials: 'Roman travertine, smoked walnut veneer, washed linen, unlacquered brass',
      scopeTag: 'New Villa',
      gallery: [
        { src: 'assets/images/project-villa.jpg', caption: 'Plate 01 — Garden Courtyard Living' },
        { src: 'assets/images/hero-living.jpg', caption: 'Plate 02 — Double-Height Formal Lounge' },
        { src: 'assets/images/project-bedroom.jpg', caption: 'Plate 03 — Primary Suite' },
      ],
    },
    {
      id: 'midnight-kitchen',
      index: '02',
      title: 'Indigo & Marble Kitchen',
      category: 'kitchens',
      categoryLabel: 'Kitchen',
      location: 'Financial District',
      area: '420 sq.ft',
      year: '2026',
      timeline: '7 Weeks',
      plateClass: 'plate--b',
      image: 'assets/images/project-kitchen.jpg',
      alt: 'Modular kitchen with matte navy tall cabinetry, veined ivory marble island, fluted walnut base, and brass faucet',
      summary:
        'Built for daily Indian cooking with a concealed wet utility wall behind matte PU navy pocket doors. The island wraps honed marble over a fluted walnut plinth, fitted with recessed brushed-brass channel pulls.',
      materials: '10%-sheen PU lacquer, honed marble, BWP marine ply, satin brass',
      scopeTag: 'Modular Kitchen',
      gallery: [
        { src: 'assets/images/project-kitchen.jpg', caption: 'Plate 01 — Island Elevation' },
        { src: 'assets/images/hero-dining.jpg', caption: 'Plate 02 — Adjacent Dining' },
        { src: 'assets/images/material-flatlay.jpg', caption: 'Plate 03 — Specification Board' },
      ],
    },
    {
      id: 'dressing-gallery',
      index: '03',
      title: 'Nanakramguda Dressing Room',
      category: 'wardrobes',
      categoryLabel: 'Wardrobe',
      location: 'Nanakramguda',
      area: '340 sq.ft',
      year: '2025',
      timeline: '6 Weeks',
      plateClass: 'plate--c',
      image: 'assets/images/project-wardrobe.jpg',
      alt: 'Walk-in wardrobe gallery with smoked bronze glass doors, illuminated walnut drawers, and central travertine island',
      summary:
        'Enclosed in bronze-framed smoked glass to protect garments from dust without visual heaviness. A central travertine drawer island organizes watches and linens beneath linear 2700K shelf strips.',
      materials: 'Tinted glass, anodized bronze, walnut drawers, honed travertine',
      scopeTag: 'Kitchen / Wardrobes',
      gallery: [
        { src: 'assets/images/project-wardrobe.jpg', caption: 'Plate 01 — Wardrobe Corridor' },
        { src: 'assets/images/project-bedroom.jpg', caption: 'Plate 02 — Connecting Suite' },
        { src: 'assets/images/material-flatlay.jpg', caption: 'Plate 03 — Finish Samples' },
      ],
    },
    {
      id: 'jubilee-pavilion',
      index: '04',
      title: 'Jubilee Hills Pavilion',
      category: 'residences',
      categoryLabel: 'Residence',
      location: 'Jubilee Hills',
      area: '5,200 sq.ft',
      year: '2026',
      timeline: '20 Weeks',
      plateClass: 'plate--d',
      image: 'assets/images/hero-living.jpg',
      alt: 'Double-height formal living room in warm mineral limewash plaster with vertical walnut feature wall',
      summary:
        'Two-story volume calmed with mineral limewash instead of high-gloss marble. Floor-to-ceiling fluted walnut panels anchor the fireplace axis and house concealed linear uplighting calibrated for dusk.',
      materials: 'Mineral limewash, quarter-cut walnut, navy velvet, satin brass',
      scopeTag: 'New Apartment',
      gallery: [
        { src: 'assets/images/hero-living.jpg', caption: 'Plate 01 — Double-Height Living' },
        { src: 'assets/images/hero-dining.jpg', caption: 'Plate 02 — Dining Salon' },
        { src: 'assets/images/project-study.jpg', caption: 'Plate 03 — Library' },
      ],
    },
    {
      id: 'gachibowli-suite',
      index: '05',
      title: 'Gachibowli Apartment',
      category: 'renovations',
      categoryLabel: 'Renovation',
      location: 'Gachibowli',
      area: '3,100 sq.ft',
      year: '2025',
      timeline: '14 Weeks',
      plateClass: 'plate--e',
      image: 'assets/images/project-bedroom.jpg',
      alt: 'Renovated master bedroom with fluted walnut headboard wall, stone plinth nightstands, and brass pendant lamps',
      summary:
        'A full gut renovation of a 2013 tower apartment. Re-routing AC trunks recovered 14 inches of ceiling height, allowing recessed curtain pockets, wide-plank oak flooring, and bespoke bedside joinery.',
      materials: 'European oak, fluted walnut, travertine blocks, Belgian linen',
      scopeTag: 'Renovation',
      gallery: [
        { src: 'assets/images/project-bedroom.jpg', caption: 'Plate 01 — Primary Bedroom' },
        { src: 'assets/images/after-finished.jpg', caption: 'Plate 02 — Living Room Core' },
        { src: 'assets/images/project-wardrobe.jpg', caption: 'Plate 03 — Dressing Gallery' },
      ],
    },
    {
      id: 'banjara-salon',
      index: '06',
      title: 'Banjara Private Library',
      category: 'renovations',
      categoryLabel: 'Renovation',
      location: 'Banjara Hills',
      area: '2,650 sq.ft',
      year: '2025',
      timeline: '12 Weeks',
      plateClass: 'plate--f',
      image: 'assets/images/project-study.jpg',
      alt: 'Private library study with midnight navy shelving, brass shelf rails, solid walnut desk, and leather chair',
      summary:
        'Two underused rooms merged into a quiet study and reading room. Full-height matte navy bookcases with solid brass retaining rails frame a custom walnut desk oriented toward northern daylight.',
      materials: 'Matte navy PU, brass bar rails, walnut slab, saddle leather',
      scopeTag: 'Renovation',
      gallery: [
        { src: 'assets/images/project-study.jpg', caption: 'Plate 01 — Library Desk' },
        { src: 'assets/images/hero-dining.jpg', caption: 'Plate 02 — Dining Room' },
        { src: 'assets/images/studio-atelier.jpg', caption: 'Plate 03 — Material Study' },
      ],
    },
  ],

  /* Material Specification Library */
  materials: [
    {
      id: 'travertine',
      code: 'MAT-01',
      name: 'Honed Roman Travertine',
      group: 'Stone',
      swatch: '#DDD3C2',
      origin: 'Tivoli Quarry / Matte Honed',
      suitability: 'Naturally cool underfoot through peak Hyderabad heat; sealed against oil staining.',
      use: 'Living floors, coffee plinths, vanity counters, wall cladding',
    },
    {
      id: 'navy-pu',
      code: 'MAT-02',
      name: 'Midnight Navy PU Lacquer',
      group: 'Joinery',
      swatch: '#0B1F3B',
      origin: 'Dust-Free Booth / 10% Sheen',
      suitability: 'Non-yellowing polyurethane resisting kitchen humidity, turmeric, and fingerprints.',
      use: 'Modular kitchen fronts, private libraries, bar cabinetry',
    },
    {
      id: 'walnut',
      code: 'MAT-03',
      name: 'Fluted Smoked Walnut',
      group: 'Timber',
      swatch: '#4C3829',
      origin: 'Quarter-Cut Veneer / BWP Core',
      suitability: 'Kiln-cured marine plywood prevents monsoon warping and dampens room echo.',
      use: 'Media walls, ceiling soffits, headboard backs, doors',
    },
    {
      id: 'brass',
      code: 'MAT-04',
      name: 'Brushed Aged Brass',
      group: 'Metal',
      swatch: '#DBB66A',
      origin: 'Solid Section & PVD Stainless',
      suitability: 'Satin brushed grain resists harsh fingerprints and develops a quiet muted patina.',
      use: 'Channel pulls, library rails, sconces, faucet hardware',
    },
    {
      id: 'linen',
      code: 'MAT-05',
      name: 'Raw Belgian Linen & Bouclé',
      group: 'Textile',
      swatch: '#ECE6DB',
      origin: 'Heavyweight 380 gsm Weave',
      suitability: 'Filters strong west-facing glare into soft daylight without darkening rooms.',
      use: 'Sheer drapery, dining upholstery, tailored lounge seating',
    },
  ],

  /* Full Services List (matches handwritten notebook sketch exactly) */
  disciplines: [
    {
      index: '01',
      title: 'Home Interiors',
      timeline: '12–20 Wks',
      summary: 'Complete space planning, false ceiling, lighting architecture, joinery, and final styling.',
      deliverables: 'Layouts · 3D Views · Joinery · Lighting',
      image: 'assets/images/hero-living.jpg',
    },
    {
      index: '02',
      title: 'Home Renovation',
      timeline: '10–16 Wks',
      summary: 'Civil demolition, flooring, plumbing, electrical, AC ducting, and wall plaster restoration.',
      deliverables: 'Civil · MEP · Ceiling · Finishes',
      image: 'assets/images/after-finished.jpg',
    },
    {
      index: '03',
      title: 'Modular Kitchen & Wardrobe',
      timeline: '5–8 Wks',
      summary: 'Sliding & swing wardrobes, BWP/HDF carcasses, laminate/membrane/acrylic/PU fronts, and European hardware.',
      deliverables: 'Kitchens · Wardrobes · Dressing Rooms',
      image: 'assets/images/project-kitchen.jpg',
    },
    {
      index: '04',
      title: 'Custom Furniture & Soft Décor',
      timeline: '4–8 Wks',
      summary: 'Made-to-measure sofas, upholstered beds, sheer curtains, motorized blinds, balcony invisible grills, and curated wallpaper.',
      deliverables: 'Sofa · Bed · Curtain · Blinds · Invisible Grill · Wallpaper',
      image: 'assets/images/hero-dining.jpg',
    },
    {
      index: '05',
      title: 'Turnkey Execution',
      timeline: 'End-to-End',
      summary: 'Single contract covering factory production, site supervision, QC snagging, and key handover in Hyderabad & Machilipatnam.',
      deliverables: 'Site Engineer · Weekly Photo Log · 10-Yr Warranty',
      image: 'assets/images/project-study.jpg',
    },
  ],

  /* Client Reflections */
  reflections: [
    {
      quote:
        'Other studios brought flashy renders. AAYREK brought stone blocks, veneer cuts, and brass hardware to our first meeting—and the finished house feels even calmer than the drawings.',
      author: 'Arjun & Kavya Reddy',
      meta: 'Jubilee Hills Pavilion · 5,200 sq.ft',
      image: 'assets/images/hero-living.jpg',
      alt: 'Jubilee Hills Pavilion completed double-height living room',
    },
    {
      quote:
        'Our favorite hour in the apartment is late afternoon. There is no visual clutter anywhere—just soft light on limewash, walnut paneling, and storage built precisely where we reach for it.',
      author: 'Dr. Meera Subramanian',
      meta: 'Gachibowli Apartment · 3,100 sq.ft',
      image: 'assets/images/project-bedroom.jpg',
      alt: 'Gachibowli Apartment renovated bedroom suite',
    },
    {
      quote:
        'Every week we received site photographs beside the schedule. No sudden material substitutions, no contractor finger-pointing, and a clean snag-free handover two days ahead of move-in.',
      author: 'Rohan & Neha Kulkarni',
      meta: 'Kokapet Courtyard House · 4,800 sq.ft',
      image: 'assets/images/project-villa.jpg',
      alt: 'Kokapet Courtyard House living room and terrace',
    },
  ],
};
