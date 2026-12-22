/* ==========================================================================
   AAYREK INTERIORS — Illustrated 6-Step Design Journey (Line-Art SVGs)
   Palette: #0B1F3B Navy Ink · #DBB66A Brushed Brass Wash · #F7F3EB Ground
   Includes progressive stroke-draw reveals + subtle continuous motion cues.
   ========================================================================== */
(function () {
  'use strict';

  const SVGS = {
    '01': `
      <svg viewBox="0 0 260 170" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="j-svg">
        <!-- Soft architectural wash planes -->
        <rect x="44" y="68" width="118" height="72" fill="#DBB66A" fill-opacity="0.18"/>
        <path d="M162 68L206 86V140H162V68Z" fill="#0B1F3B" fill-opacity="0.06"/>
        <rect x="64" y="96" width="32" height="44" fill="#F7F3EB"/>
        <!-- Ground datum -->
        <line class="j-draw" x1="20" y1="140" x2="240" y2="140" stroke="#0B1F3B" stroke-width="1.4" stroke-linecap="round"/>
        <!-- Architectural house outline -->
        <path class="j-draw" d="M36 74L103 34L170 74" stroke="#0B1F3B" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
        <path class="j-draw" d="M44 69V140H162V69" stroke="#0B1F3B" stroke-width="1.5" stroke-linejoin="round"/>
        <path class="j-draw" d="M162 69L206 86V140H162" stroke="#0B1F3B" stroke-width="1.4" stroke-linejoin="round"/>
        <!-- Door & architectural window -->
        <rect class="j-draw" x="64" y="96" width="32" height="44" stroke="#0B1F3B" stroke-width="1.4"/>
        <circle cx="90" cy="119" r="1.8" fill="#DBB66A"/>
        <rect class="j-draw" x="114" y="88" width="34" height="24" stroke="#0B1F3B" stroke-width="1.3"/>
        <line class="j-draw" x1="131" y1="88" x2="131" y2="112" stroke="#0B1F3B" stroke-width="1"/>
        <!-- Window sun wash -->
        <rect x="115" y="89" width="15" height="22" fill="#DBB66A" fill-opacity="0.22"/>
        <!-- Dimension tape line -->
        <g class="j-bob-slow">
          <line class="j-draw" x1="44" y1="152" x2="162" y2="152" stroke="#DBB66A" stroke-width="1.4"/>
          <line x1="44" y1="148" x2="44" y2="156" stroke="#DBB66A" stroke-width="1.4"/>
          <line x1="162" y1="148" x2="162" y2="156" stroke="#DBB66A" stroke-width="1.4"/>
        </g>
        <!-- Pulsing location / site-visit pin -->
        <g class="j-pin">
          <circle cx="192" cy="52" r="16" fill="#DBB66A" fill-opacity="0.18" class="j-pulse"/>
          <path d="M192 34C185 34 180 39.5 180 46C180 54.5 192 67 192 67C192 67 204 54.5 204 46C204 39.5 199 34 192 34Z" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.5"/>
          <circle cx="192" cy="46" r="4" fill="#DBB66A"/>
        </g>
      </svg>`,

    '02': `
      <svg viewBox="0 0 260 170" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="j-svg">
        <!-- Tablet frame -->
        <rect x="34" y="28" width="192" height="114" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.6"/>
        <rect x="44" y="38" width="172" height="94" fill="#0B1F3B" fill-opacity="0.03" stroke="#0B1F3B" stroke-width="1"/>
        <!-- Camera dot -->
        <circle cx="216" cy="85" r="2.2" fill="#DBB66A"/>
        <!-- 3 Package tier columns -->
        <rect class="j-draw" x="56" y="54" width="38" height="64" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.2"/>
        <rect x="56" y="54" width="38" height="8" fill="#0B1F3B" fill-opacity="0.12"/>
        <rect class="j-draw" x="102" y="48" width="42" height="70" fill="#DBB66A" fill-opacity="0.22" stroke="#0B1F3B" stroke-width="1.5"/>
        <rect x="102" y="48" width="42" height="8" fill="#DBB66A"/>
        <rect class="j-draw" x="152" y="54" width="38" height="64" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.2"/>
        <rect x="152" y="54" width="38" height="8" fill="#0B1F3B" fill-opacity="0.22"/>
        <!-- Animated package estimate bars -->
        <line class="j-draw" x1="63" y1="74" x2="87" y2="74" stroke="#0B1F3B" stroke-width="1.3"/>
        <line class="j-draw" x1="63" y1="84" x2="82" y2="84" stroke="#0B1F3B" stroke-width="1"/>
        <line class="j-draw" x1="63" y1="94" x2="85" y2="94" stroke="#0B1F3B" stroke-width="1"/>
        <line class="j-draw" x1="110" y1="68" x2="136" y2="68" stroke="#0B1F3B" stroke-width="1.4"/>
        <line class="j-draw" x1="110" y1="78" x2="132" y2="78" stroke="#0B1F3B" stroke-width="1"/>
        <line class="j-draw" x1="110" y1="88" x2="135" y2="88" stroke="#0B1F3B" stroke-width="1"/>
        <rect x="110" y="99" width="26" height="10" fill="#0B1F3B"/>
        <line class="j-draw" x1="159" y1="74" x2="183" y2="74" stroke="#0B1F3B" stroke-width="1.3"/>
        <line class="j-draw" x1="159" y1="84" x2="178" y2="84" stroke="#0B1F3B" stroke-width="1"/>
        <!-- Floating instant-quote badge -->
        <g class="j-float-card">
          <rect x="166" y="18" width="66" height="32" fill="#0B1F3B"/>
          <rect x="166" y="18" width="66" height="3" fill="#DBB66A"/>
          <text x="199" y="39" text-anchor="middle" fill="#DBB66A" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="500">₹ QUOTE</text>
        </g>
        <!-- Bottom datum -->
        <line class="j-draw" x1="20" y1="142" x2="240" y2="142" stroke="#0B1F3B" stroke-width="1.2" stroke-opacity="0.35"/>
      </svg>`,

    '03': `
      <svg viewBox="0 0 260 170" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="j-svg">
        <!-- Laptop housing -->
        <rect class="j-draw" x="34" y="28" width="166" height="102" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.6"/>
        <path class="j-draw" d="M22 130H212L204 140H30L22 130Z" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.5" stroke-linejoin="round"/>
        <line x1="100" y1="134" x2="134" y2="134" stroke="#DBB66A" stroke-width="1.8"/>
        <!-- 3D room perspective inside screen -->
        <rect x="44" y="38" width="146" height="82" fill="#DBB66A" fill-opacity="0.1"/>
        <path class="j-draw" d="M44 102L76 80H162L190 102" stroke="#0B1F3B" stroke-width="1.1"/>
        <line class="j-draw" x1="76" y1="38" x2="76" y2="80" stroke="#0B1F3B" stroke-width="1"/>
        <line class="j-draw" x1="162" y1="38" x2="162" y2="80" stroke="#0B1F3B" stroke-width="1"/>
        <!-- Minimal sofa inside 3D view -->
        <rect class="j-draw" x="86" y="76" width="58" height="22" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.3"/>
        <rect x="92" y="79" width="12" height="10" fill="#0B1F3B" fill-opacity="0.16"/>
        <rect x="126" y="79" width="12" height="10" fill="#DBB66A" fill-opacity="0.45"/>
        <!-- Framed wall art -->
        <rect class="j-draw" x="96" y="48" width="18" height="18" stroke="#0B1F3B" stroke-width="1"/>
        <rect class="j-draw" x="120" y="51" width="14" height="12" stroke="#DBB66A" stroke-width="1.1"/>
        <!-- Swaying pendant lamp -->
        <g class="j-sway">
          <line x1="150" y1="38" x2="150" y2="54" stroke="#0B1F3B" stroke-width="1"/>
          <path d="M143 60C143 56 157 56 157 60H143Z" fill="#DBB66A" stroke="#0B1F3B" stroke-width="1"/>
        </g>
        <!-- Floating material swatch fan -->
        <g class="j-float-card">
          <rect x="182" y="62" width="46" height="58" fill="#0B1F3B"/>
          <rect x="188" y="68" width="34" height="12" fill="#F7F3EB"/>
          <rect x="188" y="84" width="34" height="12" fill="#DBB66A"/>
          <rect x="188" y="100" width="34" height="12" fill="#6B7280"/>
        </g>
      </svg>`,

    '04': `
      <svg viewBox="0 0 260 170" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="j-svg">
        <!-- Factory precision modular cabinet wall -->
        <rect x="38" y="34" width="184" height="106" fill="#0B1F3B" fill-opacity="0.04" stroke="#0B1F3B" stroke-width="1.5"/>
        <!-- Horizontal & vertical CNC panel grid -->
        <line class="j-draw" x1="100" y1="34" x2="100" y2="140" stroke="#0B1F3B" stroke-width="1.3"/>
        <line class="j-draw" x1="162" y1="34" x2="162" y2="140" stroke="#0B1F3B" stroke-width="1.3"/>
        <line class="j-draw" x1="38" y1="86" x2="222" y2="86" stroke="#0B1F3B" stroke-width="1.3"/>
        <!-- Highlighted module washes -->
        <rect x="39" y="35" width="60" height="50" fill="#DBB66A" fill-opacity="0.22"/>
        <rect x="163" y="87" width="58" height="52" fill="#DBB66A" fill-opacity="0.16"/>
        <!-- Brass channel handles -->
        <line x1="92" y1="48" x2="92" y2="74" stroke="#DBB66A" stroke-width="2.2"/>
        <line x1="108" y1="48" x2="108" y2="74" stroke="#DBB66A" stroke-width="2.2"/>
        <line x1="170" y1="98" x2="170" y2="124" stroke="#DBB66A" stroke-width="2.2"/>
        <!-- Gliding CNC gantry scan bar -->
        <g class="j-scan">
          <line x1="38" y1="26" x2="38" y2="146" stroke="#DBB66A" stroke-width="1.6"/>
          <rect x="32" y="22" width="12" height="8" fill="#0B1F3B"/>
          <circle cx="38" cy="86" r="3" fill="#DBB66A"/>
        </g>
        <!-- Bottom baseline -->
        <line class="j-draw" x1="20" y1="140" x2="240" y2="140" stroke="#0B1F3B" stroke-width="1.4"/>
      </svg>`,

    '05': `
      <svg viewBox="0 0 260 170" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="j-svg">
        <!-- Soft kitchen/wardrobe elevation washes -->
        <rect x="42" y="34" width="64" height="42" fill="#DBB66A" fill-opacity="0.2"/>
        <rect x="154" y="34" width="64" height="42" fill="#DBB66A" fill-opacity="0.2"/>
        <rect x="42" y="92" width="176" height="48" fill="#0B1F3B" fill-opacity="0.06"/>
        <!-- Ground line -->
        <line class="j-draw" x1="20" y1="140" x2="240" y2="140" stroke="#0B1F3B" stroke-width="1.4"/>
        <!-- Wall cabinets -->
        <rect class="j-draw" x="42" y="34" width="64" height="42" stroke="#0B1F3B" stroke-width="1.4"/>
        <line class="j-draw" x1="74" y1="34" x2="74" y2="76" stroke="#0B1F3B" stroke-width="1"/>
        <rect class="j-draw" x="154" y="34" width="64" height="42" stroke="#0B1F3B" stroke-width="1.4"/>
        <line class="j-draw" x1="186" y1="34" x2="186" y2="76" stroke="#0B1F3B" stroke-width="1"/>
        <!-- Chimney hood -->
        <path class="j-draw" d="M120 24H140V52L152 68H108L120 52V24Z" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.4" stroke-linejoin="round"/>
        <!-- Counter & base cabinets -->
        <line class="j-draw" x1="36" y1="92" x2="224" y2="92" stroke="#0B1F3B" stroke-width="2"/>
        <rect class="j-draw" x="42" y="92" width="176" height="48" stroke="#0B1F3B" stroke-width="1.4"/>
        <line class="j-draw" x1="86" y1="92" x2="86" y2="140" stroke="#0B1F3B" stroke-width="1"/>
        <line class="j-draw" x1="130" y1="92" x2="130" y2="140" stroke="#0B1F3B" stroke-width="1"/>
        <line class="j-draw" x1="174" y1="92" x2="174" y2="140" stroke="#0B1F3B" stroke-width="1"/>
        <!-- Animated spirit-level alignment bar floating cleanly on counter -->
        <g class="j-bob-slow">
          <rect x="96" y="79" width="68" height="9" fill="#0B1F3B"/>
          <rect x="120" y="81" width="20" height="5" fill="#F7F3EB"/>
          <circle cx="130" cy="83.5" r="2.2" fill="#DBB66A" class="j-bubble"/>
        </g>
        <!-- Subtle brass pulls -->
        <line x1="60" y1="100" x2="68" y2="100" stroke="#DBB66A" stroke-width="2"/>
        <line x1="104" y1="100" x2="112" y2="100" stroke="#DBB66A" stroke-width="2"/>
        <line x1="148" y1="100" x2="156" y2="100" stroke="#DBB66A" stroke-width="2"/>
        <line x1="192" y1="100" x2="200" y2="100" stroke="#DBB66A" stroke-width="2"/>
      </svg>`,

    '06': `
      <svg viewBox="0 0 260 170" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="j-svg">
        <!-- Checklist clipboard -->
        <rect class="j-draw" x="38" y="34" width="96" height="106" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.5"/>
        <rect x="66" y="26" width="40" height="12" fill="#0B1F3B"/>
        <!-- 3 snag-free check rows -->
        <rect x="52" y="54" width="12" height="12" stroke="#0B1F3B" stroke-width="1.2"/>
        <path class="j-draw" d="M54 60L57.5 63.5L63 56" stroke="#DBB66A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <line class="j-draw" x1="72" y1="60" x2="120" y2="60" stroke="#0B1F3B" stroke-width="1.3"/>

        <rect x="52" y="78" width="12" height="12" stroke="#0B1F3B" stroke-width="1.2"/>
        <path class="j-draw" d="M54 84L57.5 87.5L63 80" stroke="#DBB66A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <line class="j-draw" x1="72" y1="84" x2="114" y2="84" stroke="#0B1F3B" stroke-width="1.3"/>

        <rect x="52" y="102" width="12" height="12" stroke="#0B1F3B" stroke-width="1.2"/>
        <path class="j-draw" d="M54 108L57.5 111.5L63 104" stroke="#DBB66A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <line class="j-draw" x1="72" y1="108" x2="120" y2="108" stroke="#0B1F3B" stroke-width="1.3"/>

        <!-- Brass architectural handover key -->
        <g class="j-key-tilt">
          <circle cx="182" cy="70" r="24" fill="#DBB66A" fill-opacity="0.22" class="j-pulse"/>
          <circle class="j-draw" cx="182" cy="70" r="16" fill="#F7F3EB" stroke="#0B1F3B" stroke-width="1.7"/>
          <circle cx="182" cy="70" r="5" fill="#DBB66A"/>
          <line class="j-draw" x1="182" y1="86" x2="182" y2="132" stroke="#0B1F3B" stroke-width="2" stroke-linecap="round"/>
          <line class="j-draw" x1="182" y1="116" x2="196" y2="116" stroke="#0B1F3B" stroke-width="2" stroke-linecap="round"/>
          <line class="j-draw" x1="182" y1="126" x2="193" y2="126" stroke="#0B1F3B" stroke-width="2" stroke-linecap="round"/>
        </g>

        <!-- 10-Yr warranty badge -->
        <rect x="150" y="22" width="76" height="22" fill="#0B1F3B"/>
        <text x="188" y="36.5" text-anchor="middle" fill="#DBB66A" font-family="IBM Plex Mono, monospace" font-size="8.5" letter-spacing="1.2">10-YR CARE</text>
        <line class="j-draw" x1="20" y1="140" x2="240" y2="140" stroke="#0B1F3B" stroke-width="1.2" stroke-opacity="0.35"/>
      </svg>`,
  };

  window.AAYREK_JOURNEY = {
    render() {
      const grid = document.getElementById('journeyGrid');
      const D = window.AAYREK_DATA;
      if (!grid || !D || !D.journeySteps) return;

      grid.innerHTML = D.journeySteps
        .map((step) => {
          const isQuoteStep = step.num === '02';
          const tag = isQuoteStep ? 'button' : 'article';
          const attrs = isQuoteStep ? 'type="button" data-open-quote class="j-card j-card--action"' : 'class="j-card"';
          return `
            <${tag} ${attrs}>
              <div class="j-art">${SVGS[step.num] || ''}</div>
              <p class="j-step-label">Step ${Number(step.num)}. ${step.title}</p>
              <p class="j-step-desc">${step.summary}</p>
              ${isQuoteStep ? '<span class="j-step-cta mono">Open Quote Calculator →</span>' : ''}
            </${tag}>`;
        })
        .join('');

      this.initAnimations(grid);
    },

    initAnimations(grid) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const cards = grid.querySelectorAll('.j-card');

      // Measure every stroke path so SVG stroke-dashoffset draws cleanly
      grid.querySelectorAll('.j-draw').forEach((el) => {
        try {
          const len = el.getTotalLength();
          if (len > 0) {
            el.style.strokeDasharray = String(len);
            el.style.strokeDashoffset = reduceMotion ? '0' : String(len);
          }
        } catch {
          /* ignore non-geometry elements */
        }
      });

      if (reduceMotion) {
        cards.forEach((c) => c.classList.add('is-drawn'));
        return;
      }

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(
          (entries, obs) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              const target = entry.target;
              cards.forEach((card, i) => {
                setTimeout(() => {
                  card.classList.add('is-drawn');
                  card.querySelectorAll('.j-draw').forEach((p) => {
                    p.style.strokeDashoffset = '0';
                  });
                }, i * 110);
              });
              obs.unobserve(target);
            });
          },
          { threshold: 0.14 }
        );
        io.observe(grid);
      } else {
        cards.forEach((c) => {
          c.classList.add('is-drawn');
          c.querySelectorAll('.j-draw').forEach((p) => (p.style.strokeDashoffset = '0'));
        });
      }
    },
  };
})();
