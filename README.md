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

## Pages
- **Home (`index.html`):** hero photos, services, packages, materials, how it works, about, and a four-question contact form.
- **Materials (`materials.html`):** boards, laminates, premium finishes, hardware, glass, and furnishing, from the client's reference document. Edit `materialGuide` and `brandsWeWorkWith` in `scripts/data.js`.
- **Custom furniture (`furniture.html`):** all six items, or one item with `?item=sofa` (`bed`, `curtain`, `blinds`, `invisible-grill`, `wallpaper`). Each item page has a photo, the materials used and a short contact form. Edit `furniture` in `scripts/data.js`.
- **Get a quote (`calculator.html`):** home, rooms, package, wardrobes, contact details, then the estimate. Wardrobes are required from 3 BHK upwards (`wardrobesRequiredFrom` in `scripts/data.js`) and optional for 1 and 2 BHK. The estimate can be downloaded as a PDF (`scripts/quote-pdf.js`).
- **About (`about.html`)**

One typeface (Plus Jakarta Sans) is used throughout, set in `styles/tokens.css`.

### Rates to confirm
The client's document lists no prices. In `scripts/data.js`, items marked `rateToConfirm` (veneer, MR plywood, BWR plywood) reuse the rate of the closest existing option.

It also gives no material details for curtains, blinds, invisible grills and wallpaper. Those items are marked `toConfirm` in `furniture` and list common options.

### How leads are saved
`scripts/leads.js` posts to `POST /api/leads`. In the calculator, **See my estimate** sends the lead first, and the estimate appears only after the server confirms it is saved. If the customer changes their answers, the same lead is updated. The contact form and the furniture pages save leads the same way.

This needs `server.py` running. On a static host (for example Vercel without a backend) leads cannot be saved, so customers **will not see an estimate**; they are told the details were not sent and are offered WhatsApp.

## Local Preview & Admin Backend
No external dependencies required (uses Python 3 standard library + SQLite 3):

```bash
python server.py
```

- **Public Website:** `http://localhost:8000/`
- **Quote Calculator:** `http://localhost:8000/calculator.html`
- **Admin Panel (Leads & Homepage Slides):** `http://localhost:8000/admin`
- **Default Admin Login:** `admin` / `aayrek2026` *(change inside **Settings** after signing in)*

### Backend & Admin Panel Features (`server.py` + `admin/`)
- **Sidebar Admin Console:** Clean Midnight Navy & Brushed Brass interface built around **Dashboard**, **Leads**, **Homepage Slides**, and **Settings**.
- **Lead Capture (`POST /api/leads`):** Saves quotes with wardrobes (`COMPLETE`), quotes without (`HOME_ONLY`), contact form enquiries (`BRIEF`) and custom furniture enquiries (`FURNITURE`). Leads can be filtered by type.
- **Lead Management:** Search, filter by status/source/city, sort by value or follow-up date, open the full **Lead Dossier Drawer** (complete room/package/wardrobe breakdown, activity timeline, internal notes, priority, follow-up date), one-click WhatsApp/Call/Email actions, manual lead entry, and Excel-ready CSV export.
- **Daily Homepage Slide Uploads:** Upload high-quality JPG, PNG, WebP, or AVIF photos directly to the rotating homepage hero banner (stored in `uploads/hero/`), preview immediately, reorder, hide/show, edit metadata, or delete.
- **Persistent SQLite Database:** Stored automatically in `data/aayrek.db`. You can override `HOST`, `PORT`, `ADMIN_USER`, and `ADMIN_PASSWORD` with environment variables.
