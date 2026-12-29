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


def ref_dynamic(
    measure_units: float = 1,
    count: float = 1,
    base_rate: float = 0,
    pkg_factor: float = 1,
    multiplier: float = 1,
    unit_addons: float = 0,
    flat_addons: float = 0,
) -> float:
    return max(0.0, float(count)) * (
        max(0.0, float(measure_units)) * (max(0.0, float(base_rate)) * float(pkg_factor) * float(multiplier) + float(unit_addons))
        + float(flat_addons)
    )


def ref_compute_extra_part(cat: dict, pkg_setup: dict, pricing_slice: dict, answer: dict, pkg_factor: float) -> dict:
    """Independent Python reference for AAYREK_QUOTE.computeExtraPart()."""
    measure = cat.get("measure") or {}
    model = measure.get("model") or "area_sqft"
    dp = cat.get("defaultPricing") or {}
    ps = pricing_slice or {}
    ans = answer or {}
    choices = (pkg_setup or {}).get("choices") or {}
    picks = ans.get("picks") or {}
    multi = ans.get("multi") or {}

    def price_of(step_id: str, item_id: str):
        saved_step = (ps.get("stepPrices") or {}).get(step_id)
        if saved_step and item_id in saved_step and saved_step[item_id] is not None and saved_step[item_id] != "":
            return float(saved_step[item_id])
        def_step = (dp.get("stepPrices") or {}).get(step_id)
        if def_step and item_id in def_step and def_step[item_id] is not None and def_step[item_id] != "":
            return float(def_step[item_id])
        return None

    if model == "area_sqft":
        if isinstance(ans.get("rooms"), list) and ans["rooms"]:
            units = sum(
                max(0.0, float(r["a"])) * max(0.0, float(r["b"])) if ("a" in r and "b" in r) else max(0.0, float(r.get("area", 0)))
                for r in ans["rooms"]
            )
        else:
            units = max(0.0, float(ans.get("a", measure.get("defaultA", 0)))) * max(0.0, float(ans.get("b", measure.get("defaultB", 0))))
        count = max(0.0, float(ans.get("count", measure.get("defaultCount", 1))))
    elif model == "linear_ft":
        units = max(0.0, float(ans.get("len", measure.get("defaultQty", 0))))
        count = max(0.0, float(ans.get("count", measure.get("defaultCount", 1))))
    elif model == "unit_count":
        units = max(0.0, float(ans.get("qty", measure.get("defaultQty", 1))))
        count = 1.0
    else:  # style_only
        units = 1.0
        count = max(0.0, float(ans.get("count", measure.get("defaultCount", 1))))

    base_val = ps.get("baseRate") if ps.get("baseRate") is not None else dp.get("baseRate", 0)
    eff_rate = max(0.0, float(base_val))
    mul = 1.0
    unit_addons = 0.0
    flat_addons = 0.0

    for step in cat.get("steps") or []:
        if step.get("type") == "size":
            continue
        sid = step["id"]
        items = step.get("items") or []
        by_id = {it["id"]: it for it in items}
        ch = choices.get(sid)
        offered = ch["list"] if isinstance(ch, dict) and isinstance(ch.get("list"), list) else None
        mode = step.get("pricingMode") or "none"

        if step.get("type") == "multi":
            qty_map = multi[sid] if sid in multi else ((ch or {}).get("qty") or {})
            max_qty = max(1, int(step.get("maxQty", 100)))
            for iid, raw_q in (qty_map or {}).items():
                if iid not in by_id or (offered is not None and iid not in offered):
                    continue
                q = min(max_qty, max(0, int(raw_q)))
                if q <= 0:
                    continue
                p_val = price_of(sid, iid)
                if mode == "addon_per_unit":
                    unit_addons += q * (max(0.0, p_val) if p_val is not None else 0.0)
                elif mode == "addon_flat":
                    flat_addons += q * (max(0.0, p_val) if p_val is not None else 0.0)
                elif mode == "multiplier" and p_val is not None and p_val > 0:
                    mul *= p_val
            continue

        def allowed(item_id: str) -> bool:
            return bool(item_id) and item_id in by_id and (offered is None or item_id in offered)

        picked = ""
        if allowed(picks.get(sid, "")):
            picked = picks[sid]
        elif isinstance(ch, dict) and allowed(ch.get("start", "")):
            picked = ch["start"]
        elif offered:
            picked = next((x for x in offered if allowed(x)), "")
        elif items:
            picked = items[0]["id"]
        if not picked:
            continue

        p_val = price_of(sid, picked)
        if mode == "rate" and p_val is not None and p_val > 0:
            eff_rate = p_val
        elif mode == "multiplier":
            mul *= p_val if (p_val is not None and p_val > 0) else 1.0
        elif mode == "addon_per_unit":
            unit_addons += max(0.0, p_val) if p_val is not None else 0.0
        elif mode == "addon_flat":
            flat_addons += max(0.0, p_val) if p_val is not None else 0.0

    cost = ref_dynamic(units, count, eff_rate, pkg_factor, mul, unit_addons, flat_addons)
    return {
        "cost": cost,
        "measureUnits": units,
        "count": count,
        "effectiveRate": eff_rate,
        "multiplier": mul,
        "unitAddons": unit_addons,
        "flatAddons": flat_addons,
    }


def check_dynamic_math_scenarios(custom_pricing: dict) -> None:
    """Verify AAYREK_QUOTE.dynamic(), computeExtraPart(), and admin/pricing.js computeQuoteBreakdown() parity."""
    def make_cat(cid: str, title: str, model: str, measure_extra: dict, base_rate: float, steps: list, def_sp: dict) -> dict:
        return {
            "id": cid,
            "title": title,
            "measure": {"model": model, **measure_extra},
            "steps": steps,
            "defaultPricing": {
                "baseRate": base_rate,
                "minVal": 1,
                "maxVal": 5000,
                "packageFactors": {"aadi": 0.9, "aarav": 1.0, "anant": 1.25},
                "stepPrices": def_sp,
            },
        }

    cats = [
        # area_sqft + rate + multiplier + addon_per_unit + addon_flat + none + multi
        make_cat(
            "stone-wall",
            "Stone Feature Wall",
            "area_sqft",
            {"unitLabel": "sq ft", "defaultA": 10, "defaultB": 8, "defaultCount": 1},
            500,
            [
                {"id": "size", "type": "size", "label": "Size", "pricingMode": "none", "items": []},
                {"id": "stone", "type": "stone", "label": "Stone", "pricingMode": "rate", "items": [
                    {"id": "granite", "label": "Black Galaxy"},
                    {"id": "marble", "label": "Italian Statuario"},
                    {"id": "zero-stone", "label": "Included Stone"},
                ]},
                {"id": "finish", "type": "finish", "label": "Finish", "pricingMode": "multiplier", "items": [
                    {"id": "honed", "label": "Honed", "looksTitle": "Tone", "looks": ["Warm", "Cool"]},
                    {"id": "flamed", "label": "Flamed", "looksTitle": "Tone", "looks": ["Warm", "Charcoal"]},
                ]},
                {"id": "sealant", "type": "material", "label": "Sealant", "pricingMode": "addon_per_unit", "items": [
                    {"id": "std", "label": "Standard Sealant"},
                    {"id": "nano", "label": "Nano Coat"},
                ]},
                {"id": "note", "type": "pick", "label": "Edge Profile", "pricingMode": "none", "items": [
                    {"id": "chamfer", "label": "Chamfered"},
                    {"id": "bullnose", "label": "Bullnose"},
                ]},
                {"id": "extras", "type": "multi", "label": "Wall Add-ons", "pricingMode": "addon_flat", "maxQty": 4, "items": [
                    {"id": "cove-strip", "label": "LED Strip"},
                    {"id": "brass-inlay", "label": "Brass Inlay"},
                ]},
            ],
            {"stone": {"granite": 275, "marble": 1850, "zero-stone": 400}, "finish": {"honed": 1.0, "flamed": 1.2}, "sealant": {"std": 65, "nano": 140}, "extras": {"cove-strip": 3500, "brass-inlay": 5000}},
        ),
        # linear_ft + multiplier + multi addon_per_unit
        make_cat(
            "study-run",
            "Study Run",
            "linear_ft",
            {"unitLabel": "ft", "defaultQty": 8, "defaultCount": 2},
            4500,
            [
                {"id": "size", "type": "size", "label": "Length", "pricingMode": "none", "items": []},
                {"id": "grade", "type": "pick", "label": "Grade", "pricingMode": "multiplier", "items": [
                    {"id": "std", "label": "Standard"},
                    {"id": "zero-mul", "label": "Zero Mul"},
                    {"id": "lux", "label": "Luxury"},
                ]},
                {"id": "trim", "type": "multi", "label": "Linear Trim", "pricingMode": "addon_per_unit", "maxQty": 3, "items": [
                    {"id": "wire", "label": "Wire Raceway"},
                    {"id": "led", "label": "Task LED"},
                ]},
            ],
            {"grade": {"std": 1.0, "zero-mul": 1.5, "lux": 1.35}, "trim": {"wire": 250, "led": 600}},
        ),
        # unit_count + addon_flat + none (count MUST stay 1!)
        make_cat(
            "vanity-set",
            "Vanity Set",
            "unit_count",
            {"unitLabel": "vanity", "qtyLabel": "vanities", "defaultQty": 2},
            28000,
            [
                {"id": "size", "type": "size", "label": "Quantity", "pricingMode": "none", "items": []},
                {"id": "mirror", "type": "pick", "label": "Mirror", "pricingMode": "addon_flat", "items": [
                    {"id": "plain", "label": "Plain Mirror"},
                    {"id": "defog", "label": "Defogger Mirror"},
                ]},
                {"id": "style", "type": "pick", "label": "Style", "pricingMode": "none", "items": [
                    {"id": "floating", "label": "Floating"},
                ]},
            ],
            {"mirror": {"plain": 4500, "defog": 11500}},
        ),
        # style_only + multiplier + multi multiplier + flat add-on
        make_cat(
            "decor-package",
            "Decor Package",
            "style_only",
            {"unitLabel": "project", "defaultCount": 1},
            40000,
            [
                {"id": "theme", "type": "pick", "label": "Theme", "pricingMode": "multiplier", "items": [
                    {"id": "calm", "label": "Calm Minimal"},
                    {"id": "warm", "label": "Warm Classic"},
                ]},
                {"id": "boost", "type": "multi", "label": "Multipliers", "pricingMode": "multiplier", "maxQty": 2, "items": [
                    {"id": "rush", "label": "Rush Turnaround"},
                ]},
                {"id": "lighting", "type": "multi", "label": "Accent Pieces", "pricingMode": "addon_flat", "maxQty": 3, "items": [
                    {"id": "lamp", "label": "Pendant Lamp"},
                ]},
            ],
            {"theme": {"calm": 1.0, "warm": 1.3}, "boost": {"rush": 1.15}, "lighting": {"lamp": 6000}},
        ),
    ]

    pkg_setup_for = lambda cat: {
        "on": True,
        "ask": {s["id"]: True for s in cat["steps"]},
        "choices": {
            s["id"]: (
                {"list": [it["id"] for it in s["items"]], "qty": {}}
                if s["type"] == "multi"
                else {"list": [it["id"] for it in s["items"]], "start": s["items"][0]["id"]}
            )
            for s in cat["steps"]
            if s["type"] != "size"
        },
    }
    plan = {
        "extraCategories": cats,
        "packages": {
            pid: {"extras": {c["id"]: pkg_setup_for(c) for c in cats}}
            for pid in ("aadi", "aarav", "anant")
        },
    }

    # Explicit 0 overrides in pricingSlice (must NOT fall back to defaultPricing!)
    pricing_slices = {
        "stone-wall": {
            "baseRate": 500,
            "packageFactors": {"aadi": 0.9, "aarav": 1.0, "anant": 1.25},
            "stepPrices": {
                "stone": {"granite": 310, "marble": 2100, "zero-stone": 0},
                "finish": {"honed": 1.0, "flamed": 1.25},
                "sealant": {"std": 0, "nano": 175},  # explicit 0 overrides default 65
                "extras": {"cove-strip": 0, "brass-inlay": 5500},  # explicit 0 overrides default 3500
            },
        },
        "study-run": {
            "baseRate": 4800,
            "packageFactors": {"aadi": 0.85, "aarav": 1.0, "anant": 1.2},
            "stepPrices": {
                "grade": {"std": 1.0, "zero-mul": 0, "lux": 1.4},  # explicit 0 falls back to 1, NOT default 1.5
                "trim": {"wire": 0, "led": 700},  # explicit 0 overrides default 250
            },
        },
        "vanity-set": {
            "baseRate": 30000,
            "packageFactors": {"aadi": 0.9, "aarav": 1.05, "anant": 1.3},
            "stepPrices": {
                "mirror": {"plain": 0, "defog": 12000},  # explicit 0 overrides default 4500
            },
        },
        "decor-package": {
            "baseRate": 42000,
            "packageFactors": {"aadi": 0.9, "aarav": 1.0, "anant": 1.25},
            "stepPrices": {
                "theme": {"calm": 1.0, "warm": 1.35},
                "boost": {"rush": 1.2},
                "lighting": {"lamp": 0},  # explicit 0 overrides default 6000
            },
        },
    }

    dynamic_calls = [
        {"measureUnits": 100, "count": 2, "baseRate": 250, "pkgFactor": 1.1, "multiplier": 1.2, "unitAddons": 45, "flatAddons": 3000},
        {"measureUnits": 12, "count": 1, "baseRate": 0, "pkgFactor": 1.0, "multiplier": 1.5, "unitAddons": 100, "flatAddons": 500},
        {"measureUnits": 0, "count": 3, "baseRate": 500, "pkgFactor": 1.0, "multiplier": 1.0, "unitAddons": 50, "flatAddons": 2000},
        {"measureUnits": 1, "count": 0, "baseRate": 500, "pkgFactor": 1.0, "multiplier": 1.0, "unitAddons": 0, "flatAddons": 999},
    ]

    extra_cases = [
        # area_sqft a*b, rate override, multiplier, addon_per_unit, addon_flat multi, looks
        {"name": "area_sqft a*b all modes", "catId": "stone-wall", "pkgId": "anant", "ans": {"enabled": True, "a": 12, "b": 9, "count": 2, "picks": {"stone": "marble", "finish": "flamed", "sealant": "nano", "note": "bullnose"}, "looks": {"finish": "Warm"}, "multi": {"extras": {"cove-strip": 2, "brass-inlay": 99}}}},
        # area_sqft multi-rooms + explicit 0 overrides (stone rate=0 falls back to baseRate=500; sealant=0; cove-strip=0)
        {"name": "area_sqft rooms + zero overrides", "catId": "stone-wall", "pkgId": "aarav", "ans": {"enabled": True, "rooms": [{"a": 8, "b": 6}, {"area": 42}], "count": 1, "picks": {"stone": "zero-stone", "finish": "honed", "sealant": "std", "note": "chamfer"}, "multi": {"extras": {"cove-strip": 2}}}},
        # linear_ft with count>1, lux multiplier, multi addon_per_unit
        {"name": "linear_ft lux + trim", "catId": "study-run", "pkgId": "anant", "ans": {"enabled": True, "len": 11, "count": 3, "picks": {"grade": "lux"}, "multi": {"trim": {"wire": 1, "led": 2}}}},
        # linear_ft explicit 0 multiplier (falls back to 1, NOT default 1.5) & explicit 0 addon_per_unit
        {"name": "linear_ft zero overrides", "catId": "study-run", "pkgId": "aadi", "ans": {"enabled": True, "len": 7, "count": 1, "picks": {"grade": "zero-mul"}, "multi": {"trim": {"wire": 2}}}},
        # unit_count with count forced to 1 even if caller passes count=5
        {"name": "unit_count ignores count=5", "catId": "vanity-set", "pkgId": "aarav", "ans": {"enabled": True, "qty": 3, "count": 5, "picks": {"mirror": "defog", "style": "floating"}}},
        # unit_count explicit 0 addon_flat override
        {"name": "unit_count zero addon_flat", "catId": "vanity-set", "pkgId": "aadi", "ans": {"enabled": True, "qty": 2, "picks": {"mirror": "plain", "style": "floating"}}},
        # style_only with count=1, multi multiplier, empty-after-zero addon_flat
        {"name": "style_only single + multi multiplier", "catId": "decor-package", "pkgId": "anant", "ans": {"enabled": True, "count": 1, "picks": {"theme": "warm"}, "multi": {"boost": {"rush": 1}, "lighting": {"lamp": 2}}}},
        # style_only with count=2 + empty multi showing 'To decide later'
        {"name": "style_only count=2 decide later", "catId": "decor-package", "pkgId": "aarav", "ans": {"enabled": True, "count": 2, "picks": {"theme": "calm"}, "multi": {"boost": {}, "lighting": {}}}},
    ]

    full_pricing = copy.deepcopy(custom_pricing)
    full_pricing["extras"] = pricing_slices
    breakdown_cases = [
        {
            "name": "Built-ins + all 4 extra models",
            "pricing": full_pricing,
            "plan": plan,
            "pkgId": "anant",
            "city": "Hyderabad",
            "kitchenCount": 1, "kitchenFeet": 14, "kitchenHwIds": ["tandem"],
            "wardrobeCount": 2, "wardrobeHeightId": "7ft", "wardrobeWidthId": "6ft", "wardrobeFinishId": "acrylic", "wardrobeDoorId": "sliding", "wardrobeBoardId": "bwp", "wardrobeHwIds": [],
            "ceilingArea": 450, "ceilingDesignId": "cove",
            "extras": {
                "stone-wall": extra_cases[0]["ans"],
                "study-run": extra_cases[2]["ans"],
                "vanity-set": extra_cases[4]["ans"],
                "decor-package": extra_cases[6]["ans"],
            },
        },
        {
            "name": "Extras ONLY (all 3 built-ins 0)",
            "pricing": full_pricing,
            "plan": plan,
            "pkgId": "aarav",
            "city": "Vijayawada",
            "kitchenCount": 0, "kitchenFeet": 14, "kitchenHwIds": [],
            "wardrobeCount": 0, "wardrobeHeightId": "7ft", "wardrobeWidthId": "6ft", "wardrobeFinishId": "laminate", "wardrobeDoorId": "swing", "wardrobeBoardId": "hdhmr", "wardrobeHwIds": [],
            "ceilingArea": 0, "ceilingDesignId": "plain",
            "extras": {
                "stone-wall": extra_cases[1]["ans"],
                "study-run": extra_cases[3]["ans"],
                "vanity-set": extra_cases[5]["ans"],
                "decor-package": extra_cases[7]["ans"],
            },
        },
    ]

    cat_by_id = {c["id"]: c for c in cats}
    payload = {
        "dynamicCalls": dynamic_calls,
        "extraCases": [{**ec, "cat": cat_by_id[ec["catId"]], "setup": plan["packages"][ec["pkgId"]]["extras"][ec["catId"]], "slice": pricing_slices[ec["catId"]], "pkgFactor": pricing_slices[ec["catId"]]["packageFactors"][ec["pkgId"]]} for ec in extra_cases],
        "breakdownCases": breakdown_cases,
    }
    node_runner = r"""
const fs = require('fs'), vm = require('vm');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const ctx = { window: {} };
for (const path of process.argv.slice(1)) vm.runInNewContext(fs.readFileSync(path, 'utf8'), ctx);
const Q = ctx.window.AAYREK_QUOTE;
const B = ctx.window.AAYREK_PRICING_MATH.computeQuoteBreakdown;
console.log(JSON.stringify({
  dyn: input.dynamicCalls.map((a) => Q.dynamic(a)),
  extras: input.extraCases.map((c) => Q.computeExtraPart(c.cat, c.setup, c.slice, c.ans, c.pkgFactor)),
  breakdowns: input.breakdownCases.map((s) => B(s.pricing, s)),
}));
"""
    raw = subprocess.check_output(
        ["node", "-e", node_runner, str(ROOT / "scripts" / "quote-math.js"), str(ROOT / "admin" / "pricing.js")],
        input=json.dumps(payload),
        text=True,
    )
    js_out = json.loads(raw)

    # 1. dynamic() parity
    for args, got in zip(dynamic_calls, js_out["dyn"]):
        expected = ref_dynamic(
            args["measureUnits"], args["count"], args["baseRate"], args["pkgFactor"], args["multiplier"], args["unitAddons"], args["flatAddons"]
        )
        assert abs(got - expected) < 1e-6, f"dynamic() mismatch for {args}: {got} vs {expected}"

    # 2. computeExtraPart() parity, explicit-0 semantics, zero ₹ in rows/text
    for ec, got in zip(extra_cases, js_out["extras"]):
        cat = cat_by_id[ec["catId"]]
        sl = pricing_slices[ec["catId"]]
        ref = ref_compute_extra_part(cat, plan["packages"][ec["pkgId"]]["extras"][ec["catId"]], sl, ec["ans"], sl["packageFactors"][ec["pkgId"]])
        assert abs(got["cost"] - ref["cost"]) < 1e-6, f'{ec["name"]}: cost {got["cost"]} vs {ref["cost"]}'
        assert got["measureUnits"] == ref["measureUnits"], f'{ec["name"]}: units {got["measureUnits"]} vs {ref["measureUnits"]}'
        assert got["count"] == ref["count"], f'{ec["name"]}: count {got["count"]} vs {ref["count"]}'
        assert got["effectiveRate"] == ref["effectiveRate"], f'{ec["name"]}: rate {got["effectiveRate"]} vs {ref["effectiveRate"]}'
        assert abs(got["multiplier"] - ref["multiplier"]) < 1e-9, f'{ec["name"]}: mul {got["multiplier"]} vs {ref["multiplier"]}'
        assert got["unitAddons"] == ref["unitAddons"], f'{ec["name"]}: unitAddons {got["unitAddons"]} vs {ref["unitAddons"]}'
        assert got["flatAddons"] == ref["flatAddons"], f'{ec["name"]}: flatAddons {got["flatAddons"]} vs {ref["flatAddons"]}'
        assert "₹" not in got["text"], f'{ec["name"]}: stray ₹ in text: {got["text"]}'
        for k, v in got["rows"]:
            assert "₹" not in str(k) and "₹" not in str(v), f'{ec["name"]}: stray ₹ in row: {(k, v)}'
    assert js_out["extras"][0]["rows"] and any(k == "Tone" and v == "Warm" for k, v in js_out["extras"][0]["rows"])
    assert any(v == "To decide later" for _, v in js_out["extras"][7]["rows"])
    assert js_out["extras"][1]["effectiveRate"] == 500 and js_out["extras"][1]["unitAddons"] == 0 and js_out["extras"][1]["flatAddons"] == 0
    assert js_out["extras"][3]["multiplier"] == 1 and js_out["extras"][3]["unitAddons"] == 0
    assert js_out["extras"][4]["count"] == 1
    assert js_out["extras"][5]["flatAddons"] == 0
    assert js_out["extras"][6]["flatAddons"] == 0

    # 3. admin/pricing.js computeQuoteBreakdown() parity with extras
    for bc, js_res in zip(breakdown_cases, js_out["breakdowns"]):
        base_ref = reference_quote(bc["pricing"], bc)
        p = bc["pricing"]
        city_mul = p["totals"]["cityMultipliers"][bc["city"]]
        disc_mul = 1.0 - max(0.0, min(90.0, float(p["totals"]["discountPct"]))) / 100.0
        gst_mul = 1.0 + max(0.0, float(p["totals"]["gstPct"])) / 100.0
        low_f = float(p["totals"]["rangeLowFactor"])
        high_f = float(p["totals"]["rangeHighFactor"])
        step = int(p["totals"]["roundStep"])
        fee_pct = max(0.0, float(p["totals"]["handlingFeePct"]))

        part_costs = []
        if bc["kitchenCount"]:
            part_costs.append(("kitchen", base_ref["kitchen"]["cost"], base_ref["kitchen"]["low"], base_ref["kitchen"]["high"]))
        if bc["wardrobeCount"]:
            part_costs.append(("wardrobe", base_ref["wardrobe"]["cost"], base_ref["wardrobe"]["low"], base_ref["wardrobe"]["high"]))
        if bc["ceilingArea"]:
            part_costs.append(("ceiling", base_ref["ceiling"]["cost"], base_ref["ceiling"]["low"], base_ref["ceiling"]["high"]))
        for c in cats:
            ans = bc["extras"].get(c["id"])
            if not ans:
                continue
            sl = pricing_slices[c["id"]]
            er = ref_compute_extra_part(c, plan["packages"][bc["pkgId"]]["extras"][c["id"]], sl, ans, sl["packageFactors"][bc["pkgId"]])
            adj_cost = int(round(er["cost"] * city_mul * disc_mul * gst_mul))
            part_costs.append((c["id"], adj_cost, round_to(adj_cost * low_f, step), round_to(adj_cost * high_f, step)))
            assert abs(js_res["extraMeta"][c["id"]]["cost"] - er["cost"]) < 1e-6

        sum_exact = sum(x[1] for x in part_costs)
        sum_low = sum(x[2] for x in part_costs)
        sum_high = sum(x[3] for x in part_costs)
        fee = int(round(sum_exact * fee_pct / 100.0)) if part_costs else 0
        fee_low = int(round(sum_low * fee_pct / 100.0)) if part_costs else 0
        fee_high = int(round(sum_high * fee_pct / 100.0)) if part_costs else 0
        assert len(js_res["parts"]) == len(part_costs)
        assert js_res["exactGrand"] == sum_exact + fee, f'{bc["name"]}: exactGrand {js_res["exactGrand"]} vs {sum_exact + fee}'
        assert js_res["totalLow"] == sum_low + fee_low, f'{bc["name"]}: totalLow {js_res["totalLow"]} vs {sum_low + fee_low}'
        assert js_res["totalHigh"] == sum_high + fee_high, f'{bc["name"]}: totalHigh {js_res["totalHigh"]} vs {sum_high + fee_high}'
        assert js_res["fee"] == fee and js_res["feeLow"] == fee_low and js_res["feeHigh"] == fee_high
        for pid, p_cost, p_low, p_high in part_costs:
            assert js_res[pid]["cost"] == p_cost and js_res[pid]["rangeLow"] == p_low and js_res[pid]["rangeHigh"] == p_high

    print(f"[PASS] 2b. dynamic(), computeExtraPart() (4 measure models, 5 pricingModes, zero overrides, no ₹), and computeQuoteBreakdown() parity passed.")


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
    check_dynamic_math_scenarios(custom)
    sample_ref = pairs[3][1]  # Custom Rates + 10% Discount + Fee + 18% GST (Hyd)
    check_live_api_and_lead_totals(custom, sample_ref)
    print("\nALL END-TO-END PRICING CHECKS PASSED (0-RUPEE VARIANCE).")


if __name__ == "__main__":
    main()
