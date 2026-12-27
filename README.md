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
- **Get a quote (`calculator.html`):** home, rooms, package, then contact details, which must be sent before **Know your quote** opens. That page has three short flows:
  - **Kitchen:** layout, measurements, finish, board, hardware.
  - **Wardrobe:** number and size, doors, finish, board, and hardware if the package offers any.
  - **False ceiling:** rooms, measurements, design, and material or lights if the package offers any.

  Which questions, finishes, boards, hardware and ceilings each package shows is set in **Admin → Quotation Builder**. A step with only one choice is left out. From 3 BHK upwards the total appears only once the wardrobe quote is made; the builder can change this too. The quote can be downloaded as a PDF (`scripts/quote-pdf.js`).
- **About (`about.html`)**
- **Modular kitchen & wardrobe (`kitchen-wardrobe.html`):** layouts, materials and a contact form. Edit `scripts/kitchen-wardrobe.js`.

Main headings use Gilda Display and everything else uses Plus Jakarta Sans, both set in `styles/tokens.css`.

Photos are WebP files. The `.jpg` files in `assets/images` are the originals and no page loads them. Hero photos also have a `-1600` copy for smaller screens; if you replace one, replace both. Sources and licences are in the `CREDITS.md` files.

Page changes and calculator steps are animated by the browser itself (`styles/transitions.css`, `scripts/transitions.js`). To change the speed, edit `--page-time`. Browsers without this feature, and visitors who prefer reduced motion, get a normal page change.

On the home page, the custom furniture line moves with the scroll (`scripts/furniture-stage.js`). In the six steps, a drawn designer walks in and explains each one (`scripts/journey-guide.js`); what she says is `says` in `journeySteps` in `scripts/data.js`. Visitors who prefer reduced motion see the plain furniture grid and a still figure.

### Changing the quotation flow

Open **Admin → Quotation Builder**, choose a package, then Kitchen, Wardrobe, False ceiling or Package card. There the admin can:
- switch a whole quote or a single question on or off (the starting choice is used when a question is off);
- tick what the package offers, choose the starting choice and starting hardware quantities;
- add, edit or delete finishes, boards, doors, sizes, ceiling designs, materials and hardware, with a photo and price;
- write the points on the package card and choose from which home size the wardrobe quote is needed.

**Save & publish** applies to new quotes; quotes already made keep their details. The order of the questions and the kitchen shapes are part of the calculator and are not editable. Gypsum board and POP are ready as ceiling materials but no package offers them until they are ticked.

The original setup is in `scripts/data.js`. Saved choices are one row (`quote-plan`) in the `pricing_config` table, checked by `clean_quote_plan` in `server.py`; `scripts/quote-plan.js` joins the two for the calculator and the admin. Until the first save the original setup is used. Test with `python tests/verify_quote_plan.py` (needs Node).

### Managing quotation prices

Open **Admin → Pricing & quotes** or `/admin/pricing.html`. Save publishes rates for new calculator sessions. Existing sessions retain a single price list while the customer adds categories. The calculator requires the pricing API and offers a retry if it cannot load rates.

Use **Edit project** to choose dimensions, hardware and finishes or enter zero to omit a category. The preview uses the selected layout’s default wall lengths. Sample selections stay local. **Download sample PDF** exports the current preview, including unsaved edits, without creating a lead. **Restore defaults** prepares a draft across all categories. **Save rates** publishes it.

Enter adjustments as percentages. For example, a kitchen package adjustment of 20 adds 20% to the base rate. A city adjustment of -4 reduces each category by 4%. Use positive distances for the lower and upper limits, such as 8 below and 10 above. The API retains its existing multiplier format.

Run `python tests/verify_pricing_e2e.py` for rate calculations and API coverage. The optional `python tests/verify_quote_pdf.py` test requires Playwright with Chromium and PyMuPDF. It uses a temporary SQLite database, downloads a draft and customer PDF and checks their amounts against the calculator and lead. The browser loads the bundled jsPDF library only when exporting.

The public calculator and admin preview use `scripts/quote-math.js`. Each category gets the city adjustment, discount and GST, then rounds to rupees. The lead value adds those amounts and the handling fee, a percentage of the total including GST. The customer range uses the low and high factors and rounds each category separately before adding the fee. New calculator submissions store the quoted ranges in the lead details. Earlier records keep their original data.

Prices and factors are database settings. What each package offers is set in the Quotation Builder, which also stores the price of items added there. Cities and the original items are defined in `scripts/data.js`; adding items to that file also needs a price in `DEFAULT_PRICING` in `server.py`. The calculator submits the computed amounts to the server, which stores them without independently repricing the project.

### Rates to confirm
The client's document lists no prices. In `scripts/data.js`, items marked `rateToConfirm` are:
- Veneer, MR plywood and BWR plywood: they reuse the rate of the closest existing option.
- Kitchen (`kitchen.ratePerFt`): set so that a standard 14 ft L-shaped kitchen costs what the site showed before.
- False ceilings (`ceilingDesigns`): based on published market rates in India. Decide with the client whether they include GST.

It also gives no material details for curtains, blinds, invisible grills and wallpaper. Those items are marked `toConfirm` in `furniture` and list common options.

### How leads are saved
`scripts/leads.js` posts to `POST /api/leads`. In the calculator, **Send my details** saves the lead with the home, rooms and package. Each finished quote (kitchen, wardrobe, false ceiling) then updates the same lead, and its price appears only after the server confirms it is saved. The contact form and the furniture pages save leads the same way.

If a lead cannot be saved, the customer **does not see a price**; they are told the details were not sent and are offered WhatsApp.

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
- **Lead Capture (`POST /api/leads`):** Saves customers who made at least one quote (`COMPLETE`), customers who only sent their home and package (`HOME_ONLY`), contact form enquiries (`BRIEF`) and custom furniture enquiries (`FURNITURE`). Leads can be filtered by type.
- **Lead Management:** Search, filter by status/source/city, sort by value or follow-up date, open the full **Lead Dossier Drawer** (home, kitchen, wardrobe and false ceiling choices, activity timeline, internal notes, priority, follow-up date), one-click WhatsApp/Call/Email actions, manual lead entry, and Excel-ready CSV export.
- **Daily Homepage Slide Uploads:** Upload high-quality JPG, PNG, WebP, or AVIF photos directly to the rotating homepage hero banner (stored in Supabase, or in `uploads/hero/` when running on SQLite), preview immediately, reorder, hide/show, edit metadata, or delete.
- **Settings:** `HOST`, `PORT`, `ADMIN_USER` and `ADMIN_PASSWORD` can be set in `.env`.

### Putting it online (Vercel)
`vercel.json` and `api/index.py` run the same server on Vercel, in Dublin, next to the database.

1. Start `python server.py` once with the live `DATABASE_URL`; this creates any missing tables.
2. Sign in at `http://localhost:8000/admin` and change the password under **Settings**.
3. In Vercel, add `DATABASE_URL` under **Settings → Environment Variables**, then deploy.
4. Open `/api/health` on the live site. It should say `"database": "online"`.
