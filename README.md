# AAYREK Interiors — Architectural Monograph Website

Editorial interior design and turnkey execution website built for **AAYREK Interiors** (Hyderabad), retaining strictly the client's 5-color palette while replacing boxy template chrome with knife-edge monograph architecture and weighted scroll choreography.

## Palette
| Role | Hex |
| :--- | :--- |
| Midnight Navy | `#0B1F3B` |
| Brushed Brass | `#DBB66A` |
| Cotton Ivory | `#F7F3EB` |
| Architectural Slate | `#6B7280` |
| Charcoal Ink | `#1F1F1F` |

## Highlights
- **Navigation with nested dropdowns:** `Home`, `Our Services ▾` (including nested `Custom Furniture ▸`: Sofa, Bed, Curtain, Blinds, Invisible Grill, Wallpaper), `Packages ▾`, `Design Journey ▾` (6 steps), `About` (`about.html`), and `Inquire`.
- **Dedicated About Page (`about.html`) & Homepage Summary (`#about`):** Full client brand narrative (*Creating Spaces That Feel Like Home*), Design Philosophy, What We Do, Commitment to Quality, 5-pillar Why Choose Us grid, Vision & Mission, and closing brand signature.
- **Three Signature Packages (`#packages`):** `Essential Living` (`₹₹`), `Signature Residence` (`₹₹₹`, featured), and `Atelier Reserve` (`₹₹₹₹`), each launching the calculator pre-loaded to that tier.
- **6-Step Illustrated Design Journey (`#journey`, `scripts/journey-art.js`):** Animated line-art SVG illustrations (Home Visit & Introduction → Select Package & Get Quote → Design & Customization → Factory Production & Prep → Site Execution & Supervision → Quality Audit & Handover) with stroke-draw reveals and subtle continuous micro-animations.
- **Two-Stage Quote & Wardrobe Calculator (`calculator.html`, `scripts/calculator.js`):**
  - *Part 1 — Home Interiors:* Building Type (`1 BHK`–`5 BHK+`) → Rooms *(strictly capped to the BHK maximum)* → Package Tier → Minimal Contact Details → Home Estimate with one-click WhatsApp handoff straight into Part 2.
  - *Part 2 — Modular Wardrobes:* Count *(capped at selected bedrooms)* & Height (`4/6/7/9 ft`) → Sliding/Swing → Finish → Finish-filtered Core Material → Combined Home + Wardrobe Estimate, `.txt` download, Email, and WhatsApp brief.
- **Owner Saved Quotes Vault:** Local-storage persistence accessible from `Saved Quotes` in the footer with full configuration details and one-click CSV export (ready to connect to Supabase/Google Sheets for cloud sync).
- **Material Specification Library:** Interactive `MAT-01`–`MAT-05` finish ledger on Midnight Navy tailored to Hyderabad climate durability.
- **Printed-dossier Commission Brief:** 4-step qualifying brief flowing seamlessly into the footer with pre-filled WhatsApp handoff.
- **Scroll Choreography (`scripts/motion.js`):** Lenis inertial smooth scroll synchronized with GSAP 3.12 + ScrollTrigger — masked descender-safe line reveals, aperture `clip-path` shutters, internal parallax with 7% bleed protection, drafting-line hairlines, brass reading-elevation progress bar, active nav tracking, and full `prefers-reduced-motion` fallback.

## Local Preview
No build step required. Serve the root folder with any static server:

```bash
python -m http.server 8765
```

Then open `http://localhost:8765`.
