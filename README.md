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
- **Navigation with nested dropdowns:** `Home`, `Our Services ▾` (including nested `Custom Furniture ▸`: Sofa, Bed, Curtain, Blinds, Invisible Grill, Wallpaper), `Packages ▾`, `Design Journey ▾` (6 steps), and `Inquire`.
- **Three Signature Packages (`#packages`):** `Essential Living` (`₹₹`), `Signature Residence` (`₹₹₹`, featured), and `Atelier Reserve` (`₹₹₹₹`), each launching the calculator pre-loaded to that tier.
- **6-Step Design Journey (`#journey`):** Home Visit & Introduction → Select Package & Get Quote → Design & Customization → Factory Production & Prep → Site Execution & Supervision → Quality Audit & Handover.
- **Livspace-Inspired Quote & Wardrobe Calculator (`scripts/calculator.js`):** 8-step modal flow (BHK + Small/Large → Rooms stepper → Wardrobe height & count → Sliding/Swing → Finish → Finish-filtered Core Material → Package → Lead capture) outputting an itemized indicative estimate with one-click WhatsApp brief, `.txt` download, and email handoff.
- **Owner Saved Quotes Vault:** Local-storage persistence accessible from `Saved Quotes` in the footer with full configuration details and one-click CSV export (ready to connect to Supabase/Google Sheets for cloud sync).
- **Dual-mode portfolio (`Plates` / `Index`):** Asymmetric magazine plate spreads plus a Swiss archive ledger with cursor-tracked floating preview images.
- **Full-bleed Before / After reveal:** Pixel-aligned concrete shell to finished turnkey living room slider with scroll-linked curtain preview and full drag/keyboard control.
- **Monograph Sheet:** Room-by-room gallery, materials, timeline, and `Next:` project traversal.
- **Material Specification Library:** Interactive `MAT-01`–`MAT-05` finish ledger on Midnight Navy tailored to Hyderabad climate durability.
- **Printed-dossier Commission Brief:** 4-step qualifying brief flowing seamlessly into the footer with pre-filled WhatsApp handoff.
- **Scroll Choreography (`scripts/motion.js`):** Lenis inertial smooth scroll synchronized with GSAP 3.12 + ScrollTrigger — masked descender-safe line reveals, aperture `clip-path` shutters, internal parallax with 7% bleed protection, multi-plane asymmetric plate depth, drafting-line hairlines, brass reading-elevation progress bar, active nav tracking, and full `prefers-reduced-motion` fallback.

## Local Preview
No build step required. Serve the root folder with any static server:

```bash
python -m http.server 8765
```

Then open `http://localhost:8765`.
