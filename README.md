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
- **Modular kitchen & wardrobe (`kitchen-wardrobe.html`):** layouts, materials and a contact form. Edit `scripts/kitchen-wardrobe.js`.

Main headings use Gilda Display and everything else uses Plus Jakarta Sans, both set in `styles/tokens.css`.

Photos are WebP files. The `.jpg` files in `assets/images` are the originals and no page loads them. Hero photos also have a `-1600` copy for smaller screens; if you replace one, replace both. Sources and licences are in the `CREDITS.md` files.

Page changes and calculator steps are animated by the browser itself (`styles/transitions.css`, `scripts/transitions.js`). To change the speed, edit `--page-time`. Browsers without this feature, and visitors who prefer reduced motion, get a normal page change.

On the home page, the custom furniture line moves with the scroll (`scripts/furniture-stage.js`). In the six steps, a drawn designer walks in and explains each one (`scripts/journey-guide.js`); what she says is `says` in `journeySteps` in `scripts/data.js`. Visitors who prefer reduced motion see the plain furniture grid and a still figure.

### Rates to confirm
The client's document lists no prices. In `scripts/data.js`, items marked `rateToConfirm` (veneer, MR plywood, BWR plywood) reuse the rate of the closest existing option.

It also gives no material details for curtains, blinds, invisible grills and wallpaper. Those items are marked `toConfirm` in `furniture` and list common options.

### How leads are saved
`scripts/leads.js` posts to `POST /api/leads`. In the calculator, **See my estimate** sends the lead first, and the estimate appears only after the server confirms it is saved. If the customer changes their answers, the same lead is updated. The contact form and the furniture pages save leads the same way.

If a lead cannot be saved, the customer **does not see an estimate**; they are told the details were not sent and are offered WhatsApp.

## Local Preview & Admin Backend
```bash
pip install -r requirements.txt
python server.py
```

With `DATABASE_URL` in `.env` (see `.env.example`) leads are saved in Supabase. Without it they go to a local SQLite file, `data/aayrek.db`, and nothing needs installing. The start-up message says which one is in use.

- **Public Website:** `http://localhost:8000/`
- **Quote Calculator:** `http://localhost:8000/calculator.html`
- **Admin Panel (Leads & Homepage Slides):** `http://localhost:8000/admin`
- **First Admin Login:** `admin` with the password in `ADMIN_PASSWORD`, or `aayrek2026` if none was set. That shipped password only works on this computer: change it under **Settings** before signing in online.

### Backend & Admin Panel Features (`server.py` + `admin/`)
- **Sidebar Admin Console:** Clean Midnight Navy & Brushed Brass interface built around **Dashboard**, **Leads**, **Homepage Slides**, and **Settings**.
- **Lead Capture (`POST /api/leads`):** Saves quotes with wardrobes (`COMPLETE`), quotes without (`HOME_ONLY`), contact form enquiries (`BRIEF`) and custom furniture enquiries (`FURNITURE`). Leads can be filtered by type.
- **Lead Management:** Search, filter by status/source/city, sort by value or follow-up date, open the full **Lead Dossier Drawer** (complete room/package/wardrobe breakdown, activity timeline, internal notes, priority, follow-up date), one-click WhatsApp/Call/Email actions, manual lead entry, and Excel-ready CSV export.
- **Daily Homepage Slide Uploads:** Upload high-quality JPG, PNG, WebP, or AVIF photos directly to the rotating homepage hero banner (stored in Supabase, or in `uploads/hero/` when running on SQLite), preview immediately, reorder, hide/show, edit metadata, or delete.
- **Settings:** `HOST`, `PORT`, `ADMIN_USER` and `ADMIN_PASSWORD` can be set in `.env`.

### Putting it online (Vercel)
`vercel.json` and `api/index.py` run the same server on Vercel, in Dublin, next to the database.

1. Start `python server.py` once with the live `DATABASE_URL`; this creates any missing tables.
2. Sign in at `http://localhost:8000/admin` and change the password under **Settings**.
3. In Vercel, add `DATABASE_URL` under **Settings → Environment Variables**, then deploy.
4. Open `/api/health` on the live site. It should say `"database": "online"`.
