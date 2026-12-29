/* ==========================================================================
   AAYREK INTERIORS — Category & Indian Stone Preset Catalog
   Static reference library exposed as window.AAYREK_CATALOG.
   No currency figures belong in customer-facing desc/help/label text;
   package tiers use price marks (₹₹ / ₹₹₹ / ₹₹₹₹) and numeric defaults
   live exclusively under defaultRate and defaultPricing.
   ========================================================================== */
(function () {
  'use strict';

  const RESERVED_IDS = new Set(['kitchen', 'wardrobe', 'ceiling', 'totals', 'card']);
  const ID_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;

  const copy = (value) => JSON.parse(JSON.stringify(value));

  const GROUPS = [
    { id: 'core', label: 'Core quotes' },
    { id: 'modular', label: 'Modular & Storage' },
    { id: 'feature', label: 'Feature & Living' },
    { id: 'wet', label: 'Wet & Utility' },
    { id: 'surfaces', label: 'Finishes & Surfaces' },
    { id: 'stones', label: 'Stones & Civil' },
  ];

  const STONE_FAMILIES = [
    { id: 'granite', label: 'Granite' },
    { id: 'quartz', label: 'Engineered Quartz' },
    { id: 'marble', label: 'Marble' },
    { id: 'sintered', label: 'Sintered Stone' },
    { id: 'quartzite', label: 'Quartzite' },
    { id: 'solid', label: 'Nano & Solid Surface' },
    { id: 'accent', label: 'Accent Stones' },
  ];

  /* Verified image assets inside assets/images/ */
  const IMG = {
    after: 'assets/images/after-finished.webp',
    shell: 'assets/images/before-shell.webp',
    dining: 'assets/images/hero-dining.webp',
    living: 'assets/images/hero-living.webp',
    island: 'assets/images/kitchen-island-detail.webp',
    flatlay: 'assets/images/material-flatlay.webp',
    bedroom: 'assets/images/project-bedroom.webp',
    kitchen: 'assets/images/project-kitchen.webp',
    study: 'assets/images/project-study.webp',
    villa: 'assets/images/project-villa.webp',
    wardrobe: 'assets/images/project-wardrobe.webp',
    atelier: 'assets/images/studio-atelier.webp',
    cove: 'assets/images/ceilings/cove.webp',
    tray: 'assets/images/ceilings/tray.webp',
    profile: 'assets/images/ceilings/profile.webp',
    ceilWood: 'assets/images/ceilings/wood.webp',
    bedSuite: 'assets/images/furniture/bed-suite.webp',
    blinds: 'assets/images/furniture/blinds-living.webp',
    curtain: 'assets/images/furniture/curtain-tall.webp',
    balcony: 'assets/images/furniture/grill-balcony.webp',
    sofa: 'assets/images/furniture/sofa-curved.webp',
    wallpaper: 'assets/images/furniture/wallpaper-dining.webp',
    heroBed: 'assets/images/hero/bedroom.webp',
    dressing: 'assets/images/hero/dressing-room.webp',
    heroKitchen: 'assets/images/hero/kitchen.webp',
    heroLiving: 'assets/images/hero/living-room.webp',
    heroGarden: 'assets/images/hero/living-room-garden.webp',
    acrylic: 'assets/images/materials/acrylic.webp',
    bwp: 'assets/images/materials/bwp-plywood.webp',
    bwr: 'assets/images/materials/bwr-plywood.webp',
    countertop: 'assets/images/materials/countertop.webp',
    furnishing: 'assets/images/materials/furnishing.webp',
    handles: 'assets/images/materials/handles.webp',
    hdhmr: 'assets/images/materials/hdhmr.webp',
    hinged: 'assets/images/materials/hinged-wardrobe.webp',
    laminate: 'assets/images/materials/laminate.webp',
    mdf: 'assets/images/materials/mdf.webp',
    mr: 'assets/images/materials/mr-plywood.webp',
    paint: 'assets/images/materials/paint.webp',
    veneer: 'assets/images/materials/veneer.webp',
  };

  /* ------------------------------------------------------------------------
     Indian Interior Stone Library (40 curated natural & engineered surfaces)
     Sources cross-checked for parent brands & true quarry origins:
       - KalingaStone: Classic Marble Company (CMC), India
       - Quantra Quartz: Pokarna Ltd., India (Breton technology)
       - Dyna Royal: Turkey (commonly marketed as Italian in India)
       - Black Galaxy: Chimakurthy, Andhra Pradesh
       - Kashmir White: Madurai, Tamil Nadu
       - Absolute Black: Chamarajanagar (KA) / Warangal-Khammam (TS)
       - Tan Brown: Karimnagar / Warangal, Telangana
       - Steel Grey: Martur, Andhra Pradesh / Telangana
     defaultRate reflects realistic installed ₹/sq ft mid-band (excl. GST).
     ------------------------------------------------------------------------ */
  const STONES = [
    /* Granite (8) */
    {
      id: 'sadarahalli-grey',
      label: 'Sadarahalli Grey',
      family: 'Granite',
      origin: 'Karnataka, India',
      bestFor: ['utility', 'flooring', 'foyer', 'countertops', 'balcony', 'stairs'],
      finishes: ['Polished', 'Flamed', 'Leather'],
      desc: 'Dense salt-and-pepper grey granite prized for utility zones, stairs, and high-traffic service floors.',
      tier: '₹₹',
      pkgTiers: ['aadi'],
      defaultRate: 135,
      image: IMG.countertop,
      alt: 'Grey speckled granite countertop surface sample',
    },
    {
      id: 'tan-brown',
      label: 'Tan Brown',
      family: 'Granite',
      origin: 'Karimnagar & Warangal, Telangana',
      bestFor: ['countertops', 'utility', 'foyer', 'stairs'],
      finishes: ['Polished', 'Leather', 'Flamed'],
      desc: 'Warm chocolate-and-amber Indian granite that shrugs off heat, oil splashes, and heavy everyday cooking.',
      tier: '₹₹',
      pkgTiers: ['aadi'],
      defaultRate: 180,
      image: IMG.countertop,
      alt: 'Warm brown crystalline granite slab surface',
    },
    {
      id: 'steel-grey',
      label: 'Steel Grey',
      family: 'Granite',
      origin: 'Martur, Andhra Pradesh / Telangana',
      bestFor: ['countertops', 'bar-unit', 'utility', 'flooring', 'bathroom-vanity', 'foyer'],
      finishes: ['Polished', 'Leather', 'Lapotra'],
      desc: 'Sleek uniform slate-grey granite suited to contemporary kitchens, bar counters, and matte flooring.',
      tier: '₹₹',
      pkgTiers: ['aadi', 'aarav'],
      defaultRate: 190,
      image: IMG.countertop,
      alt: 'Uniform steel grey granite stone countertop sample',
    },
    {
      id: 'viscon-white',
      label: 'Viscon White',
      family: 'Granite',
      origin: 'South India',
      bestFor: ['countertops', 'tv-unit', 'foyer', 'bathroom-vanity', 'crockery-unit'],
      finishes: ['Polished', 'Leather', 'Lapotra'],
      desc: 'Sweeping charcoal-and-ivory waves delivering marble drama with the toughness of natural granite.',
      tier: '₹₹₹',
      pkgTiers: ['aarav'],
      defaultRate: 205,
      image: IMG.island,
      alt: 'Veined white and grey stone countertop detail',
    },
    {
      id: 'alaska-white',
      label: 'Alaska White',
      family: 'Granite',
      origin: 'India & Brazil',
      bestFor: ['countertops', 'bar-unit', 'bathroom-vanity', 'crockery-unit'],
      finishes: ['Polished', 'Honed', 'Leather'],
      desc: 'High-contrast silver, ivory, and dark mineral flecks that brighten modern islands and vanity tops.',
      tier: '₹₹₹',
      pkgTiers: ['aarav'],
      defaultRate: 265,
      image: IMG.island,
      alt: 'Bright speckled white and silver stone island top',
    },
    {
      id: 'black-galaxy',
      label: 'Black Galaxy',
      family: 'Granite',
      origin: 'Chimakurthy, Andhra Pradesh',
      bestFor: ['countertops', 'pooja-unit', 'bar-unit', 'utility', 'stairs', 'crockery-unit'],
      finishes: ['Polished', 'Leather'],
      desc: 'Iconic jet-black granite scattered with bronze-gold flecks; resists turmeric, oil, and direct heat.',
      tier: '₹₹',
      pkgTiers: ['aadi', 'aarav'],
      defaultRate: 275,
      image: IMG.countertop,
      alt: 'Dark granite countertop with subtle warm mineral flecks',
    },
    {
      id: 'kashmir-white',
      label: 'Kashmir White',
      family: 'Granite',
      origin: 'Madurai, Tamil Nadu',
      bestFor: ['countertops', 'bathroom-vanity', 'crockery-unit', 'utility'],
      finishes: ['Polished', 'Leather', 'Honed'],
      desc: 'Crisp pale stone dotted with subtle grey-garnet speckles; benefits from periodic sealing in spice-heavy kitchens.',
      tier: '₹₹₹',
      pkgTiers: ['aarav'],
      defaultRate: 300,
      image: IMG.heroKitchen,
      alt: 'Bright white kitchen with pale stone worktop',
    },
    {
      id: 'absolute-black',
      label: 'Absolute Black',
      family: 'Granite',
      origin: 'Chamarajanagar (KA) / Warangal-Khammam (TS)',
      bestFor: ['countertops', 'bar-unit', 'foyer', 'bathroom-vanity', 'utility', 'crockery-unit'],
      finishes: ['Polished', 'Leather', 'Flamed', 'Honed'],
      desc: 'Ultra-dense uniform jet-black granite with near-zero porosity; leather finish hides fingerprints effortlessly.',
      tier: '₹₹₹',
      pkgTiers: ['aarav', 'anant'],
      defaultRate: 305,
      image: IMG.countertop,
      alt: 'Deep uniform absolute black granite slab finish',
    },

    /* Engineered Quartz (5) */
    {
      id: 'agl-quartz',
      label: 'AGL Quartz',
      family: 'Engineered Quartz',
      origin: 'Asian Granito, India',
      bestFor: ['countertops', 'utility', 'bathroom-vanity', 'crockery-unit'],
      finishes: ['Polished', 'Matte'],
      desc: 'Non-porous Indian engineered quartz for stain-resistant modular kitchens, utility counters, and vanities.',
      tier: '₹₹',
      pkgTiers: ['aadi'],
      defaultRate: 350,
      image: IMG.heroKitchen,
      alt: 'Clean modern kitchen counter finished in pale quartz',
    },
    {
      id: 'kalingastone-quartz',
      label: 'KalingaStone Quartz',
      family: 'Engineered Quartz',
      origin: 'Classic Marble Company (CMC), India',
      bestFor: ['countertops', 'bathroom-vanity', 'bar-unit', 'crockery-unit', 'utility'],
      finishes: ['Polished', 'Matte', 'Honed'],
      desc: 'Non-porous engineered quartz in plain, suede, and marble-veined collections; use trivets for hot cookware.',
      tier: '₹₹₹',
      pkgTiers: ['aarav'],
      defaultRate: 680,
      image: IMG.island,
      alt: 'Veined engineered quartz island countertop in modern kitchen',
    },
    {
      id: 'quantra-quartz',
      label: 'Quantra Quartz',
      family: 'Engineered Quartz',
      origin: 'Pokarna Ltd., India (Breton tech)',
      bestFor: ['countertops', 'bathroom-vanity', 'bar-unit', 'crockery-unit', 'utility'],
      finishes: ['Polished', 'Suede', 'Concrete Matte'],
      desc: 'Export-grade Breton-pressed quartz with crisp veining and high scratch resistance for Indian kitchens.',
      tier: '₹₹₹',
      pkgTiers: ['aarav'],
      defaultRate: 650,
      image: IMG.heroKitchen,
      alt: 'Seamless pale veined quartz countertop in bright kitchen',
    },
    {
      id: 'caesarstone',
      label: 'Caesarstone',
      family: 'Engineered Quartz',
      origin: 'Israel / USA',
      bestFor: ['countertops', 'bar-unit', 'bathroom-vanity', 'crockery-unit'],
      finishes: ['Polished', 'Honed', 'Concrete'],
      desc: 'Signature international quartz slabs prized for refined Calacatta-inspired veining on dry islands and bars.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 3000,
      image: IMG.island,
      alt: 'Luxury veined quartz waterfall island top detail',
    },
    {
      id: 'silestone',
      label: 'Silestone',
      family: 'Engineered Quartz',
      origin: 'Cosentino, Spain (HybriQ+)',
      bestFor: ['countertops', 'bathroom-vanity', 'bar-unit', 'crockery-unit'],
      finishes: ['Polished', 'Suede', 'Volcano'],
      desc: 'Low-silica HybriQ+ Spanish engineered quartz crafted for luxury kitchens, vanities, and seamless islands.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 2400,
      image: IMG.kitchen,
      alt: 'Designer kitchen with sculpted stone island countertop',
    },

    /* Marble (8) */
    {
      id: 'banswara-marble',
      label: 'Banswara Marble',
      family: 'Marble',
      origin: 'Rajasthan, India',
      bestFor: ['flooring', 'pooja-unit', 'foyer', 'bathroom-vanity'],
      finishes: ['Polished', 'Honed'],
      desc: 'Luminous white Rajasthani marble with soft rose and grey veining for pooja rooms and value flooring.',
      tier: '₹₹',
      pkgTiers: ['aadi'],
      defaultRate: 205,
      image: IMG.flatlay,
      alt: 'Soft white and grey marble slab sample in flatlay',
    },
    {
      id: 'indian-satvario',
      label: 'Indian Satvario Marble',
      family: 'Marble',
      origin: 'Rajasthan / Madhya Pradesh, India',
      bestFor: ['tv-unit', 'foyer', 'flooring', 'pooja-unit'],
      finishes: ['Polished', 'Honed', 'Book-matched'],
      desc: 'Domestic marble mirroring classic bold grey veining at an approachable footprint for feature walls and lobbies.',
      tier: '₹₹',
      pkgTiers: ['aadi', 'aarav'],
      defaultRate: 255,
      image: IMG.living,
      alt: 'Bright living room finished in pale veined stone',
    },
    {
      id: 'makrana-albeta',
      label: 'Makrana Albeta Marble',
      family: 'Marble',
      origin: 'Makrana, Rajasthan',
      bestFor: ['pooja-unit', 'flooring', 'foyer', 'tv-unit'],
      finishes: ['Polished', 'Honed'],
      desc: 'Pure calcitic heritage marble famed for staying white for decades across mandirs, walls, and living floors.',
      tier: '₹₹₹',
      pkgTiers: ['aarav'],
      defaultRate: 380,
      image: IMG.atelier,
      alt: 'Warm bright studio showcasing pale natural marble surfaces',
    },
    {
      id: 'dyna-royal',
      label: 'Dyna Royal Marble',
      family: 'Marble',
      origin: 'Turkey',
      bestFor: ['flooring', 'foyer', 'tv-unit', 'crockery-unit'],
      finishes: ['Polished', 'Honed'],
      desc: 'Warm cream-beige Turkish marble (often labelled Italian in India) with calm linear flow for seamless floors.',
      tier: '₹₹₹',
      pkgTiers: ['aarav'],
      defaultRate: 430,
      image: IMG.villa,
      alt: 'Warm cream stone flooring running across villa lounge',
    },
    {
      id: 'botticino-marble',
      label: 'Botticino Marble',
      family: 'Marble',
      origin: 'Brescia, Lombardy, Italy',
      bestFor: ['flooring', 'foyer', 'bar-unit', 'bathroom-vanity', 'crockery-unit'],
      finishes: ['Polished', 'Honed', 'Brushed'],
      desc: 'Timeless fine-grained Italian beige marble that elevates living halls, foyers, and master bath walls.',
      tier: '₹₹₹',
      pkgTiers: ['aarav', 'anant'],
      defaultRate: 485,
      image: IMG.dining,
      alt: 'Warm beige Italian stone interior dining hall',
    },
    {
      id: 'grey-william',
      label: 'Grey William Marble',
      family: 'Marble',
      origin: 'Sicily, Italy',
      bestFor: ['flooring', 'tv-unit', 'foyer', 'bathroom-vanity', 'bar-unit'],
      finishes: ['Polished', 'Honed', 'Leather'],
      desc: 'Architectural medium-grey Sicilian marble laced with delicate white calcite veins for serene modern rooms.',
      tier: '₹₹₹',
      pkgTiers: ['aarav', 'anant'],
      defaultRate: 480,
      image: IMG.heroLiving,
      alt: 'Minimal grey-toned living room with stone surface detailing',
    },
    {
      id: 'michael-angelo',
      label: 'Michael Angelo Marble',
      family: 'Marble',
      origin: 'Carrara / Apuan Alps, Italy',
      bestFor: ['tv-unit', 'foyer', 'flooring', 'bar-unit', 'pooja-unit'],
      finishes: ['Polished', 'Honed', 'Book-matched'],
      desc: 'Bold directional grey-and-gold veining suited to statement TV backdrops, foyer galleries, and dining tops.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 1150,
      image: IMG.kitchen,
      alt: 'Statement veined ivory marble surface inside luxury interior',
    },
    {
      id: 'italian-statuario',
      label: 'Italian Statuario Marble',
      family: 'Marble',
      origin: 'Carrara, Italy',
      bestFor: ['tv-unit', 'foyer', 'pooja-unit', 'flooring', 'bar-unit', 'bathroom-vanity'],
      finishes: ['Polished', 'Honed', 'Book-matched'],
      desc: 'Snow-white Carrara marble with sculptural charcoal veining; best sealed carefully on low-acid hero zones.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 1850,
      image: IMG.island,
      alt: 'Crisp snow-white marble island with dramatic grey veins',
    },

    /* Sintered Stone (5) */
    {
      id: 'morbi-porcelain',
      label: 'Morbi Porcelain Slab',
      family: 'Sintered Stone',
      origin: 'Morbi, Gujarat',
      bestFor: ['tv-unit', 'countertops', 'flooring', 'foyer', 'bathroom-vanity'],
      finishes: ['Matte', 'Polished', 'Carving'],
      desc: 'Large-format vitrified porcelain slabs for crisp TV feature walls, backsplashes, and budget dry counters.',
      tier: '₹₹',
      pkgTiers: ['aadi'],
      defaultRate: 725,
      image: IMG.after,
      alt: 'Minimal wall-mounted TV unit against pale stone-look slab',
    },
    {
      id: 'nexion-sintered',
      label: 'Nexion Sintered Slab',
      family: 'Sintered Stone',
      origin: 'Indo-Italian JV, Morbi',
      bestFor: ['tv-unit', 'foyer', 'flooring', 'bathroom-vanity', 'countertops', 'crockery-unit'],
      finishes: ['Soft Satin', 'Ultra-Matte', 'Lappato', 'Polished'],
      desc: 'Large-format sintered slabs with zero porosity for seamless TV backdrops, foyers, and modern bathroom walls.',
      tier: '₹₹₹',
      pkgTiers: ['aarav'],
      defaultRate: 875,
      image: IMG.heroLiving,
      alt: 'Large-format matte stone slab styling in modern living room',
    },
    {
      id: 'laminam-sintered',
      label: 'Laminam Sintered Stone',
      family: 'Sintered Stone',
      origin: 'Italy (via Stonelam / Stonex India)',
      bestFor: ['countertops', 'tv-unit', 'foyer', 'flooring', 'bar-unit'],
      finishes: ['Natural Matte', 'Structured', 'Soft Touch', 'Polished'],
      desc: 'Ultra-compact Italian slabs ideal for heat-safe dining tables, thin wall cladding, and seamless counters.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 2100,
      image: IMG.dining,
      alt: 'Minimalist dining room with refined sintered stone surfaces',
    },
    {
      id: 'neolith-sintered',
      label: 'Neolith Sintered Stone',
      family: 'Sintered Stone',
      origin: 'Spain (via Valueline India)',
      bestFor: ['countertops', 'bar-unit', 'tv-unit', 'foyer', 'flooring'],
      finishes: ['Silk', 'Ultra-Matte', 'Riverwashed', 'Polished'],
      desc: 'Book-matched Spanish sintered slabs combining near-zero staining with direct-heat resilience on hero islands.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 5200,
      image: IMG.kitchen,
      alt: 'Bespoke kitchen featuring dramatic veined island stone',
    },
    {
      id: 'dekton-sintered',
      label: 'Dekton Sintered Stone',
      family: 'Sintered Stone',
      origin: 'Cosentino, Spain',
      bestFor: ['countertops', 'bar-unit', 'tv-unit', 'foyer', 'balcony', 'utility'],
      finishes: ['Matte', 'Velvet', 'XGloss', 'Textured'],
      desc: 'Ultra-compact UV-, heat-, and scratch-proof surface built for heavy kitchens, outdoor counters, and facades.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 3100,
      image: IMG.island,
      alt: 'Precision-cut stone island top in luxury kitchen',
    },

    /* Quartzite (3) */
    {
      id: 'taj-mahal-quartzite',
      label: 'Taj Mahal Quartzite',
      family: 'Quartzite',
      origin: 'Brazil',
      bestFor: ['countertops', 'bathroom-vanity', 'bar-unit', 'crockery-unit', 'tv-unit'],
      finishes: ['Leather', 'Honed', 'Polished'],
      desc: 'Creamy ivory natural quartzite with soft gold veins — marble beauty with granite-like acid and heat toughness.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 1650,
      image: IMG.island,
      alt: 'Creamy ivory and gold-veined natural quartzite island slab',
    },
    {
      id: 'blue-macaubas',
      label: 'Blue Macaubas Quartzite',
      family: 'Quartzite',
      origin: 'Brazil',
      bestFor: ['bar-unit', 'foyer', 'bathroom-vanity', 'tv-unit'],
      finishes: ['Polished', 'Honed'],
      desc: 'Rare Brazilian quartzite striped in oceanic blue and cream bands for collector-grade bar tops and art walls.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 1900,
      image: IMG.atelier,
      alt: 'Exotic natural stone sample displayed in design atelier',
    },
    {
      id: 'patagonia-quartzite',
      label: 'Patagonia Quartzite',
      family: 'Quartzite',
      origin: 'Brazil',
      bestFor: ['bar-unit', 'foyer', 'tv-unit', 'countertops', 'pooja-unit'],
      finishes: ['Polished', 'Backlit', 'Leather'],
      desc: 'Earthy taupe, charcoal, and translucent quartz crystals that glow dramatically when backlit on bar fronts.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 1750,
      image: IMG.atelier,
      alt: 'Dramatic natural stone feature material in studio light',
    },

    /* Nano & Solid Surface (3) */
    {
      id: 'nano-white',
      label: 'Nano White',
      family: 'Nano & Solid Surface',
      origin: 'Micro-crystalline glass (G5 / G7 / G20)',
      bestFor: ['pooja-unit', 'bathroom-vanity', 'countertops', 'utility', 'crockery-unit'],
      finishes: ['Mirror Polished', 'Soft Matte'],
      desc: 'Pure optic-white non-porous surface with zero turmeric absorption; requires flat ply backing to prevent edge chips.',
      tier: '₹₹',
      pkgTiers: ['aadi', 'aarav'],
      defaultRate: 475,
      image: IMG.heroKitchen,
      alt: 'Optic pure white stone countertop in bright kitchen',
    },
    {
      id: 'corian-solid',
      label: 'Corian Solid Surface',
      family: 'Nano & Solid Surface',
      origin: 'DuPont Corian / LG HI-MACS / Staron',
      bestFor: ['pooja-unit', 'bathroom-vanity', 'bar-unit', 'countertops', 'crockery-unit'],
      finishes: ['Satin Matte', 'Seamless Backlit', 'Thermoformed'],
      desc: 'Seamless, repairable acrylic solid surface enabling integrated sinks, curved vanities, and glowing backlit mandirs.',
      tier: '₹₹₹',
      pkgTiers: ['aarav', 'anant'],
      defaultRate: 1450,
      image: IMG.dressing,
      alt: 'Seamless sculpted vanity counter inside dressing room',
    },
    {
      id: 'compact-laminate',
      label: 'Compact Laminate (12mm HPL)',
      family: 'Nano & Solid Surface',
      origin: 'Greenlam / Merino / FunderMax',
      bestFor: ['bathroom-vanity', 'utility', 'balcony', 'bar-unit', 'crockery-unit'],
      finishes: ['Matte Stone', 'Textured Wood', 'Anti-Fingerprint'],
      desc: 'Self-supporting waterproof phenolic core for slim wet-zone counters, vanities, and exterior-grade balcony tops.',
      tier: '₹₹',
      pkgTiers: ['aadi', 'aarav'],
      defaultRate: 375,
      image: IMG.laminate,
      alt: 'Compact high-pressure laminate surface swatch',
    },

    /* Accent Stones (8) */
    {
      id: 'kota-stone',
      label: 'Kota Stone',
      family: 'Accent Stones',
      origin: 'Rajasthan, India',
      bestFor: ['flooring', 'utility', 'balcony', 'foyer', 'stairs'],
      finishes: ['Honed', 'Mirror Polished', 'Rough'],
      desc: 'Naturally cooling blue-green limestone loved for minimal homes, utility zones, staircases, and balconies.',
      tier: '₹₹',
      pkgTiers: ['aadi'],
      defaultRate: 110,
      image: IMG.villa,
      alt: 'Earthy natural stone floor extending across shaded terrace',
    },
    {
      id: 'jaisalmer-yellow',
      label: 'Jaisalmer Yellow',
      family: 'Accent Stones',
      origin: 'Rajasthan, India',
      bestFor: ['foyer', 'pooja-unit', 'flooring', 'balcony'],
      finishes: ['Polished', 'Leather', 'Sandblasted'],
      desc: 'Golden heritage limestone suited to warm foyer inlays, pooja plinths, and sun-washed accent floors.',
      tier: '₹₹',
      pkgTiers: ['aadi', 'aarav'],
      defaultRate: 155,
      image: IMG.flatlay,
      alt: 'Warm golden natural limestone sample on studio flatlay',
    },
    {
      id: 'kadappa-leather',
      label: 'Kadappa Leather Black',
      family: 'Accent Stones',
      origin: 'Andhra Pradesh, India',
      bestFor: ['foyer', 'tv-unit', 'flooring', 'balcony', 'utility'],
      finishes: ['Leather', 'River-Wash', 'Raw'],
      desc: 'Anti-skid charcoal limestone in tactile leather finish for grounded foyers, rustic baths, and calm media walls.',
      tier: '₹₹',
      pkgTiers: ['aadi'],
      defaultRate: 130,
      image: IMG.countertop,
      alt: 'Matte charcoal textured limestone surface sample',
    },
    {
      id: 'terrazzo',
      label: 'Terrazzo',
      family: 'Accent Stones',
      origin: 'Bharat Floorings / In-Situ Cement / Epoxy',
      bestFor: ['flooring', 'foyer', 'bar-unit', 'bathroom-vanity', 'crockery-unit'],
      finishes: ['Honed', 'Satin', 'Polished'],
      desc: 'Marble-chip composite customizable with brass inlays for playful café-style floors, foyers, and bar counters.',
      tier: '₹₹',
      pkgTiers: ['aadi', 'aarav'],
      defaultRate: 250,
      image: IMG.flatlay,
      alt: 'Speckled mineral and stone composite flatlay composition',
    },
    {
      id: 'travertine',
      label: 'Travertine',
      family: 'Accent Stones',
      origin: 'Italy / Turkey / India',
      bestFor: ['tv-unit', 'foyer', 'pooja-unit', 'flooring', 'bathroom-vanity'],
      finishes: ['Unfilled Rustic', 'Filled & Honed', 'Brushed'],
      desc: 'Banded earthy limestone bringing quiet-luxury warmth to living halls, TV walls, foyer plinths, and spa baths.',
      tier: '₹₹₹',
      pkgTiers: ['aarav', 'anant'],
      defaultRate: 450,
      image: IMG.villa,
      alt: 'Warm unfilled Roman travertine floor and courtyard edge',
    },
    {
      id: 'white-onyx',
      label: 'White Onyx',
      family: 'Accent Stones',
      origin: 'Translucent Natural Calcite',
      bestFor: ['pooja-unit', 'bar-unit', 'foyer', 'bathroom-vanity', 'tv-unit'],
      finishes: ['Backlit Translucent', 'Polished', 'Book-matched'],
      desc: 'Luminous translucent white calcite crafted for softly backlit pooja backdrops, bar fronts, and powder vanities.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 1750,
      image: IMG.atelier,
      alt: 'Translucent pale stone glow inside architectural studio',
    },
    {
      id: 'green-onyx',
      label: 'Green Onyx',
      family: 'Accent Stones',
      origin: 'Translucent Natural Calcite',
      bestFor: ['bar-unit', 'foyer', 'pooja-unit', 'bathroom-vanity'],
      finishes: ['Backlit Translucent', 'Polished', 'Book-matched'],
      desc: 'Translucent celadon-and-jade banded calcite creating dramatic glowing bar fronts and jewel-box vanities.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 1400,
      image: IMG.atelier,
      alt: 'Translucent mineral stone curated in design studio',
    },
    {
      id: 'honey-onyx',
      label: 'Honey Onyx',
      family: 'Accent Stones',
      origin: 'Translucent Natural Calcite',
      bestFor: ['pooja-unit', 'bar-unit', 'foyer', 'tv-unit'],
      finishes: ['Backlit Translucent', 'Polished', 'Book-matched'],
      desc: 'Warm amber-gold translucent calcite prized for serene backlit mandirs, hospitality bars, and entry panels.',
      tier: '₹₹₹₹',
      pkgTiers: ['anant'],
      defaultRate: 2400,
      image: IMG.atelier,
      alt: 'Warm honey-toned architectural stone panel detail',
    },
  ].map((s) => ({ ...s, looks: [...s.finishes] }));

  /* Shared reusable item libraries for preset steps */
  const CORE_BOARDS = {
    mdf: { id: 'mdf', label: 'MDF board', desc: 'Smooth engineered board suited to dry living and bedroom units.', tier: '₹₹', multiplier: 1.0, image: IMG.mdf, alt: 'MDF engineered wood board swatch' },
    hdhmr: { id: 'hdhmr', label: 'HDHMR', desc: 'Dense moisture-resistant fibreboard ideal for tall shutters and crisp routing.', tier: '₹₹₹', multiplier: 1.14, image: IMG.hdhmr, alt: 'HDHMR high-density moisture-resistant board swatch' },
    bwr: { id: 'bwr', label: 'BWR plywood', desc: 'Boiling-water-resistant plywood for everyday home cabinetry.', tier: '₹₹₹', multiplier: 1.22, image: IMG.bwr, alt: 'BWR plywood sheet edge swatch' },
    bwp: { id: 'bwp', label: 'BWP marine plywood', desc: 'Marine-grade waterproof plywood for wet zones and coastal homes.', tier: '₹₹₹₹', multiplier: 1.28, image: IMG.bwp, alt: 'Thick BWP marine plywood layered corner swatch' },
    pvc: { id: 'pvc', label: 'PVC / WPC board', desc: 'Termite- and water-proof synthetic core designed for wet vanities and utility bases.', tier: '₹₹', multiplier: 0.96, image: IMG.mdf, alt: 'Moisture-proof synthetic cabinet board sample' },
  };

  const FINISHES = {
    laminate: { id: 'laminate', label: 'Decorative laminate', desc: 'Hard-wearing, easy-clean surface in matte, suede, or woodgrain looks.', looks: ['Matte', 'Suede', 'Woodgrain'], tier: '₹₹', multiplier: 1.0, image: IMG.laminate, alt: 'Decorative laminate finish swatches' },
    membrane: { id: 'membrane', label: 'Membrane / PVC foil', desc: 'Seamless wrapped shutters supporting classic moulded and shaker profiles.', looks: ['Matte', 'Classic groove'], tier: '₹₹', multiplier: 1.12, image: IMG.hinged, alt: 'Seamless routed membrane shutter surface' },
    acrylic: { id: 'acrylic', label: 'High-gloss acrylic', desc: 'Mirror-smooth, UV-stable finish that reflects light cleanly across rooms.', looks: ['Gloss', 'Soft matte'], tier: '₹₹₹', multiplier: 1.28, image: IMG.acrylic, alt: 'High-gloss acrylic shutter sample' },
    veneer: { id: 'veneer', label: 'Natural wood veneer', desc: 'Real timber grain sealed in clear matte polish for architectural warmth.', looks: ['Walnut', 'Oak', 'Teak'], tier: '₹₹₹₹', multiplier: 1.45, image: IMG.veneer, alt: 'Natural timber veneer panel swatch' },
    pu: { id: 'pu', label: 'PU / Duco paint', desc: 'Spray-finished silky lacquer in bespoke studio colours with seamless edges.', looks: ['Matte', 'Satin', 'Gloss'], tier: '₹₹₹₹', multiplier: 1.52, image: IMG.paint, alt: 'Smooth PU painted cabinet swatch' },
    flutedGlass: { id: 'fluted-glass', label: 'Glass + aluminium frame', desc: 'Clear, tinted, or fluted glass doors housed in slim black or champagne frames.', looks: ['Fluted', 'Tinted bronze', 'Clear'], tier: '₹₹₹₹', multiplier: 1.42, image: IMG.wardrobe, alt: 'Slim metal-framed glass cabinet shutters' },
  };

  function pickStoneItems(ids, { includeNone = false, noneLabel = 'No stone add-on', noneDesc = 'Keep laminate, wood, or painted surface only without a stone upgrade.', scale = 1, flatSqft = 0 } = {}) {
    const items = [];
    if (includeNone) {
      items.push({
        id: 'no-stone',
        label: noneLabel,
        desc: noneDesc,
        tier: '₹₹',
        family: 'None',
        looks: ['Standard'],
        finishes: ['Standard'],
        origin: 'Standard finish',
        defaultRate: 0,
        image: IMG.flatlay,
        alt: 'Clean laminate and wood finish board without stone',
      });
    }
    for (const id of ids) {
      const s = STONES.find((x) => x.id === id);
      if (!s) continue;
      const computed = flatSqft > 0 ? Math.round((s.defaultRate * flatSqft) / 50) * 50 : Math.round(s.defaultRate * scale);
      items.push({
        id: s.id,
        label: s.label,
        family: s.family,
        origin: s.origin,
        bestFor: [...s.bestFor],
        finishes: [...s.finishes],
        looks: [...s.finishes],
        desc: s.desc,
        tier: s.tier,
        pkgTiers: [...s.pkgTiers],
        defaultRate: computed,
        image: s.image,
        alt: s.alt,
      });
    }
    return items;
  }

  function makeStepPrices(steps, overrides = {}) {
    const out = {};
    for (const step of steps) {
      if (step.pricingMode === 'none' || !Array.isArray(step.items) || !step.items.length) continue;
      const map = {};
      for (const item of step.items) {
        if (overrides[step.id] && Object.prototype.hasOwnProperty.call(overrides[step.id], item.id)) {
          map[item.id] = overrides[step.id][item.id];
        } else if (step.pricingMode === 'multiplier') {
          map[item.id] = typeof item.multiplier === 'number' ? item.multiplier : 1;
        } else if (step.pricingMode === 'rate' || step.pricingMode === 'addon_flat' || step.pricingMode === 'addon_per_unit') {
          map[item.id] = typeof item.defaultRate === 'number' ? item.defaultRate : 0;
        } else {
          map[item.id] = 0;
        }
      }
      out[step.id] = map;
    }
    return out;
  }

  function buildPreset(cfg) {
    const steps = cfg.steps;
    const stepPrices = makeStepPrices(steps, cfg.priceOverrides);
    return {
      id: cfg.id,
      presetId: cfg.id,
      title: cfg.title,
      text: cfg.text,
      group: cfg.group,
      image: cfg.image,
      alt: cfg.alt,
      roomHint: cfg.roomHint || '',
      measure: cfg.measure,
      steps,
      defaultPricing: {
        baseRate: cfg.baseRate,
        minVal: Math.max(1, Number(cfg.measure.min) || 1),
        maxVal: Math.max(Number(cfg.measure.min) || 1, Number(cfg.measure.max) || 500),
        packageFactors: cfg.packageFactors || { aadi: 0.9, aarav: 1.15, anant: 1.52 },
        stepPrices,
      },
    };
  }

  /* ------------------------------------------------------------------------
     22 Indian Interior Preset Categories (Synthesized from Livspace,
     HomeLane, DesignCafe & Bonito benchmarks + Stone Library)
     ------------------------------------------------------------------------ */
  const PRESETS = [
    /* 1. Foyer Unit (modular, area_sqft, stone step) */
    buildPreset({
      id: 'foyer',
      title: 'Foyer Unit',
      text: 'Entry console, shoe storage, bench seating and welcoming stone or fluted accents.',
      group: 'modular',
      image: IMG.after,
      alt: 'Clean modern entryway living hall with sleek wall console',
      roomHint: 'Main entrance',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 6, max: 120, defaultA: 4, defaultB: 7, defaultQty: 1, allowCount: false, countMin: 1, countMax: 4, defaultCount: 1, qtyLabel: 'Units' },
      baseRate: 1350,
      packageFactors: { aadi: 0.9, aarav: 1.15, anant: 1.55 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Elevation size', help: 'Enter the visible width and height of your foyer unit.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'layout', type: 'pick', label: 'Foyer layout', help: 'Pick the configuration that fits your entrance corridor.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'compact-console', label: 'Compact console', desc: 'Wall-mounted drop-zone shelf with slim drawers for keys and mail.', tier: '₹₹', multiplier: 0.9, image: IMG.after, alt: 'Compact entryway console table' },
            { id: 'shoe-bench', label: 'Shoe cabinet & bench', desc: 'Cushioned seating ledge paired with ventilated closed shoe storage.', tier: '₹₹₹', multiplier: 1.0, image: IMG.wardrobe, alt: 'Built-in entry storage with bench' },
            { id: 'full-entry', label: 'Full entryway wall', desc: 'Tall storage, concealed mirror panel, seating niche, and accent backdrop.', tier: '₹₹₹₹', multiplier: 1.25, image: IMG.heroLiving, alt: 'Full-height modern foyer panelling' },
          ],
        },
        {
          id: 'material', type: 'material', label: 'Core board', help: 'Moisture resistance matters near front doors and wet umbrellas.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [CORE_BOARDS.mdf, CORE_BOARDS.hdhmr, CORE_BOARDS.bwr, CORE_BOARDS.bwp],
        },
        {
          id: 'finish', type: 'finish', label: 'Shutter finish', help: 'Match your living hall palette or make a warm timber statement.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.membrane, FINISHES.acrylic, FINISHES.veneer, FINISHES.pu],
        },
        {
          id: 'stone', type: 'stone', label: 'Stone inlay or bench top', help: 'Optional natural or sintered stone for the console top, plinth, or back panel.', pricingMode: 'addon_per_unit', required: false, maxQty: 1,
          items: pickStoneItems(['kota-stone', 'jaisalmer-yellow', 'kadappa-leather', 'steel-grey', 'viscon-white', 'terrazzo', 'dyna-royal', 'botticino-marble', 'travertine', 'nexion-sintered', 'italian-statuario', 'patagonia-quartzite', 'white-onyx'], { includeNone: true, scale: 0.45 }),
        },
        {
          id: 'addons', type: 'multi', label: 'Foyer add-ons', help: 'Optional lighting, seating, and storage details.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'bench-cushion', label: 'Cushioned bench seat', desc: 'High-density foam pad upholstered in easy-clean fabric.', tier: '₹₹', defaultRate: 5500, image: IMG.furnishing, alt: 'Upholstered bench fabric swatch' },
            { id: 'backlit-mirror', label: 'Backlit entry mirror', desc: 'Frameless arched or rectangular mirror with warm perimeter glow.', tier: '₹₹₹', defaultRate: 8500, image: IMG.dressing, alt: 'Backlit wall mirror detail' },
            { id: 'louver-shutters', label: 'Ventilated louver doors', desc: 'Slatted door fronts allowing airflow through closed shoe racks.', tier: '₹₹', defaultRate: 4200, image: IMG.veneer, alt: 'Slatted wood louver door finish' },
            { id: 'profile-led', label: 'Profile LED strip', desc: 'Concealed warm under-shelf and plinth lighting.', tier: '₹₹', defaultRate: 3800, image: IMG.profile, alt: 'Warm concealed linear LED profile' },
          ],
        },
      ],
    }),

    /* 2. TV & Media Unit (feature, area_sqft, stone step) */
    buildPreset({
      id: 'tv-unit',
      title: 'TV & Media Unit',
      text: 'Floating consoles, fluted wall panels, stone slabs and concealed wiring.',
      group: 'feature',
      image: IMG.after,
      alt: 'Minimal living room featuring a floating TV console against calm wall finish',
      roomHint: 'Living or bedroom',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 12, max: 200, defaultA: 8, defaultB: 7, defaultQty: 1, allowCount: true, countMin: 1, countMax: 5, defaultCount: 1, qtyLabel: 'TV walls' },
      baseRate: 1100,
      packageFactors: { aadi: 0.88, aarav: 1.15, anant: 1.58 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Media wall size', help: 'Enter the width and height of the TV unit and back panel.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'layout', type: 'pick', label: 'TV layout', help: 'Choose between a clean floating ledge and a floor-to-ceiling display.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'floating-console', label: 'Floating console', desc: 'Sleek suspended drawer console with clean wall mount wiring.', tier: '₹₹', multiplier: 0.82, image: IMG.after, alt: 'Suspended floating media console' },
            { id: 'console-panel', label: 'Console + feature panel', desc: 'Low storage deck framed by a backlit panelling backdrop.', tier: '₹₹₹', multiplier: 1.0, image: IMG.heroLiving, alt: 'Media console paired with vertical feature panelling' },
            { id: 'full-display', label: 'Full-wall display unit', desc: 'Concealed tall shelves, soundbar niche, and wrap-around framing.', tier: '₹₹₹₹', multiplier: 1.32, image: IMG.study, alt: 'Full-height living media and display wall' },
          ],
        },
        {
          id: 'finish', type: 'finish', label: 'Console & panel finish', help: 'Pair calm matte cabinetry with tactile fluted or timber details.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.acrylic, FINISHES.veneer, FINISHES.pu],
        },
        {
          id: 'stone', type: 'stone', label: 'Stone backdrop slab', help: 'Optional full-wall marble, travertine, porcelain, or backlit stone behind the TV.', pricingMode: 'addon_per_unit', required: false, maxQty: 1,
          items: pickStoneItems(['kadappa-leather', 'morbi-porcelain', 'indian-satvario', 'viscon-white', 'nexion-sintered', 'travertine', 'dyna-royal', 'grey-william', 'michael-angelo', 'laminam-sintered', 'neolith-sintered', 'italian-statuario', 'patagonia-quartzite', 'white-onyx', 'honey-onyx'], { includeNone: true, noneLabel: 'No stone backdrop', scale: 0.75 }),
        },
        {
          id: 'addons', type: 'multi', label: 'Media add-ons', help: 'Conceal cables and layer soft evening light.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'cable-raceway', label: 'Concealed cable channel', desc: 'Internal conduit keeping set-top, HDMI, and power wires hidden.', tier: '₹₹', defaultRate: 3200, image: IMG.handles, alt: 'Concealed hardware and cable trim detail' },
            { id: 'led-backlighting', label: 'LED wall backlighting', desc: 'Warm dimmable perimeter strip casting gentle bias light behind the screen.', tier: '₹₹', defaultRate: 5200, image: IMG.cove, alt: 'Warm ambient LED cove glow' },
            { id: 'soundbar-ledge', label: 'Soundbar floating shelf', desc: 'Reinforced slim shelf sized for soundbar and media box.', tier: '₹₹', defaultRate: 4500, image: IMG.veneer, alt: 'Floating timber media ledge' },
            { id: 'display-tower', label: 'Glass display side tower', desc: 'Slim vertical vitrine with tinted glass and warm shelf spots.', tier: '₹₹₹₹', defaultRate: 18500, image: IMG.wardrobe, alt: 'Illuminated tinted glass display tower' },
          ],
        },
      ],
    }),

    /* 3. Pooja & Mandir Unit (feature, unit_count, stone step) */
    buildPreset({
      id: 'pooja-unit',
      title: 'Pooja & Mandir Unit',
      text: 'Serene wall-mounted mandirs, standing shrines and carved jali pooja rooms.',
      group: 'feature',
      image: IMG.atelier,
      alt: 'Calm studio composition highlighting warm light and stone details',
      roomHint: 'Living niche or pooja room',
      measure: { model: 'unit_count', unitLabel: 'unit', min: 1, max: 3, defaultA: 1, defaultB: 1, defaultQty: 1, allowCount: false, countMin: 1, countMax: 3, defaultCount: 1, qtyLabel: 'Units' },
      baseRate: 24000,
      packageFactors: { aadi: 0.88, aarav: 1.15, anant: 1.6 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Number of mandir units', help: 'Count how many pooja units you want quoted.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'format', type: 'pick', label: 'Mandir format', help: 'Choose the footprint that fits your sanctuary space.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'wall-mount', label: 'Wall-mounted ledge', desc: 'Compact suspended altar with diya pull-out and samagri drawer.', tier: '₹₹', multiplier: 0.85, image: IMG.atelier, alt: 'Compact warm wall-mounted mandir design' },
            { id: 'floor-cabinet', label: 'Standing pooja cabinet', desc: 'Floor-standing unit with lower storage, arch backdrop, and lighting.', tier: '₹₹₹', multiplier: 1.38, image: IMG.atelier, alt: 'Floor-standing timber pooja cabinet' },
            { id: 'full-cabin', label: 'Full pooja cabin & doors', desc: 'Floor-to-ceiling shrine framed with folding jali doors and stone plinth.', tier: '₹₹₹₹', multiplier: 2.35, image: IMG.heroLiving, alt: 'Full-height architectural sanctuary alcove' },
          ],
        },
        {
          id: 'finish', type: 'finish', label: 'Cabinet finish', help: 'Classic timber veneers, satin PU, or calm matte laminates.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.membrane, FINISHES.veneer, FINISHES.pu],
        },
        {
          id: 'stone', type: 'stone', label: 'Backdrop or plinth stone', help: 'Upgrade the sacred backdrop or diya platform with natural marble, Corian, or backlit onyx.', pricingMode: 'addon_flat', required: false, maxQty: 1,
          items: pickStoneItems(['banswara-marble', 'jaisalmer-yellow', 'black-galaxy', 'nano-white', 'makrana-albeta', 'travertine', 'corian-solid', 'italian-statuario', 'patagonia-quartzite', 'white-onyx', 'green-onyx', 'honey-onyx'], { includeNone: true, noneLabel: 'Standard laminate/wood back', flatSqft: 10 }),
        },
        {
          id: 'addons', type: 'multi', label: 'Mandir add-ons', help: 'Optional doors, lighting, and brass accents.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'cnc-jali-doors', label: 'Folding CNC jali doors', desc: 'Intricately routed pattern doors on soft-close brass or steel hinges.', tier: '₹₹₹', defaultRate: 11500, image: IMG.atelier, alt: 'Decorative patterned architectural screen' },
            { id: 'backlit-panel', label: 'Warm backlit diffuser', desc: 'Even warm LED glow behind translucent onyx, Corian, or jali.', tier: '₹₹₹', defaultRate: 8500, image: IMG.cove, alt: 'Soft warm backlit glow behind panel' },
            { id: 'diya-tray', label: 'Stone-clad diya pull-out', desc: 'Heat-safe sliding tray lined for daily diyas and incense.', tier: '₹₹', defaultRate: 3800, image: IMG.countertop, alt: 'Heat-resistant stone pull-out tray' },
            { id: 'brass-bells', label: 'Brass bells & trim set', desc: 'Brushed brass hanging bells and slim decorative inlay border.', tier: '₹₹₹', defaultRate: 5200, image: IMG.handles, alt: 'Warm brushed brass hardware detail' },
          ],
        },
      ],
    }),

    /* 4. Crockery Unit (modular, area_sqft, stone step) */
    buildPreset({
      id: 'crockery-unit',
      title: 'Crockery Unit',
      text: 'Dining sideboards, fluted glass vitrines and stone-topped serving counters.',
      group: 'modular',
      image: IMG.dining,
      alt: 'Elegant dining room ideal for built-in sideboard and crockery display',
      roomHint: 'Dining room',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 10, max: 140, defaultA: 5, defaultB: 7, defaultQty: 1, allowCount: false, countMin: 1, countMax: 3, defaultCount: 1, qtyLabel: 'Units' },
      baseRate: 1450,
      packageFactors: { aadi: 0.9, aarav: 1.12, anant: 1.48 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Elevation size', help: 'Enter the width and height of the crockery cabinet.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'layout', type: 'pick', label: 'Cabinet style', help: 'Select a low serving credenza or full-height glass display.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'sideboard', label: 'Low sideboard', desc: 'Waist-height dining counter with deep cutlery and platter drawers.', tier: '₹₹', multiplier: 0.88, image: IMG.dining, alt: 'Low dining sideboard credenza' },
            { id: 'mid-display', label: 'Mid counter + glass wall', desc: 'Serving niche framed by illuminated upper display cabinets.', tier: '₹₹₹', multiplier: 1.0, image: IMG.heroKitchen, alt: 'Combined serving counter and upper display' },
            { id: 'full-vitrine', label: 'Full-height glass display', desc: 'Floor-to-ceiling tableware showcase with closed lower storage.', tier: '₹₹₹₹', multiplier: 1.24, image: IMG.wardrobe, alt: 'Full-height glass display cabinetry' },
          ],
        },
        {
          id: 'finish', type: 'finish', label: 'Shutter finish', help: 'Pair solid matte lower cabinets with glass or veneer uppers.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.acrylic, FINISHES.veneer, FINISHES.pu, FINISHES.flutedGlass],
        },
        {
          id: 'stone', type: 'stone', label: 'Serving counter stone', help: 'Add a spill-safe stone top along the waist-height serving niche.', pricingMode: 'addon_per_unit', required: false, maxQty: 1,
          items: pickStoneItems(['steel-grey', 'black-galaxy', 'viscon-white', 'alaska-white', 'agl-quartz', 'kalingastone-quartz', 'quantra-quartz', 'botticino-marble', 'terrazzo', 'nano-white', 'corian-solid', 'caesarstone', 'taj-mahal-quartzite'], { includeNone: true, noneLabel: 'Standard laminate counter', scale: 0.35 }),
        },
        {
          id: 'addons', type: 'multi', label: 'Crockery add-ons', help: 'Internal spotlights and tailored tableware drawers.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'shelf-spots', label: 'Warm shelf spotlights', desc: 'Recessed puck lights inside glass display bays.', tier: '₹₹', defaultRate: 6200, image: IMG.profile, alt: 'Warm cabinet showcase lighting' },
            { id: 'cutlery-org', label: 'Cutlery & tray organiser', desc: 'Soft-close drawer inserts for serving spoons and linen.', tier: '₹₹', defaultRate: 4500, image: IMG.handles, alt: 'Precision drawer organiser hardware' },
            { id: 'stemware-rack', label: 'Glassware hanging rack', desc: 'Under-shelf metal rails holding wine and cocktail stems.', tier: '₹₹₹', defaultRate: 3800, image: IMG.wardrobe, alt: 'Display cabinet interior accessory' },
          ],
        },
      ],
    }),

    /* 5. Study & WFH Unit (modular, linear_ft) */
    buildPreset({
      id: 'study-unit',
      title: 'Study & WFH Unit',
      text: 'Ergonomic desks, overhead cabinets, pinboards and full library shelving.',
      group: 'modular',
      image: IMG.study,
      alt: 'Private navy library study with solid timber desk and brass shelf rails',
      roomHint: 'Study or bedroom corner',
      measure: { model: 'linear_ft', unitLabel: 'rft', min: 3, max: 20, defaultA: 5, defaultB: 1, defaultQty: 1, allowCount: true, countMin: 1, countMax: 4, defaultCount: 1, qtyLabel: 'Workstations' },
      baseRate: 5200,
      packageFactors: { aadi: 0.9, aarav: 1.12, anant: 1.48 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Desk width', help: 'Enter the total running length of the desk along the wall.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'layout', type: 'pick', label: 'Workstation layout', help: 'Pick how much vertical storage frames your desk.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'desk-pedestal', label: 'Desk & drawer pedestal', desc: 'Clean worktop with lockable file drawers and legroom.', tier: '₹₹', multiplier: 0.85, image: IMG.study, alt: 'Minimal timber desk with drawers' },
            { id: 'desk-overhead', label: 'Desk + overhead storage', desc: 'Wall cabinets and open display ledge keeping the desktop clear.', tier: '₹₹₹', multiplier: 1.18, image: IMG.study, alt: 'Study desk framed by wall storage' },
            { id: 'dual-library', label: 'Full workstation & bookshelf', desc: 'Floor-to-ceiling library joinery tailored for dual monitors or reading.', tier: '₹₹₹₹', multiplier: 1.62, image: IMG.study, alt: 'Floor-to-ceiling library shelving and desk' },
          ],
        },
        {
          id: 'material', type: 'material', label: 'Core board', help: 'Choose the structural board supporting monitors and book loads.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [CORE_BOARDS.mdf, CORE_BOARDS.hdhmr, CORE_BOARDS.bwr],
        },
        {
          id: 'finish', type: 'finish', label: 'Finish', help: 'Low-glare matte tones work best beside daylight windows.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.membrane, FINISHES.veneer, FINISHES.pu],
        },
        {
          id: 'addons', type: 'multi', label: 'Desk add-ons', help: 'Keep cords tidy and lighting easy on the eyes.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'cable-grommets', label: 'Cable grommets & power box', desc: 'Flip-up brushed desk cutout for laptop and monitor plugs.', tier: '₹₹', defaultRate: 2800, image: IMG.handles, alt: 'Recessed desk power grommet detail' },
            { id: 'pinboard-back', label: 'Fabric pinboard or pegboard', desc: 'Upholstered corkboard or modular peg panel above the desk.', tier: '₹₹', defaultRate: 4200, image: IMG.furnishing, alt: 'Woven pinboard fabric finish' },
            { id: 'task-led', label: 'Under-shelf task LED', desc: 'Anti-glare linear light bathing the writing surface evenly.', tier: '₹₹', defaultRate: 3500, image: IMG.profile, alt: 'Linear under-cabinet task lighting' },
            { id: 'keyboard-tray', label: 'Pull-out keyboard tray', desc: 'Smooth ball-bearing sliding tray below the main slab.', tier: '₹₹', defaultRate: 2400, image: IMG.mdf, alt: 'Compact sliding cabinet tray' },
          ],
        },
      ],
    }),

    /* 6. Dressing & Vanity Table (modular, unit_count) */
    buildPreset({
      id: 'dressing-unit',
      title: 'Dressing & Vanity Table',
      text: 'LED touch mirrors, velvet jewellery drawers and walk-in dressing counters.',
      group: 'modular',
      image: IMG.dressing,
      alt: 'Lit dressing room featuring illuminated mirror, vanity table and open wardrobe',
      roomHint: 'Bedroom or walk-in',
      measure: { model: 'unit_count', unitLabel: 'unit', min: 1, max: 5, defaultA: 1, defaultB: 1, defaultQty: 1, allowCount: false, countMin: 1, countMax: 5, defaultCount: 1, qtyLabel: 'Dressers' },
      baseRate: 22000,
      packageFactors: { aadi: 0.9, aarav: 1.12, anant: 1.48 },
      steps: [
        {
          id: 'size', type: 'size', label: 'How many dressers?', help: 'Count each bedroom or walk-in dressing table.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'layout', type: 'pick', label: 'Dresser style', help: 'Select compact wall ledge or full walk-in vanity counter.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'wall-ledge', label: 'Wall-hung slim mirror & ledge', desc: 'Space-saving floating shelf with tall mirror and shallow tray.', tier: '₹₹', multiplier: 0.78, image: IMG.dressing, alt: 'Slim wall-mounted dressing ledge' },
            { id: 'wardrobe-adjacent', label: 'Wardrobe-side dresser', desc: 'Three-foot counter with mirror storage and cosmetic drawers.', tier: '₹₹₹', multiplier: 1.0, image: IMG.heroBed, alt: 'Bedroom dresser nestled beside built-in wardrobe' },
            { id: 'walkin-vanity', label: 'Walk-in vanity counter', desc: 'Generous seated beauty bar framed with layered storage and lights.', tier: '₹₹₹₹', multiplier: 1.58, image: IMG.dressing, alt: 'Full walk-in vanity dressing counter' },
          ],
        },
        {
          id: 'finish', type: 'finish', label: 'Finish', help: 'Coordinate effortlessly with your wardrobe shutters.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.acrylic, FINISHES.veneer, FINISHES.pu],
        },
        {
          id: 'addons', type: 'multi', label: 'Dresser add-ons', help: 'Tailored organisers and salon-grade mirror lighting.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'arch-led-mirror', label: 'Arch LED touch mirror', desc: 'Sensor-controlled backlit mirror in warm or neutral daylight tone.', tier: '₹₹₹', defaultRate: 7800, image: IMG.dressing, alt: 'Illuminated arch dressing mirror' },
            { id: 'velvet-tray', label: 'Velvet jewellery organiser', desc: 'Divided soft-lined drawer tray protecting watches and rings.', tier: '₹₹', defaultRate: 4200, image: IMG.handles, alt: 'Luxury interior drawer fitting' },
            { id: 'pouffe-stool', label: 'Tuck-in cushioned stool', desc: 'Compact upholstered dressing stool sized neatly under the ledge.', tier: '₹₹', defaultRate: 5200, image: IMG.sofa, alt: 'Compact curved upholstered seating' },
            { id: 'tool-socket', label: 'Hair-tool socket recess', desc: 'Concealed heat-safe plug point inside a side cubby.', tier: '₹₹', defaultRate: 2600, image: IMG.hdhmr, alt: 'Integrated side drawer alcove' },
          ],
        },
      ],
    }),

    /* 7. Home Bar Unit (feature, unit_count, stone step) */
    buildPreset({
      id: 'bar-unit',
      title: 'Home Bar Unit',
      text: 'Compact wall bars, cocktail credenzas and glowing backlit stone counters.',
      group: 'feature',
      image: IMG.dining,
      alt: 'Warm dining lounge suited for bespoke cocktail bar cabinet',
      roomHint: 'Living or dining corner',
      measure: { model: 'unit_count', unitLabel: 'unit', min: 1, max: 3, defaultA: 1, defaultB: 1, defaultQty: 1, allowCount: false, countMin: 1, countMax: 3, defaultCount: 1, qtyLabel: 'Bar units' },
      baseRate: 38000,
      packageFactors: { aadi: 0.9, aarav: 1.15, anant: 1.6 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Number of bar units', help: 'Select how many home bar installations to quote.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'format', type: 'pick', label: 'Bar format', help: 'Choose from a sleek floating wall bar to a full lounge tower.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'wall-bar', label: 'Compact wall bar', desc: 'Space-smart wall-mounted liquor cabinet with fold-down pouring shelf.', tier: '₹₹', multiplier: 0.85, image: IMG.dining, alt: 'Compact modern wall-mounted bar cabinet' },
            { id: 'credenza-bar', label: 'Countertop credenza', desc: 'Serving counter with bottle bays, upper shelves, and moody mirror back.', tier: '₹₹₹', multiplier: 1.2, image: IMG.island, alt: 'Stone-topped entertaining bar credenza' },
            { id: 'full-tower', label: 'Full home bar tower', desc: 'Floor-to-ceiling entertaining hub with mini-fridge recess and display vitrine.', tier: '₹₹₹₹', multiplier: 1.92, image: IMG.kitchen, alt: 'Architectural full-height home bar joinery' },
          ],
        },
        {
          id: 'finish', type: 'finish', label: 'Cabinet finish', help: 'Deep veneers, smoked glass, or velvety matte lacquers anchor entertaining corners.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.veneer, FINISHES.pu, FINISHES.flutedGlass],
        },
        {
          id: 'stone', type: 'stone', label: 'Bar counter or backlit front', help: 'Choose stain-safe quartz, granite, dramatic quartzite, or glowing backlit onyx.', pricingMode: 'addon_flat', required: false, maxQty: 1,
          items: pickStoneItems(['steel-grey', 'black-galaxy', 'absolute-black', 'terrazzo', 'kalingastone-quartz', 'quantra-quartz', 'botticino-marble', 'grey-william', 'corian-solid', 'caesarstone', 'taj-mahal-quartzite', 'blue-macaubas', 'patagonia-quartzite', 'green-onyx', 'white-onyx', 'honey-onyx'], { includeNone: true, noneLabel: 'Standard wood/laminate top', flatSqft: 8 }),
        },
        {
          id: 'addons', type: 'multi', label: 'Bar add-ons', help: 'Curated lighting, glass racks, and bottle storage.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'mirror-back', label: 'Tinted mirror backdrop', desc: 'Bronze or smoked antique mirror adding instant depth behind bottles.', tier: '₹₹₹', defaultRate: 9500, image: IMG.wardrobe, alt: 'Tinted smoked bronze mirror finish' },
            { id: 'bottle-pullout', label: 'Bottle grid pull-out', desc: 'Heavy-duty soft-close rack organised for upright bottles.', tier: '₹₹', defaultRate: 7200, image: IMG.handles, alt: 'Heavy-duty bottle rack hardware' },
            { id: 'wine-racks', label: 'Stemware & wine racks', desc: 'Suspended glass channels paired with horizontal bottle cradles.', tier: '₹₹', defaultRate: 4800, image: IMG.dining, alt: 'Suspended glassware rail detail' },
            { id: 'fridge-niche', label: 'Mini-fridge ventilated niche', desc: 'Finished alcove with concealed rear airflow slot and socket.', tier: '₹₹₹', defaultRate: 8500, image: IMG.kitchen, alt: 'Integrated appliance recess cabinetry' },
          ],
        },
      ],
    }),

    /* 8. Loft Storage (modular, area_sqft) */
    buildPreset({
      id: 'loft',
      title: 'Loft Storage',
      text: 'Overhead shutters above wardrobes, kitchens or passages — billed on face area only.',
      group: 'modular',
      image: IMG.wardrobe,
      alt: 'Floor-to-ceiling built-in storage reaching overhead loft space',
      roomHint: 'Above wardrobes, kitchen or passage',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 6, max: 180, defaultA: 7, defaultB: 2, defaultQty: 1, allowCount: true, countMin: 1, countMax: 6, defaultCount: 1, qtyLabel: 'Lofts' },
      baseRate: 1050,
      packageFactors: { aadi: 0.9, aarav: 1.1, anant: 1.4 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Shutter face size', help: 'Enter only the visible width and height of the loft shutters.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'material', type: 'material', label: 'Frame & shutter board', help: 'Choose engineered board or plywood matched to your room.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [CORE_BOARDS.mdf, CORE_BOARDS.hdhmr, CORE_BOARDS.bwr, CORE_BOARDS.bwp],
        },
        {
          id: 'finish', type: 'finish', label: 'Shutter finish', help: 'Match your existing wardrobe or wall colour seamlessly.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.membrane, FINISHES.acrylic, FINISHES.pu],
        },
        {
          id: 'addons', type: 'multi', label: 'Loft hardware', help: 'Optional stays and framing for heavy seasonal luggage.', pricingMode: 'addon_flat', required: false, maxQty: 3,
          items: [
            { id: 'hydraulic-stays', label: 'Gas-lift hydraulic stays', desc: 'Effortless upward-opening hinges that hold shutters safely open.', tier: '₹₹', defaultRate: 4200, image: IMG.handles, alt: 'Soft-close loft hydraulic stay hardware' },
            { id: 'loft-fascia', label: 'Flush box fascia frame', desc: 'Clean trim frame concealing ceiling slope variations.', tier: '₹₹', defaultRate: 2800, image: IMG.laminate, alt: 'Clean aligned cabinet fascia trim' },
            { id: 'internal-divider', label: 'Internal shelf divider', desc: 'Extra structural partition separating suitcases and linens.', tier: '₹₹', defaultRate: 2200, image: IMG.hdhmr, alt: 'Internal storage shelf board' },
          ],
        },
      ],
    }),

    /* 9. Shoe Rack (modular, area_sqft) */
    buildPreset({
      id: 'shoe-rack',
      title: 'Shoe Rack',
      text: 'Slim wall-hung racks, seated entry benches and floor-to-ceiling shoe towers.',
      group: 'modular',
      image: IMG.hinged,
      alt: 'Clean hinged modular cabinet finish suitable for enclosed shoe storage',
      roomHint: 'Foyer or corridor',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 6, max: 60, defaultA: 4, defaultB: 3, defaultQty: 1, allowCount: false, countMin: 1, countMax: 3, defaultCount: 1, qtyLabel: 'Shoe racks' },
      baseRate: 1250,
      packageFactors: { aadi: 0.9, aarav: 1.12, anant: 1.42 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Cabinet face size', help: 'Enter width and height of your built-in shoe cabinet.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'style', type: 'pick', label: 'Shoe rack style', help: 'Pick the height and seating setup for your corridor.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'slim-wall', label: 'Slim wall-hung rack', desc: 'Narrow depth tilt-out profile suited to compact apartment foyers.', tier: '₹₹', multiplier: 0.95, image: IMG.hinged, alt: 'Slim enclosed foyer cabinet' },
            { id: 'low-bench', label: 'Low bench rack', desc: 'Comfortable seat height for lacing shoes with closed pairs underneath.', tier: '₹₹₹', multiplier: 1.05, image: IMG.after, alt: 'Low seating bench cabinet' },
            { id: 'tall-tower', label: 'Floor-to-ceiling tower', desc: 'High-capacity family storage with separate boots and daily shelves.', tier: '₹₹₹', multiplier: 1.18, image: IMG.wardrobe, alt: 'Tall modular storage tower' },
          ],
        },
        {
          id: 'finish', type: 'finish', label: 'Finish', help: 'Scuff-friendly laminates stand up best to daily footwear.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.membrane, FINISHES.pu],
        },
        {
          id: 'addons', type: 'multi', label: 'Shoe rack add-ons', help: 'Airflow louvers, tilt trays, and drop-zone drawers.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'louver-doors', label: 'Louvered ventilation doors', desc: 'Slatted fronts letting shoes air naturally behind closed doors.', tier: '₹₹', defaultRate: 3600, image: IMG.veneer, alt: 'Breathable slatted wood cabinet door' },
            { id: 'tilt-trays', label: 'Tilt-out shoe mechanisms', desc: 'Space-saving hinged trays doubling narrow-corridor capacity.', tier: '₹₹', defaultRate: 4400, image: IMG.handles, alt: 'Compact steel shoe rack mechanism' },
            { id: 'cushion-top', label: 'Bench cushion top', desc: 'Removable washable fabric seat pad fitted across the rack.', tier: '₹₹', defaultRate: 3800, image: IMG.furnishing, alt: 'Durable upholstered seat fabric' },
          ],
        },
      ],
    }),

    /* 10. Kids Room (modular, unit_count) */
    buildPreset({
      id: 'kids-room',
      title: 'Kids Room',
      text: 'Storage beds, study corners, safe rounded finishes and playful wall accents.',
      group: 'modular',
      image: IMG.bedSuite,
      alt: 'Bright bedroom suite framed with calm built-in furniture',
      roomHint: 'Kids bedroom',
      measure: { model: 'unit_count', unitLabel: 'room', min: 1, max: 3, defaultA: 1, defaultB: 1, defaultQty: 1, allowCount: false, countMin: 1, countMax: 3, defaultCount: 1, qtyLabel: 'Rooms' },
      baseRate: 95000,
      packageFactors: { aadi: 0.88, aarav: 1.15, anant: 1.52 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Number of kids rooms', help: 'Select how many kids bedrooms to budget together.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'bundle', type: 'pick', label: 'Scope bundle', help: 'Choose which built-ins are included in the room package.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'bed-study', label: 'Bed + study desk', desc: 'Custom storage bed paired with a study ledge and overhead cubbies.', tier: '₹₹', multiplier: 0.85, image: IMG.bedSuite, alt: 'Compact bed and desk bedroom setup' },
            { id: 'bed-wardrobe-study', label: 'Bed + wardrobe + study', desc: 'Complete growing-years suite sized for books, toys, and clothes.', tier: '₹₹₹', multiplier: 1.35, image: IMG.heroBed, alt: 'Full bedroom suite with wardrobe and built-in furniture' },
            { id: 'full-themed', label: 'Full themed room', desc: 'Custom bunk or canopy bed, wardrobe, study zone, and accent wall styling.', tier: '₹₹₹₹', multiplier: 1.85, image: IMG.bedroom, alt: 'Designed bedroom featuring custom wall finish and joinery' },
          ],
        },
        {
          id: 'bed-type', type: 'pick', label: 'Bed format', help: 'Match sleepover needs and floor space.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'single-storage', label: 'Single bed with drawers', desc: 'Easy-pull under-bed drawers for toys and spare bedding.', tier: '₹₹', multiplier: 1.0, image: IMG.bedSuite, alt: 'Low storage bed layout' },
            { id: 'trundle-bed', label: 'Pull-out trundle bed', desc: 'Hidden second mattress tucked neatly underneath for siblings or guests.', tier: '₹₹₹', multiplier: 1.16, image: IMG.heroBed, alt: 'Space-saving twin sleep layout' },
            { id: 'bunk-bed', label: 'Bunk bed with stair storage', desc: 'Two stacked beds with integrated side drawers and safety guard rail.', tier: '₹₹₹₹', multiplier: 1.32, image: IMG.bedroom, alt: 'Custom elevated bedroom carpentry' },
          ],
        },
        {
          id: 'finish', type: 'finish', label: 'Child-safe finish', help: 'Rounded edges and wipeable matte finishes handle daily play.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.membrane, FINISHES.pu],
        },
        {
          id: 'addons', type: 'multi', label: 'Play & study add-ons', help: 'Easy-to-update creative touches.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'mural-wall', label: 'Theme wallpaper or mural wall', desc: 'Playful illustrated or soothing pastel wall accent for one wall.', tier: '₹₹₹', defaultRate: 18500, image: IMG.wallpaper, alt: 'Decorative patterned feature wallpaper' },
            { id: 'toy-cube', label: 'Low toy-cube organiser', desc: 'Child-height open cubbies encouraging independent tidying.', tier: '₹₹', defaultRate: 12000, image: IMG.mdf, alt: 'Modular open storage board' },
            { id: 'chalk-panel', label: 'Chalkboard / magnetic panel', desc: 'Wipe-clean creative zone beside the study desk.', tier: '₹₹', defaultRate: 6500, image: IMG.paint, alt: 'Matte wipe-clean painted wall finish' },
          ],
        },
      ],
    }),

    /* 11. Bathroom Vanity (wet, unit_count, stone step) */
    buildPreset({
      id: 'bathroom-vanity',
      title: 'Bathroom Vanity',
      text: 'Moisture-proof under-sink cabinets, stone tops and illuminated mirror storage.',
      group: 'wet',
      image: IMG.dressing,
      alt: 'Clean illuminated vanity counter with mirror and warm finish',
      roomHint: 'Plumbing, faucets and basins excluded',
      measure: { model: 'unit_count', unitLabel: 'vanity', min: 1, max: 6, defaultA: 1, defaultB: 1, defaultQty: 1, allowCount: false, countMin: 1, countMax: 6, defaultCount: 1, qtyLabel: 'Bathrooms' },
      baseRate: 22000,
      packageFactors: { aadi: 0.9, aarav: 1.15, anant: 1.55 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Number of vanities', help: 'Count each bathroom receiving a custom vanity cabinet.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'width', type: 'pick', label: 'Vanity width', help: 'Pick the typical counter span per bathroom.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'compact-2ft', label: 'Compact (2 ft)', desc: 'Ideal for powder rooms and guest baths with tight swing clearance.', tier: '₹₹', multiplier: 0.85, image: IMG.dressing, alt: 'Compact single-basin bathroom vanity' },
            { id: 'standard-3ft', label: 'Standard (3 ft)', desc: 'Balanced everyday basin counter with soft-close storage below.', tier: '₹₹₹', multiplier: 1.0, image: IMG.dressing, alt: 'Standard family bathroom vanity' },
            { id: 'double-5ft', label: 'Double basin (5 ft)', desc: 'Generous twin-sink master vanity with deep linen drawers.', tier: '₹₹₹₹', multiplier: 1.65, image: IMG.island, alt: 'Wide stone vanity counter layout' },
          ],
        },
        {
          id: 'material', type: 'material', label: 'Moisture-proof core', help: 'Always select wet-rated boards for humid bathroom floors.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [CORE_BOARDS.pvc, CORE_BOARDS.hdhmr, CORE_BOARDS.bwp],
        },
        {
          id: 'stone', type: 'stone', label: 'Vanity countertop stone', help: 'Choose waterproof granite, quartz, Corian, compact HPL, marble, or onyx.', pricingMode: 'addon_flat', required: false, maxQty: 1,
          items: pickStoneItems(['steel-grey', 'absolute-black', 'kashmir-white', 'viscon-white', 'alaska-white', 'agl-quartz', 'kalingastone-quartz', 'quantra-quartz', 'nano-white', 'compact-laminate', 'corian-solid', 'botticino-marble', 'grey-william', 'travertine', 'silestone', 'caesarstone', 'taj-mahal-quartzite', 'white-onyx', 'green-onyx'], { includeNone: true, noneLabel: 'Client-supplied top', noneDesc: 'Cabinetry only if basin counter is already laid.', flatSqft: 6 }),
        },
        {
          id: 'addons', type: 'multi', label: 'Vanity add-ons', help: 'Plumbing, faucets, and ceramic basins remain excluded.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'mirror-cabinet', label: 'LED mirror medicine cabinet', desc: 'Concealed shelves behind a soft-lit defogging mirror front.', tier: '₹₹₹', defaultRate: 8500, image: IMG.dressing, alt: 'Illuminated mirror cabinet' },
            { id: 'tall-linen', label: 'Tall linen tower', desc: 'Slim wet-rated column storing towels and spare toiletries.', tier: '₹₹₹', defaultRate: 14500, image: IMG.wardrobe, alt: 'Slim tall bathroom storage cabinet' },
            { id: 'drawer-upgrade', label: 'U-cut soft-close drawers', desc: 'Plumbing-friendly drawer cut-outs keeping under-sink space usable.', tier: '₹₹', defaultRate: 3800, image: IMG.handles, alt: 'Soft-close drawer rail fitting' },
          ],
        },
      ],
    }),

    /* 12. Utility & Laundry (wet, linear_ft, stone step) */
    buildPreset({
      id: 'utility',
      title: 'Utility & Laundry',
      text: 'Washing-machine counters, wet-safe cabinets, tall broom units and ceiling dryers.',
      group: 'wet',
      image: IMG.kitchen,
      alt: 'Clean modern kitchen and adjacent wet utility cabinetry',
      roomHint: 'Kitchen balcony or wash area',
      measure: { model: 'linear_ft', unitLabel: 'rft', min: 3, max: 18, defaultA: 6, defaultB: 1, defaultQty: 1, allowCount: false, countMin: 1, countMax: 2, defaultCount: 1, qtyLabel: 'Utility zones' },
      baseRate: 4200,
      packageFactors: { aadi: 0.92, aarav: 1.1, anant: 1.38 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Utility wall length', help: 'Measure the straight length housing your machine and sink.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'scope', type: 'pick', label: 'Utility scope', help: 'Match your available balcony or washroom run.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'wm-overhead', label: 'Machine counter + overheads', desc: 'Protective worktop over the washer with detergent wall cabinets.', tier: '₹₹', multiplier: 1.0, image: IMG.kitchen, alt: 'Compact appliance counter and wall cabinets' },
            { id: 'full-utility', label: 'Full utility + tall broom unit', desc: 'Adds full-height storage for mops, vacuum, and folding ironing board.', tier: '₹₹₹', multiplier: 1.34, image: IMG.wardrobe, alt: 'Tall utility and housekeeping cabinet' },
          ],
        },
        {
          id: 'material', type: 'material', label: 'Wet-safe core', help: 'Built to resist damp floors, detergent spills, and humidity.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [CORE_BOARDS.pvc, CORE_BOARDS.hdhmr, CORE_BOARDS.bwp],
        },
        {
          id: 'stone', type: 'stone', label: 'Utility countertop stone', help: 'Choose tough granite, quartz, nano white, or compact HPL for wash counters.', pricingMode: 'addon_per_unit', required: false, maxQty: 1,
          items: pickStoneItems(['sadarahalli-grey', 'tan-brown', 'steel-grey', 'black-galaxy', 'absolute-black', 'kashmir-white', 'agl-quartz', 'kalingastone-quartz', 'quantra-quartz', 'nano-white', 'compact-laminate', 'kota-stone', 'kadappa-leather', 'dekton-sintered'], { includeNone: true, noneLabel: 'Existing builder slab', scale: 2.0 }),
        },
        {
          id: 'addons', type: 'multi', label: 'Laundry add-ons', help: 'Smart space-savers for everyday chores.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'sink-cutout', label: 'Utility sink cutout & finish', desc: 'Precision slab cutout and edge sealing for a deep wash sink.', tier: '₹₹', defaultRate: 2800, image: IMG.countertop, alt: 'Finished stone counter edge' },
            { id: 'ceiling-dryer', label: 'Ceiling pulley cloth dryer', desc: 'Stainless-steel hanging bars raised cleanly out of the way.', tier: '₹₹', defaultRate: 4500, image: IMG.balcony, alt: 'Balcony utility drying setup' },
            { id: 'laundry-hamper', label: 'Pull-out laundry hamper', desc: 'Ventilated twin tilt-out basket keeping sorted clothes hidden.', tier: '₹₹', defaultRate: 6200, image: IMG.handles, alt: 'Pull-out cabinet basket hardware' },
            { id: 'tall-ironing', label: 'Fold-out ironing board', desc: 'Slim concealed drawer mechanism folding flat when stored.', tier: '₹₹₹', defaultRate: 8500, image: IMG.hinged, alt: 'Compact built-in utility cabinet' },
          ],
        },
      ],
    }),

    /* 13. Countertops & Backsplash (stones, area_sqft, PRIMARY stone rate step) */
    buildPreset({
      id: 'countertops',
      title: 'Countertops & Backsplash',
      text: 'Indian granite, branded quartz, quartzite, sintered slabs and seamless solid surfaces.',
      group: 'stones',
      image: IMG.island,
      alt: 'Veined stone kitchen island countertop crafted with crisp edge profile',
      roomHint: 'Kitchen, island, bar or dado',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 8, max: 250, defaultA: 10, defaultB: 2, defaultQty: 1, allowCount: true, countMin: 1, countMax: 4, defaultCount: 1, qtyLabel: 'Runs' },
      baseRate: 450,
      packageFactors: { aadi: 1.0, aarav: 1.0, anant: 1.0 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Slab area', help: 'Enter length and depth of your countertop or backsplash area.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'surface', type: 'pick', label: 'Application', help: 'Select where the stone is being installed.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'wet-counter', label: 'Kitchen / wet countertop', desc: 'Horizontal heavy-wear slab prepared for hob and sink cutouts.', tier: '₹₹', multiplier: 1.0, image: IMG.island, alt: 'Horizontal kitchen stone worktop' },
            { id: 'backsplash-dado', label: 'Backsplash / dado wall', desc: 'Vertical splash zone clad cleanly between lower and wall cabinets.', tier: '₹₹', multiplier: 0.92, image: IMG.heroKitchen, alt: 'Matching stone kitchen backsplash wall' },
            { id: 'waterfall-island', label: 'Waterfall island wrap', desc: 'Mitered stone cascading cleanly down both sides of an island.', tier: '₹₹₹₹', multiplier: 1.22, image: IMG.kitchen, alt: 'Seamless mitered waterfall stone island' },
          ],
        },
        {
          id: 'stone', type: 'stone', label: 'Select stone', help: 'Filter by stone family — installed mid-band rate scales directly with slab area.', pricingMode: 'rate', required: true, maxQty: 1,
          items: pickStoneItems(['sadarahalli-grey', 'tan-brown', 'steel-grey', 'viscon-white', 'alaska-white', 'black-galaxy', 'kashmir-white', 'absolute-black', 'agl-quartz', 'kalingastone-quartz', 'quantra-quartz', 'caesarstone', 'silestone', 'morbi-porcelain', 'nexion-sintered', 'laminam-sintered', 'neolith-sintered', 'dekton-sintered', 'taj-mahal-quartzite', 'patagonia-quartzite', 'nano-white', 'corian-solid']),
        },
        {
          id: 'edge', type: 'pick', label: 'Edge profile', help: 'Applied along exposed front edges of the slab.', pricingMode: 'addon_per_unit', required: false, maxQty: 1,
          items: [
            { id: 'straight-chamfer', label: 'Straight eased edge', desc: 'Crisp minimalist pencil bevel suited to modern kitchens.', tier: '₹₹', defaultRate: 45, image: IMG.countertop, alt: 'Straight clean stone edge profile' },
            { id: 'bullnose', label: 'Half / full bullnose', desc: 'Soft rounded edge preventing corner chips in busy family kitchens.', tier: '₹₹', defaultRate: 95, image: IMG.island, alt: 'Rounded stone countertop edge' },
            { id: 'mitred-thick', label: 'Mitered double-thick apron', desc: 'Seamless built-up visual slab edge for dramatic islands.', tier: '₹₹₹₹', defaultRate: 185, image: IMG.kitchen, alt: 'Thick architectural mitered island edge' },
          ],
        },
        {
          id: 'addons', type: 'multi', label: 'Fabrication add-ons', help: 'Cutouts and protection tailored to Indian cooking.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'hob-sink-cut', label: 'Hob & sink CNC cutout', desc: 'Precision undermount or flush cutout with sealed exposed edges.', tier: '₹₹', defaultRate: 3500, image: IMG.heroKitchen, alt: 'Cutout sink installation in stone slab' },
            { id: 'sealer-coat', label: 'Penetrating stain sealer', desc: 'Protective seal helping natural stones resist turmeric and oil.', tier: '₹₹', defaultRate: 2800, image: IMG.flatlay, alt: 'Stone care and finishing treatment' },
            { id: 'bookmatch', label: 'Book-match layout alignment', desc: 'Mirror-aligned slab pairing for continuous dramatic veining.', tier: '₹₹₹₹', defaultRate: 12000, image: IMG.island, alt: 'Mirrored natural stone veining match' },
          ],
        },
      ],
    }),

    /* 14. Wall Paneling (surfaces, area_sqft) */
    buildPreset({
      id: 'wall-paneling',
      title: 'Wall Paneling',
      text: 'Fluted WPC louvers, charcoal sheets, timber veneers, wainscoting and acoustic panels.',
      group: 'surfaces',
      image: IMG.living,
      alt: 'Double-height living room featuring dramatic vertical fluted walnut panelling',
      roomHint: 'Living, foyer or bed-back wall',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 15, max: 600, defaultA: 10, defaultB: 9, defaultQty: 1, allowCount: true, countMin: 1, countMax: 6, defaultCount: 1, qtyLabel: 'Walls' },
      baseRate: 280,
      packageFactors: { aadi: 0.92, aarav: 1.08, anant: 1.35 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Wall dimensions', help: 'Enter width and height of the accent wall.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'panel', type: 'material', label: 'Panel system', help: 'Pick the texture and depth that defines your room.', pricingMode: 'rate', required: true, maxQty: 1,
          items: [
            { id: 'pvc-panel', label: 'PVC wall panels', desc: 'Quick, damp-resistant budget cladding in clean wood or stone textures.', tier: '₹₹', defaultRate: 140, image: IMG.laminate, alt: 'Clean laminated wall panel texture' },
            { id: 'wpc-fluted', label: 'WPC fluted louvers', desc: 'Architectural ribbed battens adding vertical warmth behind TVs and beds.', tier: '₹₹₹', defaultRate: 260, image: IMG.ceilWood, alt: 'Slatted timber-tone fluted louvers' },
            { id: 'charcoal-sheet', label: 'Charcoal louver sheet', desc: 'Waterproof high-contrast sculpted flutes with sharp modern lines.', tier: '₹₹₹', defaultRate: 310, image: IMG.hdhmr, alt: 'Dark ribbed architectural panel finish' },
            { id: 'mdf-wainscot', label: 'Classic wainscoting / moulding', desc: 'Routed wall beading and framed trims painted seamlessly into the wall.', tier: '₹₹₹', defaultRate: 380, image: IMG.heroBed, alt: 'Classic panelled bedroom wall moulding' },
            { id: 'acoustic-fabric', label: 'Upholstered / acoustic panel', desc: 'Soft fabric-wrapped slats dampening echo inside lounges and home theatres.', tier: '₹₹₹₹', defaultRate: 480, image: IMG.furnishing, alt: 'Woven acoustic upholstery finish' },
            { id: 'pu-grooved', label: 'PU-grooved MDF wall', desc: 'Custom CNC-grooved panelling spray-finished in silky studio colour.', tier: '₹₹₹₹', defaultRate: 580, image: IMG.paint, alt: 'Smooth custom painted wall panel' },
            { id: 'veneer-ply', label: 'Natural veneer on ply', desc: 'Bespoke book-matched walnut or oak veneer architectural wall.', tier: '₹₹₹₹', defaultRate: 680, image: IMG.veneer, alt: 'Natural walnut veneer feature wall' },
          ],
        },
        {
          id: 'addons', type: 'multi', label: 'Panel trim & lighting', help: 'Clean framing and grazing light elevate texture.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'ply-backing', label: 'Levelling ply backing', desc: 'True-flat sub-frame straightening uneven plaster walls before cladding.', tier: '₹₹', defaultRate: 7500, image: IMG.mr, alt: 'Plywood sub-frame backing sheet' },
            { id: 'brass-strips', label: 'Brushed brass T-profiles', desc: 'Slim metallic inlay strips separating panel bays cleanly.', tier: '₹₹₹', defaultRate: 4800, image: IMG.handles, alt: 'Brushed brass metallic trim strip' },
            { id: 'led-graze', label: 'Concealed LED wall graze', desc: 'Warm linear profile washing soft shadows down vertical flutes.', tier: '₹₹₹', defaultRate: 6200, image: IMG.cove, alt: 'Concealed wall-grazing warm LED light' },
          ],
        },
      ],
    }),

    /* 15. Wall Painting (surfaces, area_sqft) */
    buildPreset({
      id: 'painting',
      title: 'Wall Painting',
      text: 'Fresh putty preparation, matte luxury emulsions, limewash and accent texture walls.',
      group: 'surfaces',
      image: IMG.paint,
      alt: 'Curated calm interior paint swatches ready for site execution',
      roomHint: 'Single room or full home wall area',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 80, max: 6000, defaultA: 30, defaultB: 10, defaultQty: 1, allowCount: false, countMin: 1, countMax: 1, defaultCount: 1, qtyLabel: 'Paintable area' },
      baseRate: 26,
      packageFactors: { aadi: 0.95, aarav: 1.05, anant: 1.25 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Paintable wall area', help: 'Typical full-home wall area is roughly three times carpet area.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'paint', type: 'material', label: 'Paint grade', help: 'Select finish washability, sheen, and depth.', pricingMode: 'rate', required: true, maxQty: 1,
          items: [
            { id: 'distemper', label: 'Economy distemper', desc: 'Budget-friendly smooth matte repaint suitable for rental handovers.', tier: '₹₹', defaultRate: 12, image: IMG.paint, alt: 'Light matte economy wall paint swatch' },
            { id: 'std-emulsion', label: 'Standard emulsion', desc: 'Balanced low-VOC everyday finish with gentle stain wipeability.', tier: '₹₹', defaultRate: 20, image: IMG.paint, alt: 'Calm standard interior emulsion finish' },
            { id: 'luxury-sheen', label: 'Luxury matte / Royale sheen', desc: 'Velvety rich pigment with high washability and anti-fungal shield.', tier: '₹₹₹', defaultRate: 34, image: IMG.living, alt: 'Silky luxury painted living room wall' },
            { id: 'damp-proof', label: 'Waterproof / damp-proof coat', desc: 'Elastomeric protective system suited to coastal and exterior-facing walls.', tier: '₹₹₹', defaultRate: 42, image: IMG.shell, alt: 'Protective wall primer and damp-proof coat' },
            { id: 'texture-lime', label: 'Limewash / texture finish', desc: 'Hand-trowelled mineral movement creating bespoke gallery walls.', tier: '₹₹₹₹', defaultRate: 140, image: IMG.heroLiving, alt: 'Mineral limewash plaster wall finish' },
          ],
        },
        {
          id: 'scope', type: 'pick', label: 'Surface preparation', help: 'Choose between a refresh coat and full putty preparation.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'repaint', label: 'Repaint (2 finish coats)', desc: 'Light sanding, touch-up putty, and two even coats over painted walls.', tier: '₹₹', multiplier: 0.85, image: IMG.paint, alt: 'Fresh repaint surface coating' },
            { id: 'fresh-putty', label: 'Fresh putty + primer + 2 coats', desc: 'Full skimming putty, primer sealing, and two crisp finish coats.', tier: '₹₹₹', multiplier: 1.15, image: IMG.shell, alt: 'New plaster wall prepared for painting' },
          ],
        },
        {
          id: 'addons', type: 'multi', label: 'Painting add-ons', help: 'Optional ceilings, doors, or feature walls.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'feature-wall', label: 'Single textured accent wall', desc: 'Artisanal stencil, velvet, or metallic finish on one focal wall.', tier: '₹₹₹', defaultRate: 11500, image: IMG.wallpaper, alt: 'Textured decorative accent wall' },
            { id: 'ceiling-repaint', label: 'Ceiling white refresh', desc: 'Bright matte ceiling coats unifying freshly painted walls.', tier: '₹₹', defaultRate: 6500, image: IMG.cove, alt: 'Fresh matte white false ceiling' },
            { id: 'wood-polish', label: 'Door & frame polish touch-up', desc: 'Melamine or satin enamel refresh on room doors and trims.', tier: '₹₹', defaultRate: 8500, image: IMG.veneer, alt: 'Polished natural wood door trim' },
          ],
        },
      ],
    }),

    /* 16. Wallpaper (surfaces, area_sqft) */
    buildPreset({
      id: 'wallpaper',
      title: 'Wallpaper',
      text: 'Non-woven patterns, textured vinyl, woven fabrics and custom scenic murals.',
      group: 'surfaces',
      image: IMG.wallpaper,
      alt: 'Feature dining wall dressed in textured decorative wallpaper',
      roomHint: 'Single feature wall or room',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 20, max: 600, defaultA: 10, defaultB: 9, defaultQty: 1, allowCount: true, countMin: 1, countMax: 5, defaultCount: 1, qtyLabel: 'Walls' },
      baseRate: 115,
      packageFactors: { aadi: 0.92, aarav: 1.05, anant: 1.3 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Wall size', help: 'Enter width and height — wastage for pattern matching is factored cleanly.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'paper', type: 'material', label: 'Paper tier', help: 'Higher tiers deliver richer embossing and cleanable surfaces.', pricingMode: 'rate', required: true, maxQty: 1,
          items: [
            { id: 'non-woven', label: 'Standard non-woven', desc: 'Breathable matte patterns ideal for bedrooms and quiet studies.', tier: '₹₹', defaultRate: 75, image: IMG.wallpaper, alt: 'Soft matte non-woven patterned wallpaper' },
            { id: 'textured-vinyl', label: 'Textured washable vinyl', desc: 'Durable embossed linen or plaster textures suited to dining halls.', tier: '₹₹₹', defaultRate: 125, image: IMG.wallpaper, alt: 'Embossed textured vinyl wallcovering' },
            { id: 'metallic-fabric', label: 'Metallic / woven grasscloth', desc: 'Luminous textile wallcoverings crafted for statement foyers and suites.', tier: '₹₹₹₹', defaultRate: 210, image: IMG.furnishing, alt: 'Woven textile wallcovering detail' },
            { id: 'custom-mural', label: 'Custom seamless mural', desc: 'Bespoke botanical or architectural scene printed to your exact wall.', tier: '₹₹₹₹', defaultRate: 280, image: IMG.wallpaper, alt: 'Full-wall bespoke mural wallcovering' },
          ],
        },
        {
          id: 'addons', type: 'multi', label: 'Preparation add-ons', help: 'Smooth, dry walls keep seams invisible for years.', pricingMode: 'addon_flat', required: false, maxQty: 3,
          items: [
            { id: 'wall-primer', label: 'Primer & smoothing prep', desc: 'Fresh base coat ensuring tight adhesion and clean future removal.', tier: '₹₹', defaultRate: 2800, image: IMG.paint, alt: 'Smooth primed wall surface' },
            { id: 'old-removal', label: 'Old wallpaper stripping', desc: 'Careful removal of existing peeling sheets plus glue wash.', tier: '₹₹', defaultRate: 3500, image: IMG.shell, alt: 'Stripped bare wall preparation' },
            { id: 'moisture-seal', label: 'Moisture-barrier sealer', desc: 'Recommended on outer walls prone to monsoon dampness.', tier: '₹₹', defaultRate: 4200, image: IMG.shell, alt: 'Protective wall sealing coat' },
          ],
        },
      ],
    }),

    /* 17. Flooring & Stones (stones, area_sqft, PRIMARY stone rate step) */
    buildPreset({
      id: 'flooring',
      title: 'Flooring & Stones',
      text: 'Indian & Italian marble, granite, Kota, terrazzo, travertine and porcelain slabs.',
      group: 'stones',
      image: IMG.villa,
      alt: 'Open courtyard villa living room floored in continuous warm stone',
      roomHint: 'Living, dining, bedrooms or full home',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 40, max: 5000, defaultA: 16, defaultB: 12, defaultQty: 1, allowCount: true, countMin: 1, countMax: 8, defaultCount: 1, qtyLabel: 'Rooms' },
      baseRate: 250,
      packageFactors: { aadi: 1.0, aarav: 1.0, anant: 1.0 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Floor area', help: 'Enter room length and width for continuous stone or slab flooring.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'scope', type: 'pick', label: 'Material & laying scope', help: 'Choose full supply + installation or laying labour only.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'supply-install', label: 'Supply + installation', desc: 'Complete slab procurement, bedding mortar, laying, and basic polish.', tier: '₹₹₹', multiplier: 1.0, image: IMG.villa, alt: 'Finished full-home natural stone floor' },
            { id: 'laying-only', label: 'Laying only (client stone)', desc: 'Skilled mason laying, joint alignment, and polishing on your slabs.', tier: '₹₹', multiplier: 0.42, image: IMG.shell, alt: 'Unfinished subfloor prepared for stone laying' },
          ],
        },
        {
          id: 'stone', type: 'stone', label: 'Select flooring stone', help: 'Filter by family — installed mid-band rate scales directly with floor area.', pricingMode: 'rate', required: true, maxQty: 1,
          items: pickStoneItems(['kota-stone', 'kadappa-leather', 'sadarahalli-grey', 'jaisalmer-yellow', 'steel-grey', 'banswara-marble', 'terrazzo', 'indian-satvario', 'makrana-albeta', 'dyna-royal', 'travertine', 'grey-william', 'botticino-marble', 'morbi-porcelain', 'nexion-sintered', 'michael-angelo', 'italian-statuario', 'laminam-sintered', 'dekton-sintered', 'neolith-sintered']),
        },
        {
          id: 'addons', type: 'multi', label: 'Flooring prep & finish', help: 'Site-ready subfloors, crisp skirting, and diamond sheen.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'old-demolition', label: 'Old tile removal & debris', desc: 'Careful hacking of existing flooring plus haul-away.', tier: '₹₹', defaultRate: 14000, image: IMG.shell, alt: 'Site prepared after tile removal' },
            { id: 'skirting', label: 'Flush stone skirting', desc: 'Matched perimeter wall base protecting plaster from mopping.', tier: '₹₹', defaultRate: 9500, image: IMG.villa, alt: 'Continuous stone floor meeting wall skirting' },
            { id: 'self-leveling', label: 'Self-leveling compound', desc: 'Flattens uneven slab undulations before large-format laying.', tier: '₹₹', defaultRate: 11000, image: IMG.shell, alt: 'Smooth levelled concrete subfloor' },
            { id: 'diamond-polish', label: 'Diamond polish & epoxy grout', desc: 'Seamless resin joints and mirror-crystallisation sheen.', tier: '₹₹₹', defaultRate: 16500, image: IMG.flatlay, alt: 'Honed and mirror-polished stone samples' },
          ],
        },
      ],
    }),

    /* 18. Partition & CNC Jali (feature, area_sqft) */
    buildPreset({
      id: 'partition-jali',
      title: 'Partition & CNC Jali',
      text: 'Timber slat dividers, CNC jali screens, fluted glass metal frames and foyer zones.',
      group: 'feature',
      image: IMG.heroLiving,
      alt: 'Architectural vertical slat screen defining open living space',
      roomHint: 'Foyer, living-dining or pooja divider',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 10, max: 160, defaultA: 4, defaultB: 8, defaultQty: 1, allowCount: false, countMin: 1, countMax: 3, defaultCount: 1, qtyLabel: 'Screens' },
      baseRate: 780,
      packageFactors: { aadi: 0.9, aarav: 1.15, anant: 1.55 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Screen size', help: 'Enter the width and full floor-to-ceiling height of the divider.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'style', type: 'pick', label: 'Partition style', help: 'Balance daylight flow and visual privacy across connected rooms.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'cnc-jali', label: 'CNC MDF / HDHMR jali', desc: 'Custom laser- or CNC-cut geometric screen painted in matte or satin.', tier: '₹₹', multiplier: 0.95, image: IMG.atelier, alt: 'Geometric decorative privacy screen' },
            { id: 'wood-slats', label: 'Vertical timber slat divider', desc: 'Rhythmic warm battens defining foyer and dining without blocking breeze.', tier: '₹₹₹', multiplier: 1.08, image: IMG.ceilWood, alt: 'Vertical slatted timber architectural divider' },
            { id: 'fluted-glass', label: 'Fluted glass + metal frame', desc: 'Powder-coated steel or bronze frame enclosing translucent ribbed glass.', tier: '₹₹₹₹', multiplier: 1.48, image: IMG.wardrobe, alt: 'Slim metal-framed translucent glass divider' },
            { id: 'rotating-tv', label: 'Rotating dual-side divider', desc: 'Pivoting metal-core screen turning the television toward living or dining.', tier: '₹₹₹₹', multiplier: 1.72, image: IMG.heroLiving, alt: 'Sculptural modern open-plan room divider' },
            { id: 'corian-jali', label: 'Backlit Corian jali', desc: 'Seamless carved acrylic screen with soft integrated edge glow.', tier: '₹₹₹₹', multiplier: 1.9, image: IMG.cove, alt: 'Warm glowing carved divider screen' },
          ],
        },
        {
          id: 'finish', type: 'finish', label: 'Surface finish', help: 'Match framing tone to nearby wardrobes or ceiling timber.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.veneer, FINISHES.pu],
        },
        {
          id: 'addons', type: 'multi', label: 'Partition add-ons', help: 'Anchor the base with storage or subtle greenery.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'ms-frame', label: 'Structural MS / brass framing', desc: 'Hidden floor-to-ceiling metal anchoring for rock-solid rigidity.', tier: '₹₹₹', defaultRate: 9500, image: IMG.handles, alt: 'Minimal metallic architectural frame' },
            { id: 'base-cabinet', label: 'Low base planter or cabinet', desc: 'Closed drawer ledge or planter box anchoring the divider base.', tier: '₹₹₹', defaultRate: 14500, image: IMG.after, alt: 'Integrated low base storage ledge' },
            { id: 'led-trim', label: 'Integrated warm strip light', desc: 'Subtle glow highlighting routed jali silhouettes at dusk.', tier: '₹₹', defaultRate: 4200, image: IMG.profile, alt: 'Soft linear accent lighting' },
          ],
        },
      ],
    }),

    /* 19. Curtains & Blinds (surfaces, area_sqft) */
    buildPreset({
      id: 'curtains-blinds',
      title: 'Curtains & Blinds',
      text: 'Dual-layer sheer and blackout drapes, roller/zebra/Roman blinds and smart tracks.',
      group: 'surfaces',
      image: IMG.curtain,
      alt: 'Floor-to-ceiling soft linen curtains filtering calm daylight',
      roomHint: 'Per window or sliding door',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 10, max: 300, defaultA: 6, defaultB: 7, defaultQty: 1, allowCount: true, countMin: 1, countMax: 12, defaultCount: 2, qtyLabel: 'Windows' },
      baseRate: 210,
      packageFactors: { aadi: 0.92, aarav: 1.08, anant: 1.38 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Window dimensions', help: 'Enter width and drop height per window, plus total windows.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'treatment', type: 'pick', label: 'Window treatment', help: 'Layer soft drapery or crisp tailored blinds to control glare.', pricingMode: 'rate', required: true, maxQty: 1,
          items: [
            { id: 'roller-blinds', label: 'Roller blinds', desc: 'Minimal sunscreen or blackout roll ideal for studies and kitchens.', tier: '₹₹', defaultRate: 160, image: IMG.blinds, alt: 'Minimal sunscreen roller blinds in living room' },
            { id: 'zebra-blinds', label: 'Zebra dual-layer blinds', desc: 'Alternating sheer and solid stripes gliding effortlessly from open to private.', tier: '₹₹₹', defaultRate: 230, image: IMG.blinds, alt: 'Contemporary zebra window blinds' },
            { id: 'roman-blinds', label: 'Soft Roman blinds', desc: 'Tailored fabric folds softening compact bedroom and dining windows.', tier: '₹₹₹', defaultRate: 290, image: IMG.blinds, alt: 'Tailored folded Roman fabric blinds' },
            { id: 'dual-drapes', label: 'Sheer + blackout drapes', desc: 'Full-height double track layering airy day sheers with restful blackout.', tier: '₹₹₹', defaultRate: 260, image: IMG.curtain, alt: 'Double-layer full-height sheer and blackout curtains' },
            { id: 'luxe-jacquard', label: 'Designer linen / jacquard drapes', desc: 'Architectural Belgian-look weaves with custom ripple-fold stitching.', tier: '₹₹₹₹', defaultRate: 380, image: IMG.curtain, alt: 'Ripple-fold luxury floor-length drapery' },
          ],
        },
        {
          id: 'addons', type: 'multi', label: 'Tracks & motorisation', help: 'Applied per window opening.', pricingMode: 'addon_flat', required: false, maxQty: 3,
          items: [
            { id: 'pelmet-box', label: 'Concealed pelmet recess', desc: 'Hides tracks cleanly into ceiling soffit for tailored drapery drops.', tier: '₹₹', defaultRate: 3400, image: IMG.cove, alt: 'Recessed ceiling curtain pelmet pocket' },
            { id: 'motorized-track', label: 'Smart motorized track', desc: 'Quiet remote- and app-controlled rail for tall double-height windows.', tier: '₹₹₹₹', defaultRate: 12500, image: IMG.curtain, alt: 'Tall motorized drapery installation' },
            { id: 'thermal-lining', label: 'Thermal blackout lining', desc: 'Blocks afternoon glare and lowers summer heat gain.', tier: '₹₹', defaultRate: 2400, image: IMG.furnishing, alt: 'Layered blackout curtain fabric backing' },
          ],
        },
      ],
    }),

    /* 20. Lighting & Electrical (surfaces, unit_count) */
    buildPreset({
      id: 'lighting',
      title: 'Lighting & Electrical',
      text: 'Layered downlights, profile strips, cove illumination, point wiring and smart dimming.',
      group: 'surfaces',
      image: IMG.profile,
      alt: 'Warm layered architectural lighting recessed into smooth ceiling',
      roomHint: 'Per room bundle',
      measure: { model: 'unit_count', unitLabel: 'room', min: 1, max: 10, defaultA: 1, defaultB: 1, defaultQty: 3, allowCount: false, countMin: 1, countMax: 10, defaultCount: 3, qtyLabel: 'Rooms' },
      baseRate: 16000,
      packageFactors: { aadi: 0.9, aarav: 1.15, anant: 1.55 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Rooms to illuminate', help: 'Count living, dining, kitchen, and bedrooms needing lighting work.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'tier', type: 'pick', label: 'Lighting scheme', help: 'From essential glare-free panels to app-controlled mood scenes.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'functional-led', label: 'Functional LED package', desc: 'Recessed ceiling panels, surface fixtures, and clean point looping.', tier: '₹₹', multiplier: 0.85, image: IMG.profile, alt: 'Clean functional recessed LED lighting' },
            { id: 'designer-layered', label: 'Designer layered plan', desc: 'Warm cove strips, COB spotlights, magnetic tracks, and accent dimmers.', tier: '₹₹₹', multiplier: 1.25, image: IMG.cove, alt: 'Warm layered cove and architectural ceiling light' },
            { id: 'smart-automated', label: 'Smart automated scenes', desc: 'Dimmable tunable fixtures paired with touch switches and app control.', tier: '₹₹₹₹', multiplier: 1.85, image: IMG.tray, alt: 'Sculptural multi-layer automated ceiling lighting' },
          ],
        },
        {
          id: 'addons', type: 'multi', label: 'Electrical add-ons', help: 'Optional decorative points and rewiring extras.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'point-shifting', label: 'New electrical point shifting', desc: 'Concealed wall chasing and conduits for new sockets or sconces.', tier: '₹₹', defaultRate: 9500, image: IMG.shell, alt: 'Concealed wall electrical chasing preparation' },
            { id: 'decorative-allowance', label: 'Statement pendant / sconce fit', desc: 'Reinforced ceiling hooks and installation for chandeliers or brass lamps.', tier: '₹₹₹', defaultRate: 12000, image: IMG.bedroom, alt: 'Warm brass pendant lamps hanging beside headboard' },
            { id: 'cabinet-profiles', label: 'Wardrobe & kitchen sensor LEDs', desc: 'Slim recessed strips triggered cleanly on shutter opening.', tier: '₹₹₹', defaultRate: 8500, image: IMG.wardrobe, alt: 'Warm illuminated shelf strips inside wardrobe' },
          ],
        },
      ],
    }),

    /* 21. Balcony Makeover (wet, area_sqft) */
    buildPreset({
      id: 'balcony',
      title: 'Balcony Makeover',
      text: 'WPC deck tiles, vertical gardens, weather-safe benches, turf and invisible safety grills.',
      group: 'wet',
      image: IMG.balcony,
      alt: 'High-rise balcony fitted with minimal invisible safety cables and greenery',
      roomHint: 'Per balcony or terrace nook',
      measure: { model: 'area_sqft', unitLabel: 'sq ft', min: 15, max: 350, defaultA: 5, defaultB: 10, defaultQty: 1, allowCount: true, countMin: 1, countMax: 4, defaultCount: 1, qtyLabel: 'Balconies' },
      baseRate: 340,
      packageFactors: { aadi: 0.92, aarav: 1.12, anant: 1.48 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Balcony floor area', help: 'Enter length and depth of each balcony.', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'floor', type: 'material', label: 'Outdoor floor surface', help: 'All options tolerate monsoon rain and coastal humidity.', pricingMode: 'rate', required: true, maxQty: 1,
          items: [
            { id: 'artificial-turf', label: 'Artificial lawn turf', desc: 'Drainage-backed lush green carpet softening concrete balconies quickly.', tier: '₹₹', defaultRate: 180, image: IMG.balcony, alt: 'Soft green balcony lawn turf surface' },
            { id: 'outdoor-tile', label: 'Anti-skid outdoor stone tile', desc: 'Textured rain-safe stone or porcelain flooring for easy hose washing.', tier: '₹₹', defaultRate: 260, image: IMG.villa, alt: 'Textured natural outdoor terrace stone' },
            { id: 'wpc-deck', label: 'WPC timber deck tiles', desc: 'Warm interlocking composite slats bringing resort calm under bare feet.', tier: '₹₹₹', defaultRate: 440, image: IMG.ceilWood, alt: 'Warm slatted composite outdoor timber decking' },
          ],
        },
        {
          id: 'addons', type: 'multi', label: 'Balcony elements', help: 'Layer greenery, seating, lighting, and safety.', pricingMode: 'addon_flat', required: false, maxQty: 4,
          items: [
            { id: 'vertical-garden', label: 'Vertical planter wall', desc: 'Modular irrigation-ready green screen framing side parapet walls.', tier: '₹₹₹', defaultRate: 13500, image: IMG.heroGarden, alt: 'Lush green garden view framed beside seating' },
            { id: 'storage-bench', label: 'Weather-safe seating bench', desc: 'Compact HPL or WPC ledge hiding cushions and garden tools.', tier: '₹₹₹', defaultRate: 18000, image: IMG.balcony, alt: 'Outdoor seating ledge and storage' },
            { id: 'invisible-grill', label: 'Invisible safety grill', desc: 'Marine-grade tensioned cables keeping children safe without blocking views.', tier: '₹₹₹', defaultRate: 14500, image: IMG.balcony, alt: 'Tensioned minimal invisible balcony safety cables' },
            { id: 'mood-lights', label: 'Weatherproof wall & string lights', desc: 'Warm IP65 dusk lighting turning evenings into a quiet terrace lounge.', tier: '₹₹', defaultRate: 6800, image: IMG.profile, alt: 'Warm exterior architectural lighting' },
          ],
        },
      ],
    }),

    /* 22. Bay Window Seating (feature, linear_ft) */
    buildPreset({
      id: 'bay-window',
      title: 'Bay Window Seating',
      text: 'Cushioned reading ledges with hydraulic box storage, drawers and side bookcases.',
      group: 'feature',
      image: IMG.sofa,
      alt: 'Soft upholstered reading nook bathed in natural window light',
      roomHint: 'Bedroom or living window ledge',
      measure: { model: 'linear_ft', unitLabel: 'rft', min: 3, max: 16, defaultA: 6, defaultB: 1, defaultQty: 1, allowCount: true, countMin: 1, countMax: 4, defaultCount: 1, qtyLabel: 'Window seats' },
      baseRate: 2800,
      packageFactors: { aadi: 0.9, aarav: 1.12, anant: 1.48 },
      steps: [
        {
          id: 'size', type: 'size', label: 'Window bench length', help: 'Measure the running length across the bay window (standard depth 20–24 in).', pricingMode: 'none', required: true, maxQty: 1,
          items: [],
        },
        {
          id: 'storage', type: 'pick', label: 'Storage base', help: 'Pick the easiest access style for linens, toys, or books.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [
            { id: 'open-cubbies', label: 'Open cubby shelves', desc: 'Airy lower niches storing baskets, throw blankets, and magazines.', tier: '₹₹', multiplier: 0.88, image: IMG.study, alt: 'Open wooden lower shelving niche' },
            { id: 'front-drawers', label: 'Soft-close front drawers', desc: 'Smooth full-extension drawers reachable without moving cushions.', tier: '₹₹₹', multiplier: 1.1, image: IMG.sofa, alt: 'Tailored seating ledge with concealed drawers' },
            { id: 'hydraulic-box', label: 'Lift-up hydraulic box', desc: 'Deep suitcase-ready storage concealed beneath the hinged seat top.', tier: '₹₹₹', multiplier: 1.24, image: IMG.bedSuite, alt: 'Deep hydraulic lift storage base' },
          ],
        },
        {
          id: 'finish', type: 'finish', label: 'Box finish', help: 'Keep finishes sun-friendly near bright window glazing.', pricingMode: 'multiplier', required: true, maxQty: 1,
          items: [FINISHES.laminate, FINISHES.veneer, FINISHES.pu],
        },
        {
          id: 'addons', type: 'multi', label: 'Seating add-ons', help: 'Custom upholstery and framing bookshelves.', pricingMode: 'addon_flat', required: false, maxQty: 3,
          items: [
            { id: 'seat-cushion', label: 'Custom foam cushion + fabric', desc: 'High-resilience seat pad wrapped in fade-resistant linen or boucle.', tier: '₹₹', defaultRate: 6800, image: IMG.furnishing, alt: 'Fade-resistant upholstery fabric swatch' },
            { id: 'side-bookshelves', label: 'Side vertical bookshelves', desc: 'Matched tall niches flanking either end of the window.', tier: '₹₹₹', defaultRate: 14500, image: IMG.study, alt: 'Flanking vertical bookshelf carpentry' },
            { id: 'bolsters', label: 'Matching bolster pillow set', desc: 'Pair of cylindrical lumbar cushions completing the reading corner.', tier: '₹₹', defaultRate: 2800, image: IMG.sofa, alt: 'Curved cushion and bolster pillows' },
          ],
        },
      ],
    }),
  ];

  /* ------------------------------------------------------------------------
     Helper API
     ------------------------------------------------------------------------ */
  function sanitizeId(raw) {
    const cleaned = String(raw || '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    if (!cleaned || !ID_RE.test(cleaned) || RESERVED_IDS.has(cleaned)) {
      return `custom-${Date.now().toString(36).slice(-5)}`;
    }
    return cleaned;
  }

  function findStone(id) {
    const hit = STONES.find((s) => s.id === id);
    return hit ? copy(hit) : null;
  }

  function stonesFor(categoryOrTags) {
    if (!categoryOrTags || (Array.isArray(categoryOrTags) && !categoryOrTags.length)) {
      return copy(STONES);
    }
    const tags = (Array.isArray(categoryOrTags) ? categoryOrTags : [categoryOrTags])
      .map((t) => String(t || '').trim().toLowerCase())
      .filter(Boolean);
    if (!tags.length) return copy(STONES);
    return copy(
      STONES.filter((s) => {
        if (tags.includes(s.id.toLowerCase())) return true;
        if (tags.includes(s.family.toLowerCase())) return true;
        return s.bestFor.some((b) => tags.includes(b.toLowerCase()));
      }),
    );
  }

  function findPreset(id) {
    const hit = PRESETS.find((p) => p.id === id);
    return hit ? copy(hit) : null;
  }

  function clonePreset(presetId) {
    return findPreset(presetId);
  }

  function buildDefaultPricingFor(cat) {
    const dp = (cat && cat.defaultPricing) || {};
    const rawRate = Number(dp.baseRate);
    const baseRate = Number.isFinite(rawRate) && rawRate >= 0 ? rawRate : 0;
    const mMin = Math.max(1, Math.min(10000, Number((cat && cat.measure && cat.measure.min) || 1)));
    const mMax = Math.max(mMin, Math.min(50000, Number((cat && cat.measure && cat.measure.max) || Math.max(mMin, 500))));
    const minVal = Number.isFinite(Number(dp.minVal)) && Number(dp.minVal) >= 1 && Number(dp.minVal) <= 10000 ? Number(dp.minVal) : mMin;
    const maxVal = Number.isFinite(Number(dp.maxVal)) && Number(dp.maxVal) >= minVal && Number(dp.maxVal) <= 50000 ? Number(dp.maxVal) : Math.max(minVal, mMax);
    const pf = dp.packageFactors || {};
    const packageFactors = {
      aadi: Number.isFinite(Number(pf.aadi)) ? Number(pf.aadi) : 0.9,
      aarav: Number.isFinite(Number(pf.aarav)) ? Number(pf.aarav) : 1.15,
      anant: Number.isFinite(Number(pf.anant)) ? Number(pf.anant) : 1.5,
    };
    const savedPrices = dp.stepPrices || {};
    const stepPrices = {};
    const steps = (cat && Array.isArray(cat.steps)) ? cat.steps : [];
    for (const step of steps) {
      if (!step || step.pricingMode === 'none' || !Array.isArray(step.items) || !step.items.length) continue;
      const map = {};
      const src = savedPrices[step.id] || {};
      for (const item of step.items) {
        if (!item || !item.id) continue;
        if (Object.prototype.hasOwnProperty.call(src, item.id) && Number.isFinite(Number(src[item.id]))) {
          map[item.id] = Number(src[item.id]);
        } else if (step.pricingMode === 'multiplier') {
          map[item.id] = Number.isFinite(Number(item.multiplier)) ? Number(item.multiplier) : 1;
        } else if (step.pricingMode === 'rate' || step.pricingMode === 'addon_flat' || step.pricingMode === 'addon_per_unit') {
          map[item.id] = Number.isFinite(Number(item.defaultRate)) ? Number(item.defaultRate) : 0;
        } else {
          map[item.id] = 0;
        }
      }
      stepPrices[step.id] = map;
    }
    return { baseRate, minVal, maxVal, packageFactors, stepPrices };
  }

  function cloneCustom(opts = {}) {
    const id = sanitizeId(opts.id || opts.title || 'custom-category');
    const title = String(opts.title || 'Custom Category').trim().slice(0, 60) || 'Custom Category';
    const validGroups = new Set(GROUPS.map((g) => g.id).filter((g) => g !== 'core'));
    const group = validGroups.has(opts.group) ? opts.group : 'modular';
    const validModels = new Set(['area_sqft', 'linear_ft', 'unit_count', 'style_only']);
    const model = validModels.has(opts.measureModel) ? opts.measureModel : 'area_sqft';
    const unitLabel = String(
      opts.unitLabel || (model === 'linear_ft' ? 'rft' : model === 'unit_count' ? 'unit' : model === 'style_only' ? 'scope' : 'sq ft'),
    ).trim();
    const baseRate = Number.isFinite(Number(opts.baseRate)) && Number(opts.baseRate) >= 0
      ? Number(opts.baseRate)
      : (model === 'linear_ft' ? 3500 : model === 'unit_count' ? 25000 : model === 'style_only' ? 40000 : 1200);
    const image = String(opts.image || IMG.atelier);

    const measure = model === 'area_sqft'
      ? { model, unitLabel, min: 4, max: 2000, defaultA: 8, defaultB: 6, defaultQty: 1, allowCount: true, countMin: 1, countMax: 6, defaultCount: 1, qtyLabel: 'Units' }
      : model === 'linear_ft'
        ? { model, unitLabel, min: 2, max: 100, defaultA: 6, defaultB: 1, defaultQty: 1, allowCount: true, countMin: 1, countMax: 6, defaultCount: 1, qtyLabel: 'Runs' }
        : model === 'unit_count'
          ? { model, unitLabel, min: 1, max: 20, defaultA: 1, defaultB: 1, defaultQty: 1, allowCount: false, countMin: 1, countMax: 20, defaultCount: 1, qtyLabel: 'Units' }
          : { model: 'style_only', unitLabel, min: 1, max: 1, defaultA: 1, defaultB: 1, defaultQty: 1, allowCount: true, countMin: 1, countMax: 6, defaultCount: 1, qtyLabel: 'Spaces' };

    const steps = [
      {
        id: 'size',
        type: 'size',
        label: model === 'area_sqft' ? 'Dimensions' : model === 'linear_ft' ? 'Running length' : model === 'unit_count' ? 'Quantity' : 'Spaces',
        help: model === 'style_only' ? 'Select how many spaces follow this scope.' : `Enter measurements in ${unitLabel}.`,
        pricingMode: 'none',
        required: true,
        maxQty: 1,
        items: [],
      },
    ];

    if (opts.includeMaterial !== false) {
      steps.push({
        id: 'material',
        type: 'material',
        label: 'Core material',
        help: 'Select the base construction board or substrate.',
        pricingMode: 'multiplier',
        required: true,
        maxQty: 1,
        items: copy([CORE_BOARDS.mdf, CORE_BOARDS.hdhmr, CORE_BOARDS.bwr, CORE_BOARDS.bwp]),
      });
    }

    if (opts.includeFinish !== false) {
      steps.push({
        id: 'finish',
        type: 'finish',
        label: 'Finish',
        help: 'Pick the visible shutter or surface finish.',
        pricingMode: 'multiplier',
        required: true,
        maxQty: 1,
        items: copy([FINISHES.laminate, FINISHES.acrylic, FINISHES.veneer, FINISHES.pu]),
      });
    }

    if (opts.includeStone) {
      const stoneMode = model === 'unit_count' || model === 'style_only' ? 'addon_flat' : 'addon_per_unit';
      const stoneIds = ['steel-grey', 'black-galaxy', 'kalingastone-quartz', 'quantra-quartz', 'dyna-royal', 'travertine', 'nexion-sintered', 'italian-statuario', 'taj-mahal-quartzite', 'white-onyx'];
      steps.push({
        id: 'stone',
        type: 'stone',
        label: 'Stone option',
        help: 'Optional natural or engineered stone upgrade.',
        pricingMode: stoneMode,
        required: false,
        maxQty: 1,
        items: pickStoneItems(stoneIds, {
          includeNone: true,
          noneLabel: 'No stone add-on',
          scale: stoneMode === 'addon_per_unit' ? 0.5 : 1,
          flatSqft: stoneMode === 'addon_flat' ? 8 : 0,
        }),
      });
    }

    if (opts.includeAddons !== false) {
      steps.push({
        id: 'addons',
        type: 'multi',
        label: 'Add-ons',
        help: 'Optional lighting, hardware, or detailing upgrades.',
        pricingMode: 'addon_flat',
        required: false,
        maxQty: 4,
        items: [
          { id: 'profile-led', label: 'Warm profile LED light', desc: 'Concealed linear strip lighting enhancing texture.', tier: '₹₹', defaultRate: 4500, image: IMG.profile, alt: 'Concealed warm linear LED strip' },
          { id: 'soft-hardware', label: 'Soft-close hardware upgrade', desc: 'Precision concealed hinges and damped drawer channels.', tier: '₹₹', defaultRate: 5500, image: IMG.handles, alt: 'Soft-close architectural cabinet hardware' },
        ],
      });
    }

    const cat = {
      id,
      presetId: null,
      title,
      text: String(opts.text || `Custom ${title.toLowerCase()} estimate tailored to your space.`).trim(),
      group,
      image,
      alt: `${title} interior design reference`,
      roomHint: String(opts.roomHint || ''),
      measure,
      steps,
      defaultPricing: {
        baseRate,
        minVal: measure.min,
        maxVal: measure.max,
        packageFactors: { aadi: 0.9, aarav: 1.15, anant: 1.5 },
        stepPrices: makeStepPrices(steps),
      },
    };
    return cat;
  }

  const CATALOG = {
    groups: copy(GROUPS),
    stoneFamilies: copy(STONE_FAMILIES),
    stones: copy(STONES),
    presets: copy(PRESETS),
    findStone,
    stonesFor,
    findPreset,
    clonePreset,
    cloneCustom,
    buildDefaultPricingFor,
  };

  if (typeof window !== 'undefined') window.AAYREK_CATALOG = CATALOG;
  if (typeof module !== 'undefined' && module.exports) module.exports = CATALOG;
})();
