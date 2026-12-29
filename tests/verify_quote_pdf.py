"""Optional integration test. Requires Playwright Chromium and PyMuPDF."""

import os
import tempfile
import threading
from pathlib import Path

import pymupdf
from playwright.sync_api import sync_playwright
from verify_pricing_e2e import server


def main():
    server.init_db()
    server.AayrekHandler.log_message = lambda *a: None
    http = server.ThreadingHTTPServer(("127.0.0.1", 0), server.AayrekHandler)
    threading.Thread(target=http.serve_forever, daemon=True).start()
    url = "http://127.0.0.1:" + str(http.server_port)
    with sync_playwright() as pl:
        tmp = tempfile.TemporaryDirectory()
        b = pl.chromium.launch()
        page = b.new_page(viewport={"width": 1366, "height": 880})
        page.set_default_timeout(8000)
        page.route(
            "**/*",
            lambda route: (
                route.continue_()
                if route.request.url.startswith(url)
                else route.abort()
            ),
        )
        errors = []
        page.on("pageerror", lambda ex: errors.append(str(ex)))
        page.goto(url + "/admin/")
        page.fill("#loginUser", "admin")
        page.fill("#loginPass", "testpass-e2e")
        page.click("#loginSubmit")
        page.click('[data-view="pricing"]')
        page.wait_for_selector("#prQuote table")

        def download(selector, name):
            with page.expect_download(timeout=10000) as pending:
                page.click(selector)
            path = Path(tmp.name) / (name + ".pdf")
            pending.value.save_as(path)
            with pymupdf.open(path) as pdf:
                text = " ".join(" ".join(p.get_text() for p in pdf).split())
                if os.getenv("QUOTE_SCREENSHOTS"):
                    pdf[0].get_pixmap().save(
                        os.path.join(tempfile.gettempdir(), name + ".png")
                    )
                return text

        def shot(name):
            if os.getenv("QUOTE_SCREENSHOTS"):
                page.wait_for_timeout(500)
                page.screenshot(path=tempfile.gettempdir() + "/" + name + ".png")

        shot("aydesk")
        for width in [390, 320, 960, 1440]:
            page.set_viewport_size({"width": width, "height": 870})
            if width == 390:
                shot("aymobile")
            for tab in ["wardrobe", "kitchen", "ceiling", "totals"]:
                page.click('[data-pr-tab="' + tab + '"]')
                assert page.evaluate(
                    "document.documentElement.scrollWidth <= innerWidth"
                )

        def fill(path, val):
            page.fill('[data-pr-path="' + path + '"]', str(val))

        assert page.input_value('[data-pr-path="totals.rangeLowFactor"]') == "8"
        fill("totals.discountPct", 99)
        assert page.is_disabled("#prSaveBtn")
        fill("totals.discountPct", 10)
        fill("totals.gstPct", 18)
        fill("totals.handlingFeePct", 5)
        fill("totals.cityMultipliers.Hyderabad", -4)
        fill("totals.rangeLowFactor", 7.5)
        fill("totals.rangeHighFactor", 12)
        fill("totals.roundStep", 1000)
        page.click("[data-pr-tab=kitchen]")
        fill("kitchen.layoutSides.l.0", 9)
        fill("kitchen.ratePerFt", 17500)
        fill("kitchen.packageFactors.aarav", 20)
        fill("kitchen.hardwarePrices.tandem", 1299)
        page.click("[data-pr-tab=wardrobe]")
        fill("wardrobe.finishRates.laminate", 1560)
        page.click("[data-pr-tab=ceiling]")
        fill("ceiling.designRates.plain", 175)
        page.click("#prEdit")
        page.click("#prChoices summary")
        page.fill("[data-hw-qty=tandem]", "2")
        page.fill("[data-sample=ceilingArea]", "481")
        page.select_option("[data-sample=ceilingDesignId]", "plain")
        shot("aychoices")
        page.click("#prApply")
        page.click("[data-pr-tab=totals]")
        shot("aydraft")
        draft = download("#prPdf", "aydraftpdf")
        assert "DRAFT" in draft and "Sample estimate" in draft
        expected = page.inner_text(".pr-total strong")
        page.click("#prSaveBtn")
        page.wait_for_selector("#prStatus:not(.pending)")
        assert page.inner_text(".pr-total strong") == expected
        rates = page.request.get(url + "/api/pricing").json()["pricing"]
        assert (
            rates["totals"]["rangeLowFactor"] == 0.925
            and rates["kitchen"]["packageFactors"]["aarav"] == 1.2
        )
        page.goto(url + "/admin/pricing.html")
        page.wait_for_selector("#prQuote table")
        assert page.input_value('[data-pr-path="totals.rangeLowFactor"]') == "7.5"
        page.select_option("[data-sample=pkgId]", "anant")
        page.click("#prEdit")
        page.fill("[data-sample=kitchenCount]", "0")
        page.click("#prCancel")
        assert "Kitchen" in page.inner_text("#prQuote")
        page.route("**/api/pricing", lambda route: route.abort(), times=1)
        page.goto(url + "/calculator.html")
        page.click("#cpRetryRates")
        page.wait_for_selector("#cpNext:enabled")
        requests = []
        page.on(
            "request",
            lambda r: (
                requests.append(r.post_data_json)
                if r.url.endswith("/api/leads")
                else None
            ),
        )
        for _ in range(3):
            page.click("#cpNext")
        page.fill("#cpName", "Test User")
        page.fill("#cpPhone", "9000000000")
        page.click("#cpNext")
        for part in ["kitchen", "wardrobe", "ceiling"]:
            page.click('[data-open="' + part + '"]')
            for _ in range(9):
                page.wait_for_timeout(300)
                if page.locator("[data-open=kitchen]").count():
                    break
                plus = page.locator('[data-hwqty=tandem][data-delta="1"]')
                if plus.count():
                    plus.click()
                    plus.click()
                page.click("#cpNext")
            print(part, requests[-1]["estimateRange"])
        record = requests[-1]
        assert record["handlingFeePct"] == 5
        assert len(record["parts"]) == 3
        assert record["estimateRange"] == expected, (record["estimateRange"], expected)
        # A rate edit after submission must not reprice an issued estimate on export.
        rates["totals"]["handlingFeePct"] = 50
        assert page.request.put(url + "/api/admin/pricing", data={"pricing": rates}).ok
        customer = download("[data-do=pdf]", "aycustomerpdf")
        assert "DRAFT" not in customer and "Test User" in customer
        for text in [draft, customer]:
            for amount in [expected] + [p["range"] for p in record["parts"]]:
                assert amount.replace("₹", "Rs. ").replace(" – ", " ") in text, (
                    amount,
                    text,
                )
            assert "(5%" in text and "10% discount" in text and "18% GST" in text
            assert "City adjustment -4%" in text and "Tandem drawers × 2" in text
        page.goto(url + "/admin/")
        page.click("[data-view=leads]")
        page.wait_for_selector("#leadsTableBody tr")
        page.click("#leadsTableBody tr")
        page.wait_for_selector("#drawerBody .d-section")
        assert expected in page.inner_text("#drawerBody")
        assert not errors, errors
        print("PASS. Draft PDF, calculator, issued PDF and lead agree:", expected)

        # Multi-page PDF check with 9 categories (3 built-ins + 6 presets)
        import re

        plan_meta = page.request.get(url + "/api/admin/quote-plan").json()
        preset_ids = ["foyer", "countertops", "study-unit", "bathroom-vanity", "tv-unit", "flooring"]
        page.goto(url + "/admin/")
        page.wait_for_function("() => window.AAYREK_CATALOG && window.AAYREK_PLAN")
        dyn_payload = page.evaluate(
            """([savedPlan, ids]) => {
                const P = window.AAYREK_PLAN;
                const CAT = window.AAYREK_CATALOG;
                const plan = P.merge(savedPlan);
                const prices = {};
                for (const id of ids) {
                    const cat = CAT.clonePreset(id);
                    (cat.steps || []).forEach(s => (s.items || []).forEach(it => {
                        if (Array.isArray(it.bestFor)) it.bestFor = it.bestFor.join(', ');
                    }));
                    const { defaultPricing } = P.addExtra(plan, cat, 'all');
                    prices[`extras.${id}.baseRate`] = defaultPricing.baseRate;
                    prices[`extras.${id}.minVal`] = defaultPricing.minVal;
                    prices[`extras.${id}.maxVal`] = defaultPricing.maxVal;
                    Object.entries(defaultPricing.packageFactors || {}).forEach(([k, v]) => {
                        prices[`extras.${id}.packageFactors.${k}`] = v;
                    });
                    Object.entries(defaultPricing.stepPrices || {}).forEach(([sid, items]) => {
                        Object.entries(items).forEach(([iid, v]) => {
                            prices[`extras.${id}.stepPrices.${sid}.${iid}`] = v;
                        });
                    });
                }
                const titles = Object.fromEntries(ids.map(id => [id, P.extraOf(plan, id).title]));
                return { plan: P.pack(plan), prices, titles };
            }""",
            [plan_meta.get("plan"), preset_ids],
        )
        saved_multi = page.request.put(
            url + "/api/admin/quote-plan",
            data={"plan": dyn_payload["plan"], "prices": dyn_payload["prices"], "rev": (plan_meta.get("plan") or {}).get("rev", "")},
        )
        assert saved_multi.ok, saved_multi.text()

        page.goto(url + "/calculator.html")
        page.wait_for_selector("#cpNext:enabled")
        for _ in range(3):
            page.click("#cpNext")
        page.fill("#cpName", "Multi Page User")
        page.fill("#cpPhone", "9111111111")
        page.click("#cpNext")
        page.wait_for_selector(".cp-quote-progress")
        assert "0 of 9 quoted" in page.inner_text(".cp-quote-progress"), page.inner_text(".cp-quote-progress")

        all_parts = ["kitchen", "wardrobe", "ceiling", *preset_ids]
        for part in all_parts:
            page.click(f'[data-open="{part}"]')
            for _ in range(12):
                page.wait_for_timeout(150)
                if page.locator('[data-open="kitchen"]').count():
                    break
                if page.locator(".cp-stone-filters").count():
                    step_text = page.inner_text("#cpViewport")
                    assert not re.search(r"₹\s*\d", step_text), f"Currency leak on {part}: {step_text[:200]}"
                page.click("#cpNext")
            assert page.locator('[data-open="kitchen"]').count(), f"Did not return to overview after {part}"
        assert "9 of 9 quoted" in page.inner_text(".cp-quote-progress"), page.inner_text(".cp-quote-progress")

        with page.expect_download(timeout=15000) as pending:
            page.click("[data-do=pdf]")
        multi_path = Path(tmp.name) / "multipage.pdf"
        pending.value.save_as(multi_path)
        with pymupdf.open(multi_path) as pdf:
            page_count = len(pdf)
            assert page_count >= 2, f"Expected multi-page PDF for 9 categories, got {page_count} page(s)"
            all_text = []
            footer_line_pt = 277.0 * 72.0 / 25.4  # y=277mm divider in scripts/quote-pdf.js
            for idx, pg in enumerate(pdf, start=1):
                pg_text = " ".join(pg.get_text().split())
                all_text.append(pg_text)
                assert f"{idx} / {page_count}" in pg_text, f"Missing footer {idx} / {page_count} on page {idx}"
                for x0, y0, x1, y1, txt, *_ in pg.get_text("blocks"):
                    clean_txt = " ".join(txt.split())
                    if not clean_txt:
                        continue
                    if f"{idx} / {page_count}" in clean_txt or "@" in clean_txt or "AAYREK" in clean_txt or y0 >= footer_line_pt:
                        continue
                    assert y1 <= footer_line_pt, f"Page {idx} body block overlaps footer (y1={y1:.1f} > {footer_line_pt:.1f}): {clean_txt}"
            joined = " ".join(all_text)
            for label in ["Kitchen", "Wardrobe", "False ceiling", *dyn_payload["titles"].values()]:
                assert label in joined, f"Missing category title {label!r} in multi-page PDF"
            if os.getenv("QUOTE_SCREENSHOTS"):
                for idx, pg in enumerate(pdf, start=1):
                    pg.get_pixmap().save(os.path.join(tempfile.gettempdir(), f"multipage_{idx}.png"))

        assert not errors, errors
        print(f"PASS. Multi-page PDF verified: 9 categories, {page_count} pages, no footer overlap.")
        b.close()
        http.shutdown()
        tmp.cleanup()


if __name__ == "__main__":
    main()
