#!/usr/bin/env python3
"""
End-to-End Pricing Reconciliation Test Suite for AAYREK Interiors.

Tests (completely isolated — uses a temporary SQLite database, never touches .env or Supabase):
  1. Exact default parity between scripts/data.js and server.py DEFAULT_PRICING.
  2. Admin & Public Pricing API lifecycle (401 guard, login, PUT, cache invalidation, clamping, reset).
  3. Mathematical scenarios comparing independent Python ground-truth vs. real admin/pricing.js.
  4. Lead persistence check verifying server.py parse_estimated_value() includes Kitchen + Wardrobe + Ceiling + Design Fee.
  5. Exact invariant: Kitchen Low + Wardrobe Low + Ceiling Low + Fee === Total Low (and High === High) for EVERY scenario.

Usage:
    python tests/verify_pricing_e2e.py
"""

from __future__ import annotations

import copy
import http.cookiejar
import json
import os
import subprocess
import sys
import tempfile
import threading
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

# Force isolated temp SQLite before importing server
_TMP_DIR = tempfile.TemporaryDirectory(prefix="aayrek_pricing_test_", ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = ""
os.environ["ADMIN_USER"] = "admin"
os.environ["ADMIN_PASSWORD"] = "testpass-e2e"

import db  # noqa: E402

db.DATABASE_URL = ""
db.USE_POSTGRES = False
db.SQLITE_PATH = Path(_TMP_DIR.name) / "test.db"

import server  # noqa: E402


def round_to(amount: float, step: int) -> int:
    s = max(1, int(step))
    return int(round(amount / s) * s)


def reference_quote(p: dict, spec: dict) -> dict:
    """Independent ground-truth implementation of AAYREK pricing rules."""
    pkg = spec["pkgId"]
    city = spec["city"]

    k_hw_map = spec.get("kitchenHw")
    if isinstance(k_hw_map, dict):
        k_hw = sum(p["kitchen"]["hardwarePrices"][hid] * max(0, int(qty)) for hid, qty in k_hw_map.items())
    else:
        k_hw = sum(p["kitchen"]["hardwarePrices"][hid] for hid in spec.get("kitchenHwIds", []))
    k_base = spec["kitchenCount"] * (spec["kitchenFeet"] * p["kitchen"]["ratePerFt"] * p["kitchen"]["packageFactors"][pkg] + k_hw)

    w_hw = sum(p["wardrobe"]["hardwarePrices"][hid] for hid in spec["wardrobeHwIds"])
    w_area = p["wardrobe"]["heightSqft"][spec["wardrobeHeightId"]] * (p["wardrobe"]["widthFt"][spec["wardrobeWidthId"]] / 6.0)
    w_base = spec["wardrobeCount"] * (
        w_area
        * p["wardrobe"]["finishRates"][spec["wardrobeFinishId"]]
        * p["wardrobe"]["doorMultipliers"][spec["wardrobeDoorId"]]
        * p["wardrobe"]["boardMultipliers"][spec["wardrobeBoardId"]]
        + w_hw
    )

    c_base = spec["ceilingArea"] * p["ceiling"]["designRates"][spec["ceilingDesignId"]]

    city_mul = p["totals"]["cityMultipliers"][city]
    disc_mul = 1.0 - max(0.0, min(90.0, float(p["totals"]["discountPct"]))) / 100.0
    gst_mul = 1.0 + max(0.0, float(p["totals"]["gstPct"])) / 100.0
    low_f = float(p["totals"]["rangeLowFactor"])
    high_f = float(p["totals"]["rangeHighFactor"])
    step = int(p["totals"]["roundStep"])

    def adj(base: float) -> dict:
        cost = int(round(base * city_mul * disc_mul * gst_mul))
        return {"base": base, "cost": cost, "low": round_to(cost * low_f, step), "high": round_to(cost * high_f, step)}

    k, w, c = adj(k_base), adj(w_base), adj(c_base)
    has_parts = spec["kitchenCount"] or spec["wardrobeCount"] or spec["ceilingArea"]
    fee_pct = max(0.0, float(p["totals"]["handlingFeePct"]))
    sum_exact = k["cost"] + w["cost"] + c["cost"]
    sum_low = k["low"] + w["low"] + c["low"]
    sum_high = k["high"] + w["high"] + c["high"]
    fee = int(round(sum_exact * fee_pct / 100.0)) if has_parts else 0
    fee_low = int(round(sum_low * fee_pct / 100.0)) if has_parts else 0
    fee_high = int(round(sum_high * fee_pct / 100.0)) if has_parts else 0
    total_low = sum_low + fee_low
    total_high = sum_high + fee_high
    return {
        "kitchen": k,
        "wardrobe": w,
        "ceiling": c,
        "fee": fee,
        "feeLow": fee_low,
        "feeHigh": fee_high,
        "exactGrand": sum_exact + fee,
        "totalLow": total_low,
        "totalHigh": total_high,
    }


def check_data_js_parity() -> None:
    script = r"""
const fs = require('fs');
const vm = require('vm');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(process.argv[1], 'utf8'), ctx);
const D = ctx.window.AAYREK_DATA;
const C = D.calculator;
console.log(JSON.stringify({
  kitchen: {
    ratePerFt: C.kitchen.ratePerFt,
    minFt: C.kitchen.minFt,
    maxFt: C.kitchen.maxFt,
    packageFactors: Object.fromEntries(D.packages.map(p => [p.id, p.kitchenFactor])),
    layoutSides: Object.fromEntries(C.kitchen.layouts.map(l => [l.id, l.sides])),
  },
  wardrobe: {
    finishRates: Object.fromEntries(C.finishes.map(f => [f.id, f.ratePerSqft])),
    doorMultipliers: Object.fromEntries(C.wardrobeTypes.map(t => [t.id, t.multiplier])),
    boardMultipliers: Object.fromEntries(C.coreMaterials.map(b => [b.id, b.multiplier])),
    heightSqft: Object.fromEntries(C.wardrobeHeights.map(h => [h.id, h.widthSqft])),
    widthFt: Object.fromEntries(C.wardrobeWidths.map(w => [w.id, w.ft])),
  },
  ceiling: {
    minFt: C.ceiling.minFt,
    maxFt: C.ceiling.maxFt,
    designRates: Object.fromEntries(C.ceilingDesigns.map(d => [d.id, d.ratePerSqft])),
  },
  cityMultipliers: C.cityMultiplier,
  hardwareIds: C.hardwareOptions.map(h => h.id),
}));
"""
    raw = subprocess.check_output(["node", "-e", script, str(ROOT / "scripts" / "data.js")], text=True)
    js_defaults = json.loads(raw)
    py_defaults = server.DEFAULT_PRICING

    assert js_defaults["kitchen"]["ratePerFt"] == py_defaults["kitchen"]["ratePerFt"]
    assert js_defaults["kitchen"]["minFt"] == py_defaults["kitchen"]["minFt"]
    assert js_defaults["kitchen"]["maxFt"] == py_defaults["kitchen"]["maxFt"]
    assert js_defaults["kitchen"]["packageFactors"] == py_defaults["kitchen"]["packageFactors"]
    assert js_defaults["kitchen"]["layoutSides"] == py_defaults["kitchen"]["layoutSides"]
    assert js_defaults["wardrobe"] == {k: v for k, v in py_defaults["wardrobe"].items() if k != "hardwarePrices"}
    assert js_defaults["ceiling"]["minFt"] == py_defaults["ceiling"]["minFt"]
    assert js_defaults["ceiling"]["maxFt"] == py_defaults["ceiling"]["maxFt"]
    assert set(js_defaults["ceiling"]["designRates"].keys()) == {"plain", "cove", "tray"}
    for did, rate in js_defaults["ceiling"]["designRates"].items():
        assert rate == py_defaults["ceiling"]["designRates"][did]
    assert js_defaults["cityMultipliers"] == py_defaults["totals"]["cityMultipliers"]
    assert set(js_defaults["hardwareIds"]) == set(py_defaults["kitchen"]["hardwarePrices"].keys())
    assert set(js_defaults["hardwareIds"]) == set(py_defaults["wardrobe"]["hardwarePrices"].keys())
    print("[PASS] 1. data.js defaults and server.py DEFAULT_PRICING match 100%.")


def check_js_math_scenarios(custom_pricing: dict) -> list[tuple[dict, dict]]:
    scenarios = [
        {"name": "Default AARAV Hyd", "pricing": server.DEFAULT_PRICING, "pkgId": "aarav", "city": "Hyderabad", "kitchenCount": 1, "kitchenFeet": 14, "kitchenHwIds": [], "wardrobeCount": 2, "wardrobeHeightId": "7ft", "wardrobeWidthId": "6ft", "wardrobeFinishId": "laminate", "wardrobeDoorId": "sliding", "wardrobeBoardId": "hdhmr", "wardrobeHwIds": [], "ceilingArea": 500, "ceilingDesignId": "cove"},
        {"name": "AADI Compact Machilipatnam", "pricing": server.DEFAULT_PRICING, "pkgId": "aadi", "city": "Machilipatnam", "kitchenCount": 1, "kitchenFeet": 10, "kitchenHwIds": [], "wardrobeCount": 1, "wardrobeHeightId": "6ft", "wardrobeWidthId": "4ft", "wardrobeFinishId": "laminate", "wardrobeDoorId": "swing", "wardrobeBoardId": "mdf", "wardrobeHwIds": [], "ceilingArea": 280, "ceilingDesignId": "plain"},
        {"name": "ANANT Villa Vijayawada", "pricing": server.DEFAULT_PRICING, "pkgId": "anant", "city": "Vijayawada", "kitchenCount": 2, "kitchenFeet": 20, "kitchenHwIds": ["tandem", "spice-rack", "wicker-basket", "bottle-shutter"], "wardrobeCount": 4, "wardrobeHeightId": "9ft", "wardrobeWidthId": "10ft", "wardrobeFinishId": "veneer", "wardrobeDoorId": "sliding", "wardrobeBoardId": "bwp", "wardrobeHwIds": ["tandem", "wicker-basket"], "ceilingArea": 1200, "ceilingDesignId": "wood"},
        {"name": "Custom Rates + 10% Discount + Fee + 18% GST (Hyd)", "pricing": custom_pricing, "pkgId": "aarav", "city": "Hyderabad", "kitchenCount": 1, "kitchenFeet": 16, "kitchenHwIds": ["tandem", "bottle-shutter"], "wardrobeCount": 3, "wardrobeHeightId": "7ft", "wardrobeWidthId": "8ft", "wardrobeFinishId": "acrylic", "wardrobeDoorId": "sliding", "wardrobeBoardId": "bwp", "wardrobeHwIds": ["spice-rack", "wicker-basket"], "ceilingArea": 740, "ceilingDesignId": "profile"},
        {"name": "Custom Rates + Guntur + Straight Kitchen + Swing", "pricing": custom_pricing, "pkgId": "aadi", "city": "Guntur", "kitchenCount": 1, "kitchenFeet": 12, "kitchenHwIds": ["spice-rack"], "wardrobeCount": 2, "wardrobeHeightId": "4ft", "wardrobeWidthId": "6ft", "wardrobeFinishId": "paint", "wardrobeDoorId": "swing", "wardrobeBoardId": "mr", "wardrobeHwIds": ["bottle-shutter"], "ceilingArea": 360, "ceilingDesignId": "tray"},
        {"name": "Custom Rates + Other City + Zero Ceiling", "pricing": custom_pricing, "pkgId": "anant", "city": "Other", "kitchenCount": 1, "kitchenFeet": 20, "kitchenHwIds": ["tandem"], "wardrobeCount": 3, "wardrobeHeightId": "9ft", "wardrobeWidthId": "10ft", "wardrobeFinishId": "veneer", "wardrobeDoorId": "sliding", "wardrobeBoardId": "hdhmr", "wardrobeHwIds": ["tandem"], "ceilingArea": 0, "ceilingDesignId": "wood"},
        {"name": "Kitchen Hardware Quantities (tandem 6, spice 3, wicker 2, rolling 1)", "pricing": custom_pricing, "pkgId": "aarav", "city": "Hyderabad", "kitchenCount": 1, "kitchenFeet": 14, "kitchenHw": {"tandem": 6, "spice-rack": 3, "wicker-basket": 2, "bottle-shutter": 1}, "kitchenHwIds": [], "wardrobeCount": 2, "wardrobeHeightId": "7ft", "wardrobeWidthId": "6ft", "wardrobeFinishId": "laminate", "wardrobeDoorId": "sliding", "wardrobeBoardId": "hdhmr", "wardrobeHwIds": [], "ceilingArea": 400, "ceilingDesignId": "cove"},
    ]

    # Expand across every city & finish & ceiling combo for exhaustive coverage
    for city in ["Hyderabad", "Machilipatnam", "Vijayawada", "Guntur", "Other"]:
        scenarios.append({
            "name": f"Exhaustive city={city}",
            "pricing": custom_pricing,
            "pkgId": "aarav",
            "city": city,
            "kitchenCount": 1,
            "kitchenFeet": 14,
            "kitchenHwIds": ["tandem"],
            "wardrobeCount": 2,
            "wardrobeHeightId": "7ft",
            "wardrobeWidthId": "8ft",
            "wardrobeFinishId": "laminate",
            "wardrobeDoorId": "sliding",
            "wardrobeBoardId": "hdhmr",
            "wardrobeHwIds": ["wicker-basket"],
            "ceilingArea": 600,
            "ceilingDesignId": "cove",
        })
    for width_id in ["4ft", "6ft", "8ft", "10ft"]:
        scenarios.append({
            "name": f"Width scaling={width_id}",
            "pricing": custom_pricing,
            "pkgId": "aarav",
            "city": "Hyderabad",
            "kitchenCount": 1,
            "kitchenFeet": 14,
            "kitchenHwIds": [],
            "wardrobeCount": 2,
            "wardrobeHeightId": "7ft",
            "wardrobeWidthId": width_id,
            "wardrobeFinishId": "acrylic",
            "wardrobeDoorId": "swing",
            "wardrobeBoardId": "bwr",
            "wardrobeHwIds": [],
            "ceilingArea": 420,
            "ceilingDesignId": "plain",
        })
    for design_id in ["plain", "cove", "tray", "profile", "wood"]:
        scenarios.append({
            "name": f"Ceiling design={design_id}",
            "pricing": custom_pricing,
            "pkgId": "anant",
            "city": "Hyderabad",
            "kitchenCount": 1,
            "kitchenFeet": 14,
            "kitchenHwIds": [],
            "wardrobeCount": 2,
            "wardrobeHeightId": "7ft",
            "wardrobeWidthId": "6ft",
            "wardrobeFinishId": "veneer",
            "wardrobeDoorId": "sliding",
            "wardrobeBoardId": "bwp",
            "wardrobeHwIds": [],
            "ceilingArea": 512,
            "ceilingDesignId": design_id,
        })

    # A selected zero-price item still counts for the fee. An empty quote does not.
    zero = copy.deepcopy(custom_pricing)
    zero["kitchen"]["ratePerFt"] = 0
    zero["wardrobe"]["finishRates"]["laminate"] = 0
    zero["ceiling"]["designRates"]["cove"] = 0
    zero["totals"]["designFee"] = 12345
    for mask in range(8):
        scenarios.append({
            **scenarios[0], "name": f"Zero rates, selected parts {mask}",
            "pricing": zero, "kitchenCount": mask & 1, "wardrobeCount": (mask >> 1) & 1,
            "ceilingArea": 500 if mask & 4 else 0,
        })

    node_runner = r"""
const fs = require('fs');
const vm = require('vm');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const ctx = { window: {} };
for (const path of process.argv.slice(1)) vm.runInNewContext(fs.readFileSync(path, 'utf8'), ctx);
const fn = ctx.window.AAYREK_PRICING_MATH.computeQuoteBreakdown;
const results = input.map((s) => fn(s.pricing, s));
console.log(JSON.stringify(results));
"""
    raw = subprocess.check_output(
        ["node", "-e", node_runner, str(ROOT / "scripts" / "quote-math.js"), str(ROOT / "admin" / "pricing.js")],
        input=json.dumps(scenarios),
        text=True,
    )
    js_results = json.loads(raw)

    pairs = []
    for spec, js_res in zip(scenarios, js_results):
        ref = reference_quote(spec["pricing"], spec)
        assert js_res["kitchen"]["cost"] == ref["kitchen"]["cost"], f'{spec["name"]}: kitchen cost mismatch {js_res["kitchen"]["cost"]} vs {ref["kitchen"]["cost"]}'
        assert js_res["wardrobe"]["cost"] == ref["wardrobe"]["cost"], f'{spec["name"]}: wardrobe cost mismatch'
        assert js_res["ceiling"]["cost"] == ref["ceiling"]["cost"], f'{spec["name"]}: ceiling cost mismatch'
        assert js_res["fee"] == ref["fee"], f'{spec["name"]}: fee mismatch'
        assert js_res["feeLow"] == ref["feeLow"], f'{spec["name"]}: feeLow mismatch'
        assert js_res["feeHigh"] == ref["feeHigh"], f'{spec["name"]}: feeHigh mismatch'
        assert js_res["exactGrand"] == ref["exactGrand"], f'{spec["name"]}: exactGrand mismatch'
        assert js_res["totalLow"] == ref["totalLow"], f'{spec["name"]}: totalLow mismatch'
        assert js_res["totalHigh"] == ref["totalHigh"], f'{spec["name"]}: totalHigh mismatch'
        assert len(js_res["parts"]) == sum(bool(spec[k]) for k in ("kitchenCount", "wardrobeCount", "ceilingArea"))
        for key, bound, fee_key in [("totalLow", "rangeLow", "feeLow"), ("totalHigh", "rangeHigh", "feeHigh")]:
            assert js_res[key] == sum(line[bound] for line in js_res["parts"]) + js_res[fee_key]
        pairs.append((spec, ref))

    print(f"[PASS] 2. All {len(scenarios)} pricing scenarios match independent ground truth to the exact rupee.")
    return pairs


def check_live_api_and_lead_totals(custom_pricing: dict, sample_ref: dict) -> None:
    server.init_db()
    httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.AayrekHandler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()

    try:
        base = f"http://127.0.0.1:{port}"
        cj = http.cookiejar.CookieJar()
        op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

        def req(method: str, path: str, body=None):
            data = json.dumps(body).encode() if body is not None else None
            r = urllib.request.Request(base + path, data=data, method=method, headers={"Content-Type": "application/json"} if data else {})
            try:
                with op.open(r) as resp:
                    return resp.status, json.loads(resp.read().decode())
            except urllib.error.HTTPError as exc:
                return exc.code, json.loads(exc.read().decode())

        st, pub_def = req("GET", "/api/pricing")
        assert st == 200 and pub_def["pricing"] == server.DEFAULT_PRICING

        st, _ = req("GET", "/api/admin/pricing")
        assert st == 401

        st, login = req("POST", "/api/admin/login", {"username": "admin", "password": "testpass-e2e"})
        assert st == 200 and login["ok"]

        st, saved = req("PUT", "/api/admin/pricing", {"pricing": custom_pricing})
        assert st == 200 and saved["ok"]

        # Cache must be invalidated immediately
        st, pub_live = req("GET", "/api/pricing")
        assert st == 200 and pub_live["pricing"] == custom_pricing

        # Clamping guard
        extreme = copy.deepcopy(custom_pricing)
        extreme["totals"]["discountPct"] = 120
        extreme["kitchen"]["ratePerFt"] = -1000
        extreme["totals"]["roundStep"] = 0
        st, clamped = req("PUT", "/api/admin/pricing", {"pricing": extreme})
        assert st == 200
        assert clamped["pricing"]["totals"]["discountPct"] == 90
        assert clamped["pricing"]["kitchen"]["ratePerFt"] == 0
        assert clamped["pricing"]["totals"]["roundStep"] == 1

        # Restore custom pricing for lead check
        req("PUT", "/api/admin/pricing", {"pricing": custom_pricing})

        # Submit sequential leads across cities and verify AAY-<LOC>-0001 numbering
        lead_payload = {
            "source": "calculator",
            "stage": "COMPLETE",
            "submitted": True,
            "name": "Seq One",
            "phone": "9876543210",
            "city": "Hyderabad",
            "bhkLabel": "3 BHK (Large)",
            "packageName": "AARAV",
            "kitchenCost": sample_ref["kitchen"]["cost"],
            "wardrobeCost": sample_ref["wardrobe"]["cost"],
            "ceilingCost": sample_ref["ceiling"]["cost"],
            "handlingFee": sample_ref["fee"],
            "estimateRange": f'{sample_ref["totalLow"]} - {sample_ref["totalHigh"]}',
        }
        st, r1 = req("POST", "/api/leads", lead_payload)
        assert st in (200, 201) and r1["ok"] and r1["quoteId"] == "AAY-HYD-0001", f"Expected AAY-HYD-0001, got {r1}"

        # Updating same quoteId must NOT increment sequence
        st, r1b = req("POST", "/api/leads", {**lead_payload, "quoteId": "AAY-HYD-0001", "name": "Seq One Updated"})
        assert st in (200, 201) and r1b["quoteId"] == "AAY-HYD-0001"

        # Next lead in Machilipatnam gets AAY-MAC-0002
        st, r2 = req("POST", "/api/leads", {**lead_payload, "name": "Seq Two", "city": "Machilipatnam"})
        assert st in (200, 201) and r2["quoteId"] == "AAY-MAC-0002", f"Expected AAY-MAC-0002, got {r2}"

        # Manual lead in Vijayawada gets AAY-VIJ-0003
        st, r3 = req("POST", "/api/admin/leads", {"name": "Manual Three", "phone": "9988776655", "city": "Vijayawada"})
        assert st == 201 and r3["lead"]["quote_id"] == "AAY-VIJ-0003", f"Expected AAY-VIJ-0003, got {r3}"

        st, leads = req("GET", "/api/admin/leads?search=AAY-HYD-0001")
        assert st == 200 and len(leads["leads"]) == 1
        saved_lead = leads["leads"][0]
        assert int(round(saved_lead["estimated_value"])) == sample_ref["exactGrand"], (
            f'Lead estimated_value mismatch: {saved_lead["estimated_value"]} vs {sample_ref["exactGrand"]}'
        )

        # Reset defaults cleanly
        st, reset_resp = req("POST", "/api/admin/pricing/reset")
        assert st == 200 and reset_resp["pricing"] == server.DEFAULT_PRICING
        st, pub_after = req("GET", "/api/pricing")
        assert st == 200 and pub_after["pricing"] == server.DEFAULT_PRICING

        print("[PASS] 3. API lifecycle, sequential IDs (AAY-HYD-0001..AAY-VIJ-0003), clamping, handling fee total, and reset all passed.")
    finally:
        httpd.shutdown()
        httpd.server_close()


def main() -> None:
    custom = copy.deepcopy(server.DEFAULT_PRICING)
    custom["kitchen"]["ratePerFt"] = 18500
    custom["kitchen"]["hardwarePrices"] = {"tandem": 12000, "spice-rack": 6500, "wicker-basket": 4500, "bottle-shutter": 5500}
    custom["wardrobe"]["finishRates"]["acrylic"] = 2750
    custom["wardrobe"]["hardwarePrices"] = {"tandem": 9500, "spice-rack": 0, "wicker-basket": 4000, "bottle-shutter": 3500}
    custom["ceiling"]["designRates"]["profile"] = 285
    custom["totals"]["discountPct"] = 10
    custom["totals"]["handlingFeePct"] = 10
    custom["totals"]["gstPct"] = 18
    custom["totals"]["rangeLowFactor"] = 0.90
    custom["totals"]["rangeHighFactor"] = 1.12
    custom["totals"]["roundStep"] = 1000

    check_data_js_parity()
    pairs = check_js_math_scenarios(custom)
    sample_ref = pairs[3][1]  # Custom Rates + 10% Discount + Fee + 18% GST (Hyd)
    check_live_api_and_lead_totals(custom, sample_ref)
    print("\nALL END-TO-END PRICING CHECKS PASSED (0-RUPEE VARIANCE).")


if __name__ == "__main__":
    main()
