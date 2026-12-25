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
        fill("totals.designFee", 12345)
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
        assert record["designFee"] == 14567
        assert len(record["parts"]) == 3
        assert record["estimateRange"] == expected, (record["estimateRange"], expected)
        # A rate edit after submission must not reprice an issued estimate on export.
        rates["totals"]["designFee"] = 99999
        assert page.request.put(url + "/api/admin/pricing", data={"pricing": rates}).ok
        customer = download("[data-do=pdf]", "aycustomerpdf")
        assert "DRAFT" not in customer and "Test User" in customer
        for text in [draft, customer]:
            for amount in [expected] + [p["range"] for p in record["parts"]]:
                assert amount.replace("₹", "Rs. ").replace(" – ", " ") in text, (
                    amount,
                    text,
                )
            assert "Rs. 14,567" in text and "10% discount" in text and "18% GST" in text
            assert "City adjustment -4%" in text and "Tandem drawers × 2" in text
        page.goto(url + "/admin/")
        page.click("[data-view=leads]")
        page.wait_for_selector("#leadsTableBody tr")
        page.click("#leadsTableBody tr")
        page.wait_for_selector("#drawerBody .d-section")
        assert expected in page.inner_text("#drawerBody")
        assert not errors, errors
        print("PASS. Draft PDF, calculator, issued PDF and lead agree:", expected)
        b.close()
        http.shutdown()
        tmp.cleanup()


if __name__ == "__main__":
    main()
