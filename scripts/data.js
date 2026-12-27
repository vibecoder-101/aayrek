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

  /* Hero slides shown until the admin panel's slides load. Sources: assets/images/hero/CREDITS.md */
  heroSlides: [
    { image: 'assets/images/hero/living-room-garden.webp', alt: 'Open living room with a low sofa, timber ceiling and garden views', title: 'Living room', meta: 'Design inspiration' },
    { image: 'assets/images/hero/kitchen.webp', alt: 'Modern kitchen with white cabinets, a marble island and leather bar stools', title: 'Modular kitchen', meta: 'Design inspiration' },
    { image: 'assets/images/hero/dressing-room.webp', alt: 'Dressing room with a lit open wardrobe, vanity table and mirror', title: 'Dressing room', meta: 'Design inspiration' },
    { image: 'assets/images/hero/bedroom.webp', alt: 'Bedroom with panelled walls, built-in wardrobes and an upholstered bed', title: 'Bedroom', meta: 'Design inspiration' },
    { image: 'assets/images/hero/living-room.webp', alt: 'Minimal living room with a long grey sofa and full-height windows', title: 'Living room', meta: 'Design inspiration' },
  ],

  /* The three packages. kitchenFactor scales the kitchen rate in calculator.kitchen.
     "options" is what the quote shows for that package until the admin saves a plan in
     Admin -> Quotation Builder; the ids are in calculator.finishes, coreMaterials and ceilingDesigns.
     Anything written next to an id replaces the usual text. */
  packages: [
    {
      id: 'aadi',
      code: '',
      name: 'AADI',
      subtitle: 'Practical modern interiors built for everyday clarity',
      priceMark: '₹₹',
      kitchenFactor: 0.85,
      image: 'assets/images/after-finished.webp',
      alt: 'Simple living room with a wall-mounted TV unit, pale walls and a corner sofa',
      idealFor: '1 BHK & 2 BHK apartments, rental-ready or value-smart homes',
      warranty: '5-Year Modular Warranty',
      featured: false,
      highlights: [
        'Clean modular layouts & ergonomic space planning',
        'Standard decorative laminates in matte or suede, on MDF or BWR plywood',
        'Soft-close hinges & telescopic drawer channels',
        'Basic false ceiling, TV unit & lighting coordination',
      ],
      details: 'Affordable pricing · Smart designs · Essential accessories',
      options: {
        finishes: [
          { id: 'laminate', label: 'Standard laminate', proTip: 'Hard-wearing and easy to clean, in a matte or suede look.', looks: ['Matte', 'Suede'] },
        ],
        boards: { kitchen: ['bwr'], wardrobe: ['mdf', 'bwr'] },
        ceilings: ['plain'],
      },
    },
    {
      id: 'aarav',
      code: 'Most chosen',
      name: 'AARAV',
      subtitle: 'Elevated finishes and custom detailing tailored to your home',
      priceMark: '₹₹₹',
      kitchenFactor: 1.18,
      image: 'assets/images/project-bedroom.webp',
      alt: 'Bedroom with a fluted walnut feature wall, brass pendant lights and full-height curtains',
      idealFor: '2 BHK & 3 BHK family homes seeking refined everyday luxury',
      warranty: '10-Year Modular Warranty',
      featured: true,
      highlights: [
        '3D views of your rooms & finish samples to choose from',
        'High-gloss laminate, acrylic & PU finishes on HDHMR or BWP plywood',
        'Hettich / Hafele soft-close tandem drawers & wardrobe organisers',
        'Fluted feature walls, cove lighting & custom curtains / blinds',
      ],
      details: 'Balanced pricing · Elevated designs · Wide European accessories',
      options: {
        finishes: [{ id: 'laminate' }, { id: 'acrylic' }, { id: 'paint' }],
        boards: { kitchen: ['hdhmr', 'bwp'], wardrobe: ['hdhmr', 'bwp'] },
        ceilings: ['plain', 'cove', 'tray'],
      },
    },
    {
      id: 'anant',
      code: '',
      name: 'ANANT',
      subtitle: 'Bespoke interior architecture and white-glove turnkey build',
      priceMark: '₹₹₹₹',
      kitchenFactor: 1.68,
      image: 'assets/images/project-villa.webp',
      alt: 'Villa living room with a slatted timber ceiling, stone floor and doors open to a garden',
      idealFor: '3 BHK+, penthouses & independent villas in Hyderabad & Machilipatnam',
      warranty: '10-Year Structural & Joinery Warranty',
      featured: false,
      highlights: [
        'Dedicated principal architect from site visit through styling',
        'Natural veneers, PU finishes, tinted glass & stone countertops',
        'Premium Hettich / Hafele hardware & concealed LED lighting',
        'Full custom furniture (sofa, beds, dining), invisible grills & wallpaper',
      ],
      details: 'Bespoke investment · Architectural craft · Complete turnkey curation',
      options: {
        finishes: [{ id: 'laminate' }, { id: 'acrylic' }, { id: 'veneer' }, { id: 'paint' }],
        boards: { kitchen: ['bwp', 'hdhmr'], wardrobe: ['bwp', 'hdhmr'] },
        ceilings: ['plain', 'cove', 'tray'],
      },
    },
  ],

  /* 6-Step Design Journey (Elevated professional alternative to "Process") */
  journeySteps: [
    {
      num: '01',
      tag: 'Step 01 · Day 1–3',
      title: 'Home Visit & Introduction',
      says: 'Hello! I’ll measure every room.',
      summary:
        'Book a site visit in Hyderabad or Machilipatnam. Our designer inspects your layout, daylight, and measurements while understanding your daily routines.',
    },
    {
      num: '02',
      tag: 'Step 02 · Week 01',
      title: 'Select Package & Get Quote',
      says: 'Pick a package. See your estimate.',
      summary:
        'Choose your BHK, rooms, wardrobe specifications, and preferred package using our calculator or studio desk to receive a transparent, itemized estimate.',
    },
    {
      num: '03',
      tag: 'Step 03 · Week 02–04',
      title: 'Design & Customization',
      says: 'See your rooms in 3D first.',
      summary:
        'Finalize floor plans, 3D room views, laminate or PU finishes, core materials, lighting schemes, curtains, blinds, and bespoke furniture details.',
    },
    {
      num: '04',
      tag: 'Step 04 · Week 05–08',
      title: 'Factory Production & Prep',
      says: 'Your cabinets are cut in our factory.',
      summary:
        'Precision CNC modular cabinets and wardrobes are manufactured in our dust-controlled unit while civil, electrical, and ceiling work advances on site.',
    },
    {
      num: '05',
      tag: 'Step 05 · Week 09–14',
      title: 'Site Execution & Supervision',
      says: 'I’ll send you photos every week.',
      summary:
        'Dedicated site engineers install kitchens, wardrobes, wall paneling, wallpaper, invisible grills, and custom furniture with weekly photographic updates.',
    },
    {
      num: '06',
      tag: 'Step 06 · Week 15–16',
      title: 'Quality Audit & Handover',
      says: 'All checks done. Here’s your key!',
      summary:
        'A 42-point snag inspection, lighting check, deep cleaning, and move-in key handover backed by our 10-year joinery warranty and responsive aftercare.',
    },
  ],

  /* Quote calculator (scripts/calculator.js) */
  calculator: {
    /* Homes with this many bedrooms or more need a wardrobe quote before the total is shown */
    wardrobesRequiredFrom: 3,

    /* "sqft" is the area used when a home has no small/large choice. A villa's area is typed in by the
       customer; 3,000 sq ft is only used to work out room sizes when they leave it empty. */
    bhkTypes: [
      {
        id: '1bhk',
        label: '1 BHK',
        sqft: 550,
        rooms: { living: 1, kitchen: 1, bedroom: 1, bathroom: 1, dining: 0 },
      },
      {
        id: '2bhk',
        label: '2 BHK',
        rooms: { living: 1, kitchen: 1, bedroom: 2, bathroom: 2, dining: 1 },
        sizes: [
          { id: 'small', label: 'Small', sqft: 650 },
          { id: 'large', label: 'Large', sqft: 900 },
        ],
      },
      {
        id: '3bhk',
        label: '3 BHK',
        rooms: { living: 1, kitchen: 1, bedroom: 3, bathroom: 3, dining: 1 },
        sizes: [
          { id: 'small', label: 'Small', sqft: 1050 },
          { id: 'large', label: 'Large', sqft: 1500 },
        ],
      },
      {
        id: '4bhk',
        label: '4 BHK',
        rooms: { living: 2, kitchen: 1, bedroom: 4, bathroom: 4, dining: 1 },
        sizes: [
          { id: 'small', label: 'Small', sqft: 1250 },
          { id: 'large', label: 'Large', sqft: 1800 },
        ],
      },
      {
        id: 'villa',
        label: 'Villa',
        sqft: 3000,
        asksArea: true,
        rooms: { living: 2, kitchen: 1, bedroom: 5, bathroom: 5, dining: 1 },
        maxBedrooms: 8,
      },
    ],

    /* "share" is how big a room is compared with the others; it splits the home's area into rooms */
    roomDefs: [
      { id: 'living', label: 'Living Room', note: 'TV unit, paneling & seating layout', share: 2.2 },
      { id: 'kitchen', label: 'Kitchen', note: 'Modular base, wall units, hardware & utility', share: 1 },
      { id: 'bedroom', label: 'Bedroom', note: 'Headboard paneling, side tables & study', share: 1.4 },
      { id: 'bathroom', label: 'Bathroom', note: 'Vanity storage, mirror cabinet & dry/wet partition', share: 0.5 },
      { id: 'dining', label: 'Dining', note: 'Crockery credenza, accent wall & pendant framing', share: 1 },
    ],

    /* The three quotes on the "Know your quote" screen */
    parts: [
      {
        id: 'kitchen',
        title: 'Kitchen',
        text: 'Choose your layout, measurements, finish and hardware.',
        image: 'assets/images/hero/kitchen-1600.webp',
        alt: 'White kitchen with a marble island and bar stools',
      },
      {
        id: 'wardrobe',
        title: 'Wardrobe',
        text: 'Choose the size, doors, finish and board.',
        image: 'assets/images/project-wardrobe.webp',
        alt: 'Walk-in wardrobe with smoked glass doors and lit shelves',
      },
      {
        id: 'ceiling',
        title: 'False ceiling',
        text: 'Choose the rooms, dimensions and ceiling design.',
        image: 'assets/images/ceilings/cove.webp',
        alt: 'White false ceiling with a soft strip of light along the window',
      },
    ],

    /* Bedroom types the customer can assign when choosing rooms */
    bedroomTypes: ['Master bedroom', "Children's bedroom", 'Guest bedroom', "Parents' bedroom"],

    /* Hardware options. "parts" says in which quotes the admin can offer an item; to start with only the
       kitchen quote has hardware, with quantities chosen by the customer.
       Note: 'bottle-shutter' key is kept for backward compatibility with saved pricing_config rows. */
    hardwareOptions: [
      { id: 'tandem', label: 'Tandem drawers', note: 'Smooth soft-close pull-out drawers for everyday storage', parts: ['kitchen', 'wardrobe'] },
      { id: 'spice-rack', label: 'Spice rack', note: 'Slim pull-out rack to keep jars and spices organised', parts: ['kitchen', 'wardrobe'] },
      { id: 'wicker-basket', label: 'Wicker basket', note: 'Ventilated woven basket for produce, linen or folded items', parts: ['kitchen', 'wardrobe'] },
      { id: 'bottle-shutter', label: 'Rolling shutter', note: 'Smooth roll-up shutter unit for appliances and countertop storage', parts: ['kitchen', 'wardrobe'] },
    ],

    /* Kitchen price = running feet of counter x ratePerFt x the package's kitchenFactor.
       The rate keeps a standard 14 ft L-shaped kitchen at the price the site showed before.
       "sides" are the standard lengths in feet, which the customer can change. */
    kitchen: {
      ratePerFt: 15000,
      rateToConfirm: true,
      minFt: 3,
      maxFt: 20,
      layouts: [
        { id: 'l', label: 'L-shaped', note: 'Two walls, open to the room', sides: [6, 8] },
        { id: 'straight', label: 'Straight', note: 'One wall, for compact homes', sides: [10] },
        { id: 'u', label: 'U-shaped', note: 'Three walls, the most storage', sides: [6, 8, 6] },
        { id: 'parallel', label: 'Parallel', note: 'Two facing counters', sides: [8, 8] },
      ],
    },

    /* False ceiling price = measured ceiling area (sum of A × B per room) x ratePerSqft.
       The client has not given ceiling rates yet: these follow published market rates in India,
       so confirm every one before relying on them. */
    ceiling: { minFt: 6, maxFt: 30 },
    ceilingRooms: ['living', 'bedroom', 'dining', 'kitchen'],
    ceilingDesigns: [
      {
        id: 'plain',
        label: 'Plain ceiling',
        ratePerSqft: 145,
        rateToConfirm: true,
        image: 'assets/images/ceilings/plain.webp',
        alt: 'Living room with a flat white ceiling',
        desc: 'A flat, clean ceiling that hides wiring and takes simple spotlights.',
      },
      {
        id: 'cove',
        label: 'Cove ceiling',
        ratePerSqft: 185,
        rateToConfirm: true,
        image: 'assets/images/ceilings/cove.webp',
        alt: 'White false ceiling with a soft strip of light along the window',
        desc: 'Hidden lights along the edge give the room a soft glow.',
      },
      {
        id: 'tray',
        label: 'Layered (tray)',
        ratePerSqft: 210,
        rateToConfirm: true,
        image: 'assets/images/ceilings/tray.webp',
        alt: 'Raised, softly lit ceiling panel above a wardrobe',
        desc: 'A raised centre with light around it makes the room feel taller.',
      },
    ],

    /* No package offers a choice of ceiling material yet. The admin can switch these on, add more and set
       what each adds to the price in Admin -> Quotation Builder. "image" may stay empty. */
    ceilingMaterials: [
      { id: 'gypsum', label: 'Gypsum board', image: '', alt: '', desc: 'Factory-made boards on a metal frame, with an even, smooth finish.', multiplier: 1.0, rateToConfirm: true },
      { id: 'pop', label: 'POP', image: '', alt: '', desc: 'Plaster shaped by hand on site, good for curves and detailed edges.', multiplier: 1.0, rateToConfirm: true },
    ],

    wardrobeWidths: [
      { id: '4ft', label: '4 ft', note: 'Compact single wardrobe', ft: 4 },
      { id: '6ft', label: '6 ft', note: 'Standard width', ft: 6, standard: true },
      { id: '8ft', label: '8 ft', note: 'Wide two-to-three bay', ft: 8 },
      { id: '10ft', label: '10 ft', note: 'Full-wall dressing width', ft: 10 },
    ],

    wardrobeHeights: [
      { id: '4ft', label: '4 ft', note: 'Low / Kids storage', widthSqft: 24 },
      { id: '6ft', label: '6 ft', note: 'Compact bedroom height', widthSqft: 36 },
      { id: '7ft', label: '7 ft', note: 'Full height', widthSqft: 44, standard: true },
      { id: '9ft', label: '9 ft', note: 'Floor-to-ceiling with loft', widthSqft: 58 },
    ],

    wardrobeTypes: [
      {
        id: 'sliding',
        label: 'Sliding',
        image: 'assets/images/project-wardrobe.webp',
        alt: 'Walk-in wardrobe with full-height smoked glass doors along both sides',
        desc: 'Movable doors that slide horizontally along a metal rail and save floor space.',
        tip: 'Ideal for compact bedrooms and clean contemporary lines.',
        multiplier: 1.18,
      },
      {
        id: 'swing',
        label: 'Swing',
        image: 'assets/images/materials/hinged-wardrobe.webp',
        alt: 'Light oak wardrobe with hinged doors, long handles and mirror panels',
        desc: 'Hinged doors that swing out to open, giving full internal visibility and extra storage.',
        tip: 'Timeless, cost-effective choice with easy corner access.',
        multiplier: 1.0,
      },
    ],

    /* Finishes and core boards below follow the client's reference document (sections 5.1–5.4).
       The document lists no prices. Rows marked "rateToConfirm" reuse the rate of the closest
       option already on the site until the client supplies the real one. */
    finishes: [
      {
        id: 'laminate',
        label: 'Laminate',
        tier: '₹₹',
        ratePerSqft: 1450,
        image: 'assets/images/materials/laminate.webp',
        alt: 'Wardrobe with wood-grain laminate doors',
        proTip: 'Hard-wearing and easy to clean. The widest choice of colours and textures.',
        looksTitle: 'Laminate look',
        looks: ['Matte', 'High gloss', 'Suede', 'Satin', 'Wood grain', 'Fabric / linen', 'Stone / marble', 'Metallic', 'Textured', 'Fluted', 'Concrete', 'Leather', 'Anti-fingerprint'],
        allowedCores: ['mdf', 'mr', 'hdhmr', 'bwr', 'bwp'],
      },
      {
        id: 'acrylic',
        label: 'Acrylic',
        tier: '₹₹₹₹',
        ratePerSqft: 2450,
        image: 'assets/images/materials/acrylic.webp',
        alt: 'Glossy grey and white cabinet doors with clear reflections',
        proTip: 'Smooth, deep colour with a sleek modern look.',
        looksTitle: 'Acrylic type',
        looks: ['High gloss', 'Matte', 'Super matte', 'Metallic', 'Anti-fingerprint'],
        allowedCores: ['hdhmr', 'bwr', 'bwp'],
      },
      {
        id: 'veneer',
        label: 'Veneer',
        tier: '₹₹₹₹',
        ratePerSqft: 2450,
        rateToConfirm: true,
        image: 'assets/images/materials/veneer.webp',
        alt: 'Wardrobe doors in natural oak veneer',
        proTip: 'A real wood surface, finished with polish for a warm, natural look.',
        looksTitle: 'Veneer type',
        looks: ['Natural', 'Reconstituted', 'Teak', 'Walnut', 'Oak', 'Smoked', 'Crown cut', 'Quarter cut'],
        allowedCores: ['mr', 'hdhmr', 'bwr', 'bwp'],
      },
      {
        id: 'paint',
        label: 'PU / Duco paint',
        tier: '₹₹₹₹',
        ratePerSqft: 2450,
        image: 'assets/images/materials/paint.webp',
        alt: 'Smooth painted wardrobe doors in a warm off-white',
        proTip: 'A painted finish in the colour you choose, with no visible joints.',
        looksTitle: 'Paint finish',
        looks: ['PU', 'Duco', 'Matte', 'High gloss', 'Textured', 'Metallic', 'Distressed'],
        allowedCores: ['mdf', 'hdhmr', 'bwr', 'bwp'],
      },
    ],

    /* Photo sources and licences: assets/images/materials/CREDITS.md. The CC BY-SA photos must stay
       credited on the page. Swap in the studio's own board photos when they are available. */
    corePhotoCredits: [
      ['hdhmr', 'HDHMR', 'Elke Wetzig', 'https://commons.wikimedia.org/wiki/File:Formline_DHF_2009.jpg'],
      ['mr', 'MR plywood', 'Bystander', 'https://commons.wikimedia.org/wiki/File:Spruce_plywood.JPG'],
      ['bwr', 'BWR plywood', 'Bystander', 'https://commons.wikimedia.org/wiki/File:Birch_plywood.jpg'],
      ['bwp', 'BWP plywood', 'Lutzeputz', 'https://commons.wikimedia.org/wiki/File:Birke_Multiplex.JPG'],
    ],

    coreMaterials: [
      {
        id: 'mdf',
        label: 'MDF',
        tier: '₹₹',
        image: 'assets/images/materials/mdf.webp',
        alt: 'A piece of MDF board',
        desc: 'A smooth engineered board that gives shutters an even finish.',
        proTip: 'Good for dry bedrooms',
        multiplier: 1.0,
      },
      {
        id: 'mr',
        label: 'MR plywood',
        tier: '₹₹₹',
        image: 'assets/images/materials/mr-plywood.webp',
        alt: 'Corner of a plywood sheet showing its layers',
        desc: 'Commercial-grade plywood for wardrobes and general furniture.',
        proTip: 'The everyday plywood choice',
        multiplier: 1.14,
        rateToConfirm: true,
      },
      {
        id: 'hdhmr',
        label: 'HDHMR',
        tier: '₹₹₹',
        image: 'assets/images/materials/hdhmr.webp',
        alt: 'A piece of dense wood-fibre board',
        desc: 'A dense, moisture-resistant engineered board.',
        proTip: 'Good for tall 7 ft and 9 ft wardrobes',
        kitchenTip: 'Dense and smooth, good for kitchen shutters',
        multiplier: 1.14,
      },
      {
        id: 'bwr',
        label: 'BWR plywood',
        tier: '₹₹₹₹',
        image: 'assets/images/materials/bwr-plywood.webp',
        alt: 'Corner of a smooth plywood sheet showing its layers',
        desc: 'Water-resistant plywood for cabinets and general furniture.',
        proTip: 'More protection from moisture',
        kitchenTip: 'The usual plywood for kitchen cabinets',
        multiplier: 1.28,
        rateToConfirm: true,
      },
      {
        id: 'bwp',
        label: 'BWP marine plywood',
        tier: '₹₹₹₹',
        image: 'assets/images/materials/bwp-plywood.webp',
        alt: 'Thick plywood joint with many thin layers',
        desc: 'Plywood made for wet areas and humid places.',
        proTip: 'Best near bathrooms and coastal homes',
        kitchenTip: 'Best under the sink and in wet areas',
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
      image: 'assets/images/project-villa.webp',
      alt: 'Courtyard living room opening onto planted stone terrace with walnut ceiling slats and travertine floor',
      summary:
        'A ground-level living hall opened across a 22-foot sliding aperture to a planted stone court. Unfilled Roman travertine runs continuously indoors to out; slatted smoked walnut on the soffit controls glare and echo.',
      materials: 'Roman travertine, smoked walnut veneer, washed linen, unlacquered brass',
      scopeTag: 'New Villa',
      gallery: [
        { src: 'assets/images/project-villa.webp', caption: 'Plate 01 — Garden Courtyard Living' },
        { src: 'assets/images/hero-living.webp', caption: 'Plate 02 — Double-Height Formal Lounge' },
        { src: 'assets/images/project-bedroom.webp', caption: 'Plate 03 — Primary Suite' },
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
      image: 'assets/images/project-kitchen.webp',
      alt: 'Modular kitchen with matte navy tall cabinetry, veined ivory marble island, fluted walnut base, and brass faucet',
      summary:
        'Built for daily Indian cooking with a concealed wet utility wall behind matte PU navy pocket doors. The island wraps honed marble over a fluted walnut plinth, fitted with recessed brushed-brass channel pulls.',
      materials: '10%-sheen PU lacquer, honed marble, BWP marine ply, satin brass',
      scopeTag: 'Modular Kitchen',
      gallery: [
        { src: 'assets/images/project-kitchen.webp', caption: 'Plate 01 — Island Elevation' },
        { src: 'assets/images/hero-dining.webp', caption: 'Plate 02 — Adjacent Dining' },
        { src: 'assets/images/material-flatlay.webp', caption: 'Plate 03 — Specification Board' },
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
      image: 'assets/images/project-wardrobe.webp',
      alt: 'Walk-in wardrobe gallery with smoked bronze glass doors, illuminated walnut drawers, and central travertine island',
      summary:
        'Enclosed in bronze-framed smoked glass to protect garments from dust without visual heaviness. A central travertine drawer island organizes watches and linens beneath linear 2700K shelf strips.',
      materials: 'Tinted glass, anodized bronze, walnut drawers, honed travertine',
      scopeTag: 'Kitchen / Wardrobes',
      gallery: [
        { src: 'assets/images/project-wardrobe.webp', caption: 'Plate 01 — Wardrobe Corridor' },
        { src: 'assets/images/project-bedroom.webp', caption: 'Plate 02 — Connecting Suite' },
        { src: 'assets/images/material-flatlay.webp', caption: 'Plate 03 — Finish Samples' },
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
      image: 'assets/images/hero-living.webp',
      alt: 'Double-height formal living room in warm mineral limewash plaster with vertical walnut feature wall',
      summary:
        'Two-story volume calmed with mineral limewash instead of high-gloss marble. Floor-to-ceiling fluted walnut panels anchor the fireplace axis and house concealed linear uplighting calibrated for dusk.',
      materials: 'Mineral limewash, quarter-cut walnut, navy velvet, satin brass',
      scopeTag: 'New Apartment',
      gallery: [
        { src: 'assets/images/hero-living.webp', caption: 'Plate 01 — Double-Height Living' },
        { src: 'assets/images/hero-dining.webp', caption: 'Plate 02 — Dining Salon' },
        { src: 'assets/images/project-study.webp', caption: 'Plate 03 — Library' },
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
      image: 'assets/images/project-bedroom.webp',
      alt: 'Renovated master bedroom with fluted walnut headboard wall, stone plinth nightstands, and brass pendant lamps',
      summary:
        'A full gut renovation of a 2013 tower apartment. Re-routing AC trunks recovered 14 inches of ceiling height, allowing recessed curtain pockets, wide-plank oak flooring, and bespoke bedside joinery.',
      materials: 'European oak, fluted walnut, travertine blocks, Belgian linen',
      scopeTag: 'Renovation',
      gallery: [
        { src: 'assets/images/project-bedroom.webp', caption: 'Plate 01 — Primary Bedroom' },
        { src: 'assets/images/after-finished.webp', caption: 'Plate 02 — Living Room Core' },
        { src: 'assets/images/project-wardrobe.webp', caption: 'Plate 03 — Dressing Gallery' },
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
      image: 'assets/images/project-study.webp',
      alt: 'Private library study with midnight navy shelving, brass shelf rails, solid walnut desk, and leather chair',
      summary:
        'Two underused rooms merged into a quiet study and reading room. Full-height matte navy bookcases with solid brass retaining rails frame a custom walnut desk oriented toward northern daylight.',
      materials: 'Matte navy PU, brass bar rails, walnut slab, saddle leather',
      scopeTag: 'Renovation',
      gallery: [
        { src: 'assets/images/project-study.webp', caption: 'Plate 01 — Library Desk' },
        { src: 'assets/images/hero-dining.webp', caption: 'Plate 02 — Dining Room' },
        { src: 'assets/images/studio-atelier.webp', caption: 'Plate 03 — Material Study' },
      ],
    },
  ],

  /* Material guide — from the client's reference document (sections 5.1–5.6) */
  materialGuide: [
    {
      id: 'boards',
      name: 'Plywood & boards',
      image: 'assets/images/materials/bwp-plywood.webp',
      alt: 'The layered edge of a birch plywood board',
      credit: ['Lutzeputz', 'https://commons.wikimedia.org/wiki/File:Birke_Multiplex.JPG'],
      summary: 'The core that gives your wardrobes, kitchen and furniture their strength.',
      rows: [
        ['MR / commercial plywood', 'Wardrobes and general furniture'],
        ['BWR plywood', 'Kitchen cabinets and general furniture'],
        ['BWP / marine plywood', 'Wet areas and under the sink'],
        ['Calibrated plywood', 'Modular furniture'],
        ['Flexible plywood', 'Curved furniture and designs'],
        ['Block board', 'Doors, long shutters and partitions'],
        ['MDF', 'Wardrobes and package interiors'],
        ['HDHMR', 'Kitchen cabinets and shutters'],
        ['HDF', 'Engineered board'],
        ['Particle board', 'Engineered board, also available pre-laminated'],
        ['Pre-laminated MDF / particle board', 'Boards that come with the finish already applied'],
        ['Moisture-resistant MDF', 'Engineered board for more humid spaces'],
        ['Fire-retardant MDF', 'Subject to availability and specification'],
      ],
    },
    {
      id: 'laminates',
      name: 'Laminates',
      image: 'assets/images/materials/laminate.webp',
      alt: 'Fitted wardrobe with light wood-grain laminate doors',
      summary: 'The surface you see and touch every day. Choose it by look and feel.',
      rows: [
        ['Standard decorative (SF)', 'The everyday laminate used in our packages'],
        ['Anti-fingerprint', 'Helps keep touch marks from showing'],
        ['Exterior grade', 'For outdoor use'],
        ['Matte', 'No reflection'],
        ['High gloss (HGL)', 'Highly reflective'],
        ['Suede', 'Soft, with low reflection'],
        ['Satin', 'A subtle sheen'],
        ['Wood grain', 'Looks like wood'],
        ['Fabric / linen', 'Feels like fabric'],
        ['Stone / marble', 'Stone pattern'],
        ['Metallic', 'Metal effect'],
        ['Textured', 'Embossed, with a surface you can feel'],
        ['Fluted', 'Straight grooves and ridges'],
        ['Concrete', 'Concrete effect'],
        ['Leather', 'Leather-like texture'],
      ],
      note: 'Common thicknesses are 0.8 mm, 1.0 mm, 1.25 mm and 1.5 mm. Availability depends on the finish and brand.',
    },
    {
      id: 'premium',
      name: 'Acrylic, veneer & paint',
      image: 'assets/images/materials/veneer.webp',
      alt: 'Wardrobe doors in warm natural wood veneer',
      summary: 'Premium finishes for shutters, wall panels and feature furniture.',
      rows: [
        ['Acrylic', 'High gloss, matte, super matte, metallic, anti-fingerprint'],
        ['Veneer', 'Natural, reconstituted, teak, walnut, oak, smoked, crown cut, quarter cut'],
        ['Veneer polish', 'Matte, gloss, PU, melamine'],
        ['Paint and coating', 'PU, Duco, melamine polish, matte, high gloss, textured, metallic, distressed'],
      ],
    },
    {
      id: 'hardware',
      name: 'Hardware & accessories',
      image: 'assets/images/materials/handles.webp',
      alt: 'Kitchen drawers and cabinets with slim black handles',
      summary: 'The moving parts that make drawers and doors easy to use.',
      rows: [
        ['Wardrobe accessories', 'Trouser pull-out, tie rack, hanger lift'],
        ['Wardrobe sliding systems', 'Sliding channels'],
        ['Kitchen accessories', 'Cutlery, bottle and plate baskets, magic corner, pantry, tandem drawers'],
        ['Hinges', 'Normal, soft-close, hydraulic'],
        ['Drawer channels', 'Telescopic, tandem, slim box'],
        ['Handles', 'Profile, G-profile, concealed, knob'],
        ['Lift-up systems', 'Hydraulic, folding, bi-fold'],
        ['Locks', 'Cabinet locks, digital locks'],
        ['Other fittings', 'Furniture and kitchen accessories'],
      ],
    },
    {
      id: 'glass',
      name: 'Glass, mirrors & countertops',
      image: 'assets/images/materials/countertop.webp',
      alt: 'White marble kitchen counter with grey veins',
      summary: 'Shutters, partitions and work surfaces.',
      rows: [
        ['Glass', 'Clear, frosted, toughened, lacquered, tinted, fluted, reeded, back-painted'],
        ['Mirrors', 'Antique, bronze, grey'],
        ['Countertops', 'Granite, quartz, marble, solid surface, porcelain / sintered stone, compact laminate'],
      ],
    },
    {
      id: 'more',
      name: 'Walls, floors & furnishing',
      image: 'assets/images/materials/furnishing.webp',
      alt: 'Dressing room with a wood floor, patterned wallpaper and an upholstered seat',
      summary: 'Everything that finishes the room.',
      rows: [
        ['Wall panels', 'PVC, WPC, MDF, fluted panels'],
        ['Flooring', 'Laminate, SPC, wooden flooring'],
        ['Soft furnishing', 'Curtains, blinds, upholstery fabrics'],
        ['Upholstery', 'Fabric, leatherette, velvet'],
        ['Foam and cushioning', 'PU foam, HR foam, rebonded foam'],
        ['Metal finishes', 'Stainless steel, brass, aluminium profiles'],
      ],
    },
  ],

  /* Section 6 of the document. Names only: no logos, and no "official partner" or "authorised dealer"
     wording. Categories the document calls "potential brands" (acrylic, veneer, paint, glass,
     countertops, flooring) are left out until the client confirms them. */
  brandsWeWorkWith: [
    ['Hardware & fittings', ['Ebco', 'Hettich', 'Hafele']],
    ['Plywood & boards', ['CenturyPly', 'Greenply', 'Kitply']],
    ['MDF & HDHMR', ['Century', 'Action TESA', 'Greenpanel']],
    ['Laminates', ['Greenlam', 'Merino', 'CenturyLaminates', 'Stylam']],
  ],

  /* Full Services List (matches handwritten notebook sketch exactly) */
  disciplines: [
    {
      index: '01',
      title: 'Home Interiors',
      timeline: '12–20 weeks',
      summary: 'Space planning, false ceiling, lighting, furniture and final styling for the whole home.',
      deliverables: 'Layouts · 3D Views · Joinery · Lighting',
      image: 'assets/images/hero-living.webp',
    },
    {
      index: '02',
      title: 'Home Renovation',
      timeline: '10–16 weeks',
      summary: 'Flooring, plumbing, electrical, AC, ceilings and walls, handled together.',
      deliverables: 'Civil · MEP · Ceiling · Finishes',
      image: 'assets/images/before-shell.webp',
      focus: 'left',
    },
    {
      index: '03',
      title: 'Modular Kitchen & Wardrobe',
      timeline: '5–8 weeks',
      summary: 'Sliding & swing wardrobes, strong plywood or HDHMR cabinets, and laminate, acrylic, veneer or PU finishes.',
      deliverables: 'Kitchens · Wardrobes · Dressing Rooms',
      image: 'assets/images/project-kitchen.webp',
      link: { href: 'kitchen-wardrobe.html', label: 'See modular kitchen & wardrobe' },
    },
    {
      index: '04',
      title: 'Custom Furniture & Soft Décor',
      timeline: '4–8 weeks',
      summary: 'Made-to-measure sofas, upholstered beds, sheer curtains, motorized blinds, balcony invisible grills, and curated wallpaper.',
      deliverables: 'Sofa · Bed · Curtain · Blinds · Invisible Grill · Wallpaper',
      image: 'assets/images/hero-dining.webp',
      link: { href: 'furniture.html', label: 'See custom furniture' },
    },
    {
      index: '05',
      title: 'Turnkey Execution',
      timeline: 'Start to finish',
      summary: 'One contract for everything: production, site supervision, quality checks and handover.',
      deliverables: 'Site Engineer · Weekly Photo Log · 10-Yr Warranty',
      image: 'assets/images/project-study.webp',
    },
  ],

  /* Custom furniture: one page per item at furniture.html?item=<id>.
     Sofa and bed materials follow the client's reference document. The document only names curtains,
     blinds, grill metals and no wallpaper, so entries marked "toConfirm" list common options until
     the client supplies the exact ones. */
  furniture: [
    {
      id: 'sofa',
      name: 'Sofa',
      title: 'Custom sofas',
      image: 'assets/images/furniture/sofa-curved.webp',
      alt: 'Curved cream sofa with copper ends in front of a walnut-panelled wall',
      summary: 'Built to your room, with the shape, seat and fabric you choose.',
      materials: [
        ['Frame', 'MR or BWR plywood, with flexible plywood for curved shapes'],
        ['Cushioning', 'PU foam, HR foam or rebonded foam'],
        ['Upholstery', 'Fabric, leatherette or velvet'],
        ['Legs and trims', 'Stainless steel, brass or aluminium profiles'],
      ],
      typesTitle: 'Which sofa do you need?',
      types: ['2 or 3 seater', 'L-shaped', 'Curved', 'Not sure yet'],
    },
    {
      id: 'bed',
      name: 'Bed',
      title: 'Custom beds',
      image: 'assets/images/furniture/bed-suite.webp',
      alt: 'Bed with a tall cream upholstered headboard, crystal lamps and two benches',
      summary: 'Made to your mattress size, with the headboard and storage you want.',
      materials: [
        ['Frame', 'MR or BWR plywood'],
        ['Finish', 'Laminate, veneer, or PU / Duco paint'],
        ['Headboard', 'Fabric, leatherette or velvet over PU or HR foam'],
        ['Storage', 'Hydraulic lift-up, or drawers on telescopic or tandem channels'],
      ],
      typesTitle: 'Which bed size do you need?',
      types: ['Single', 'Queen', 'King', 'Not sure yet'],
    },
    {
      id: 'curtain',
      name: 'Curtain',
      title: 'Custom curtains',
      image: 'assets/images/furniture/curtain-tall.webp',
      alt: 'Full-height pleated beige curtains between tall black-framed windows',
      summary: 'Stitched to your window size and matched to the room.',
      toConfirm: true,
      materials: [
        ['Fabric', 'Sheer, linen-look, velvet or printed fabric'],
        ['Lining', 'Light-filtering or blackout'],
        ['Heading', 'Pleated, eyelet or ripple fold'],
        ['Track', 'Curtain rod, ceiling track or motorised track'],
      ],
      typesTitle: 'Which curtains do you need?',
      types: ['Sheer', 'Blackout', 'Sheer and blackout', 'Not sure yet'],
    },
    {
      id: 'blinds',
      name: 'Blinds',
      title: 'Custom blinds',
      image: 'assets/images/furniture/blinds-living.webp',
      alt: 'Full-height wooden slatted blinds around a corner window behind a green sofa',
      summary: 'Clean light control for bedrooms, studies and work spaces.',
      toConfirm: true,
      materials: [
        ['Styles', 'Roller, zebra, Roman or Venetian'],
        ['Material', 'Fabric, aluminium slats or wood-look slats'],
        ['Light control', 'Light-filtering or blackout'],
        ['Operation', 'Chain or motorised'],
      ],
      typesTitle: 'Which blinds do you need?',
      types: ['Roller', 'Zebra', 'Roman', 'Venetian', 'Not sure yet'],
    },
    {
      id: 'invisible-grill',
      name: 'Invisible grill',
      title: 'Invisible grills',
      image: 'assets/images/furniture/grill-balcony.webp',
      alt: 'Illustration of a furnished balcony with thin vertical steel cables and an open city view',
      summary: 'Slim steel cables that make balconies safer and keep the view open.',
      toConfirm: true,
      materials: [
        ['Cables', 'Stainless steel'],
        ['Tracks', 'Aluminium profiles fixed at both ends of the cables'],
        ['Where it fits', 'Balconies, windows and utility areas'],
        ['Spacing', 'Set after we measure the opening on site'],
      ],
      typesTitle: 'Where do you need it?',
      types: ['Balcony', 'Windows', 'Both', 'Not sure yet'],
    },
    {
      id: 'wallpaper',
      name: 'Wallpaper',
      title: 'Wallpaper',
      image: 'assets/images/furniture/wallpaper-dining.webp',
      alt: 'Dining room with a soft tree mural wallpaper in warm lamp light',
      summary: 'Patterns, textures and murals chosen for your wall and light.',
      toConfirm: true,
      materials: [
        ['Material', 'Vinyl, non-woven or fabric-textured'],
        ['Design', 'Patterns, plain textures or a custom mural'],
        ['Good for', 'Feature walls, bedrooms and living rooms'],
        ['Before fixing', 'We check the wall for damp and prepare the surface'],
      ],
      typesTitle: 'What are you looking for?',
      types: ['Pattern', 'Plain texture', 'Custom mural', 'Not sure yet'],
    },
  ],

  /* Client Reflections */
  reflections: [
    {
      quote:
        'Other studios brought flashy renders. AAYREK brought stone blocks, veneer cuts, and brass hardware to our first meeting—and the finished house feels even calmer than the drawings.',
      author: 'Arjun & Kavya Reddy',
      meta: 'Jubilee Hills Pavilion · 5,200 sq.ft',
      image: 'assets/images/hero-living.webp',
      alt: 'Jubilee Hills Pavilion completed double-height living room',
    },
    {
      quote:
        'Our favorite hour in the apartment is late afternoon. There is no visual clutter anywhere—just soft light on limewash, walnut paneling, and storage built precisely where we reach for it.',
      author: 'Dr. Meera Subramanian',
      meta: 'Gachibowli Apartment · 3,100 sq.ft',
      image: 'assets/images/project-bedroom.webp',
      alt: 'Gachibowli Apartment renovated bedroom suite',
    },
    {
      quote:
        'Every week we received site photographs beside the schedule. No sudden material substitutions, no contractor finger-pointing, and a clean snag-free handover two days ahead of move-in.',
      author: 'Rohan & Neha Kulkarni',
      meta: 'Kokapet Courtyard House · 4,800 sq.ft',
      image: 'assets/images/project-villa.webp',
      alt: 'Kokapet Courtyard House living room and terrace',
    },
  ],
};
