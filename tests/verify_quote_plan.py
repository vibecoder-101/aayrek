#!/usr/bin/env python3
"""
Tests for Admin -> Quotation Builder (the quotation plan) of AAYREK Interiors.

Isolated: uses a temporary SQLite database and photo folder, never .env or Supabase. Needs node.

  1. scripts/quote-plan.js: the original plan is valid, survives saving, and skips questions correctly.
  2. The API: sign-in, saving, prices of added items, checks, conflicts, photos and the public answer.

Usage:
    python tests/verify_quote_plan.py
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

_TMP_DIR = tempfile.TemporaryDirectory(prefix="aayrek_plan_test_", ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = ""
os.environ["ADMIN_USER"] = "admin"
os.environ["ADMIN_PASSWORD"] = "testpass-e2e"

import db  # noqa: E402

db.DATABASE_URL = ""
db.USE_POSTGRES = False
db.SQLITE_PATH = Path(_TMP_DIR.name) / "test.db"

import server  # noqa: E402

server.BASE_DIR = Path(_TMP_DIR.name)
server.UPLOAD_DIR = server.BASE_DIR / "uploads" / "hero"
server.AayrekHandler.log_message = lambda *args: None

NODE = r"""
const fs = require('fs'), vm = require('vm');
const ctx = { window: {} };
for (const path of process.argv.slice(1)) vm.runInNewContext(fs.readFileSync(path, 'utf8'), ctx);
const P = ctx.window.AAYREK_PLAN;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const check = (name, ok) => { if (!ok) { console.error('FAILED: ' + name); process.exitCode = 1; } };
const plan = () => P.merge(null);
const flow = (p, pkg, part) => P.STEPS[part].filter((s) => P.asks(p, pkg, part, s.id)).map((s) => s.id).join(' ');

check('the original plan has no problems', P.problems(plan()).length === 0);
check('saving and loading keeps the plan', same(P.pack(P.merge(P.pack(plan()))), P.pack(plan())));
check('nothing is stored for items nobody changed', Object.values(P.pack(plan()).items).every((list) => list.length === 0));
check('AADI skips the board it has only one of', flow(plan(), 'aadi', 'kitchen') === 'layout size finish hardware');
check('AARAV wardrobe asks no hardware at first', flow(plan(), 'aarav', 'wardrobe') === 'size doors finish board');

let p = plan();
p.packages.aarav.wardrobe.hardware.list = ['tandem'];
p.packages.aarav.wardrobe.ask.doors = false;
check('ticking hardware adds the question, switching off removes it', flow(p, 'aarav', 'wardrobe') === 'size finish board hardware');
p.packages.aarav.kitchen.on = false;
check('a quote that is off asks nothing', flow(p, 'aarav', 'kitchen') === '');
p.packages.aarav.wardrobe.finishes.list = [];
check('a missing finish is a problem', P.problems(p).some((x) => x.part === 'wardrobe' && x.text.includes('finish')));
p = plan();
p.packages.anant.wardrobe.boards.list = ['mdf'];
check('a finish without a board that fits is a problem', P.problems(p).some((x) => x.pkgId === 'anant' && x.text.includes('Veneer')));
check('the customer still gets a board', P.boardsFor(p, 'anant', 'wardrobe', P.find(p, 'finishes', 'veneer')).length === 1);
p = plan();
for (const part of ['kitchen', 'wardrobe', 'ceiling']) p.packages.aadi[part].on = false;
check('a package needs one quote', P.problems(p).some((x) => x.pkgId === 'aadi'));
p = P.merge({ items: { finishes: [{ id: 'laminate', label: 'New name' }, { id: 'glass-1', label: 'Glass' }] } });
check('changed and added items', P.find(p, 'finishes', 'laminate').label === 'New name' && P.find(p, 'finishes', 'laminate').looks.length > 5 && P.find(p, 'finishes', 'glass-1').added);
console.log(JSON.stringify(P.pack(plan())));
"""


NODE_EXTRAS = r"""
const fs = require('fs'), vm = require('vm');
const ctx = { window: {} };
for (const path of process.argv.slice(1)) vm.runInNewContext(fs.readFileSync(path, 'utf8'), ctx);
const P = ctx.window.AAYREK_PLAN;
const CAT = ctx.window.AAYREK_CATALOG;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const check = (name, ok) => { if (!ok) { console.error('FAILED: ' + name); process.exitCode = 1; } };
const throws = (fn) => { try { fn(); return false; } catch (_) { return true; } };
const normBestFor = (cat) => {
  const c = JSON.parse(JSON.stringify(cat));
  (c.steps || []).forEach((s) => (s.items || []).forEach((it) => {
    if (Array.isArray(it.bestFor)) it.bestFor = it.bestFor.join(', ');
  }));
  return c;
};

// Empty plan omits extraCategories and extras completely
const emptyPacked = P.pack(P.merge(null));
check('empty plan omits extraCategories', !('extraCategories' in emptyPacked));
check('empty plan omits pkg.extras', Object.values(emptyPacked.packages).every((pkg) => !('extras' in pkg)));

// Reserved IDs, duplicates, and invalid slugs are rejected
const p0 = P.merge(null);
for (const rid of ['kitchen', 'wardrobe', 'ceiling', 'totals', 'card']) {
  check(`addExtra rejects reserved id ${rid}`, throws(() => P.addExtra(p0, { id: rid, title: 'Bad', measure: { model: 'style_only' }, steps: [] })));
}
check('addExtra rejects invalid slug', throws(() => P.addExtra(p0, { id: 'Bad Slug!', title: 'Bad', measure: { model: 'style_only' }, steps: [] })));
check('addExtra rejects overlong slug', throws(() => P.addExtra(p0, { id: 'a'.repeat(49), title: 'Bad', measure: { model: 'style_only' }, steps: [] })));

const badPlan = P.merge(null);
badPlan.extraCategories = [
  { id: 'kitchen', title: 'Dup', measure: { model: 'style_only' }, steps: [] },
  { id: 'my-cat', title: 'One', measure: { model: 'style_only' }, steps: [] },
  { id: 'my-cat', title: 'Two', measure: { model: 'style_only' }, steps: [] },
  { id: 'Invalid!', title: 'Bad', measure: { model: 'style_only' }, steps: [] },
];
const badProbs = P.problems(badPlan).map((x) => x.text).join(' | ');
check('problems flags reserved id', badProbs.includes('kitchen'));
check('problems flags duplicate id', badProbs.includes('my-cat'));
check('problems flags invalid slug', badProbs.includes('Invalid!'));

// addExtra targeting modes, allParts/isExtra/extraOf, duplicate rejection, asksExtra auto-skip
const foyer = normBestFor(CAT.clonePreset('foyer'));
const countertops = normBestFor(CAT.clonePreset('countertops'));
const studyUnit = normBestFor(CAT.clonePreset('study-unit'));
const vanity = normBestFor(CAT.clonePreset('bathroom-vanity'));
const custom = CAT.cloneCustom({
  id: 'heritage-styling',
  title: 'Heritage Styling',
  group: 'feature',
  measureModel: 'style_only',
  unitLabel: 'project',
  baseRate: 25000,
  includeFinish: false,
  includeMaterial: false,
  includeStone: false,
  includeAddons: true,
  image: 'assets/images/studio-atelier.webp',
});
custom.steps = [
  {
    id: 'style',
    type: 'pick',
    label: 'Styling Tier',
    help: 'Overall styling depth.',
    pricingMode: 'multiplier',
    required: true,
    maxQty: 1,
    items: [
      { id: 'minimal', label: 'Minimal', desc: 'Calm essentials.', tier: '₹₹', image: 'assets/images/studio-atelier.webp', alt: 'Minimal styling', defaultRate: 1 },
      { id: 'curated', label: 'Curated', desc: 'Layered art and textiles.', tier: '₹₹₹', image: 'assets/images/hero-living.webp', alt: 'Curated styling', defaultRate: 1.25 },
    ],
  },
  {
    id: 'addons',
    type: 'multi',
    label: 'Styling Add-ons',
    help: 'Optional extras.',
    pricingMode: 'addon_flat',
    required: false,
    maxQty: 5,
    items: [
      { id: 'art-frame', label: 'Framed Art Set', desc: 'Gallery trio.', tier: '₹₹', image: '', alt: '', defaultRate: 12000 },
      { id: 'brass-lamp', label: 'Brass Lamp Pair', desc: 'Warm accent lamps.', tier: '₹₹₹', image: '', alt: '', defaultRate: 8500 },
    ],
  },
];
custom.defaultPricing = CAT.buildDefaultPricingFor(custom);
const customNorm = normBestFor(custom);

const p = P.merge(null);
const r1 = P.addExtra(p, foyer); // omitted -> all packages
const r2 = P.addExtra(p, countertops, 'aarav'); // single pkg
const r3 = P.addExtra(p, studyUnit, { onFor: ['aadi', 'anant'] }); // array of pkgs
check('addExtra duplicate id rejected', throws(() => P.addExtra(p, foyer)));
check('addExtra default on for all packages', ['aadi', 'aarav', 'anant'].every((k) => p.packages[k].extras.foyer.on));
check('addExtra single pkg target', !p.packages.aadi.extras.countertops.on && p.packages.aarav.extras.countertops.on && !p.packages.anant.extras.countertops.on);
check('addExtra array pkg target', p.packages.aadi.extras['study-unit'].on && !p.packages.aarav.extras['study-unit'].on && p.packages.anant.extras['study-unit'].on);
check('addExtra returns defaultPricing', r1.defaultPricing.baseRate === foyer.defaultPricing.baseRate && r2.defaultPricing && r3.defaultPricing);
check('allParts includes built-ins and extras', same(P.allParts(p), ['kitchen', 'wardrobe', 'ceiling', 'foyer', 'countertops', 'study-unit']));
check('isExtra & extraOf', !P.isExtra(p, 'kitchen') && P.isExtra(p, 'foyer') && P.extraOf(p, 'study-unit').title === studyUnit.title);

// merge(pack(p)) round-trip
const packed = P.pack(p);
check('packed plan has extraCategories & extras', Array.isArray(packed.extraCategories) && packed.extraCategories.length === 3 && Boolean(packed.packages.aarav.extras.foyer));
check('extra plan survives pack->merge->pack round-trip', same(P.pack(P.merge(packed)), packed));

// Single-option non-multi step auto-skips; empty multi auto-skips
const pSkip = P.merge(null);
P.addExtra(pSkip, custom);
const pickStep = custom.steps[0];
const multiStep = custom.steps[1];
check('asksExtra true when pick has 2+ options', P.asksExtra(pSkip, 'aarav', custom.id, pickStep.id));
pSkip.packages.aarav.extras[custom.id].choices[pickStep.id].list = ['minimal'];
check('asksExtra false when pick has 1 option', !P.asksExtra(pSkip, 'aarav', custom.id, pickStep.id));
check('offeredExtra returns filtered item', P.offeredExtra(pSkip, 'aarav', custom.id, pickStep.id).length === 1);
pSkip.packages.aarav.extras[custom.id].choices[multiStep.id].list = [];
check('asksExtra false when multi is empty', !P.asksExtra(pSkip, 'aarav', custom.id, multiStep.id));

// Required non-size step empty on active extra is flagged
pSkip.packages.aarav.extras[custom.id].choices[pickStep.id].list = [];
check('empty required step on active extra flagged', P.problems(pSkip).some((x) => x.pkgId === 'aarav' && x.part === custom.id));

// All 3 built-ins off is valid when an extra is on, invalid when ALL categories are off
const pOnlyExtra = P.merge(null);
P.addExtra(pOnlyExtra, foyer, 'aadi');
for (const part of ['kitchen', 'wardrobe', 'ceiling']) pOnlyExtra.packages.aadi[part].on = false;
check('all built-ins off is valid when extra is on', P.problems(pOnlyExtra).length === 0);
pOnlyExtra.packages.aadi.extras.foyer.on = false;
check('all built-ins AND all extras off is invalid', P.problems(pOnlyExtra).some((x) => x.pkgId === 'aadi'));

// removeExtra cleans extraCategories and every package.extras, omitting them from pack()
const pRem = P.merge(null);
P.addExtra(pRem, foyer);
check('removeExtra returns true for existing', P.removeExtra(pRem, 'foyer') === true);
check('removeExtra returns false for missing', P.removeExtra(pRem, 'foyer') === false);
const remPacked = P.pack(pRem);
check('after removing last extra, pack omits extraCategories & extras', !('extraCategories' in remPacked) && Object.values(remPacked.packages).every((pkg) => !('extras' in pkg)));

console.log(JSON.stringify({ foyer, countertops, studyUnit, vanity, custom: customNorm }));
"""

NODE_CATALOG = r"""
const fs = require('fs'), vm = require('vm');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(process.argv[1], 'utf8'), ctx);
const CAT = ctx.window.AAYREK_CATALOG;
const check = (name, ok, detail = '') => { if (!ok) { console.error('FAILED: ' + name + (detail ? ' :: ' + detail : '')); process.exitCode = 1; } };
const throws = (fn) => { try { fn(); return false; } catch (_) { return true; } };

check('6 groups', Array.isArray(CAT.groups) && CAT.groups.length === 6);
check('7 stone families', Array.isArray(CAT.stoneFamilies) && CAT.stoneFamilies.length === 7);
check('40 stones', Array.isArray(CAT.stones) && CAT.stones.length === 40, CAT.stones && CAT.stones.length);
check('22 presets', Array.isArray(CAT.presets) && CAT.presets.length === 22, CAT.presets && CAT.presets.length);

const unique = (arr) => new Set(arr).size === arr.length;
check('unique group ids', unique(CAT.groups.map((g) => g.id)));
check('unique stone family ids', unique(CAT.stoneFamilies.map((f) => f.id)));
check('unique stone ids', unique(CAT.stones.map((s) => s.id)));
check('unique preset ids', unique(CAT.presets.map((p) => p.id)));

const familyLabels = new Set(CAT.stoneFamilies.map((f) => f.label));
for (const s of CAT.stones) {
  check(`stone ${s.id} family matches stoneFamilies`, familyLabels.has(s.family), s.family);
}

const images = [];
const checkNoRupee = (where, val) => {
  if (typeof val === 'string' && val.includes('₹')) {
    check(`no ₹ in customer text (${where})`, false, val);
  }
};
const checkTier = (where, val) => {
  if (val !== undefined && val !== '' && !/^₹{1,4}$/.test(String(val))) {
    check(`valid tier mark (${where})`, false, val);
  }
};

for (const s of CAT.stones) {
  if (s.image) images.push([`stone:${s.id}`, s.image]);
  ['label', 'origin', 'desc', 'alt', 'family'].forEach((k) => checkNoRupee(`stone.${s.id}.${k}`, s[k]));
  (s.finishes || []).forEach((f, i) => checkNoRupee(`stone.${s.id}.finishes[${i}]`, f));
  checkTier(`stone.${s.id}.tier`, s.tier);
}

for (const preset of CAT.presets) {
  if (preset.image) images.push([`preset:${preset.id}`, preset.image]);
  ['title', 'text', 'alt', 'roomHint', 'group'].forEach((k) => checkNoRupee(`preset.${preset.id}.${k}`, preset[k]));
  const stepMap = new Map();
  for (const step of preset.steps || []) {
    stepMap.set(step.id, step);
    ['label', 'help'].forEach((k) => checkNoRupee(`preset.${preset.id}.step.${step.id}.${k}`, step[k]));
    for (const item of step.items || []) {
      if (item.image) images.push([`preset:${preset.id}.${step.id}.${item.id}`, item.image]);
      ['label', 'desc', 'alt', 'origin', 'looksTitle', 'family'].forEach((k) => checkNoRupee(`preset.${preset.id}.${step.id}.${item.id}.${k}`, item[k]));
      (item.finishes || []).forEach((f, i) => checkNoRupee(`preset.${preset.id}.${step.id}.${item.id}.finishes[${i}]`, f));
      (item.looks || []).forEach((f, i) => checkNoRupee(`preset.${preset.id}.${step.id}.${item.id}.looks[${i}]`, f));
      checkTier(`preset.${preset.id}.${step.id}.${item.id}.tier`, item.tier);
    }
    const sp = (preset.defaultPricing && preset.defaultPricing.stepPrices) || {};
    if (step.pricingMode && step.pricingMode !== 'none') {
      const spKeys = Object.keys(sp[step.id] || {}).sort();
      const itKeys = (step.items || []).map((i) => i.id).sort();
      check(`stepPrices parity ${preset.id}.${step.id}`, JSON.stringify(spKeys) === JSON.stringify(itKeys), `sp=${spKeys.length} items=${itKeys.length}`);
    } else {
      check(`no stepPrices for none-mode ${preset.id}.${step.id}`, !(step.id in sp));
    }
  }
  const sp = (preset.defaultPricing && preset.defaultPricing.stepPrices) || {};
  for (const sid of Object.keys(sp)) {
    const st = stepMap.get(sid);
    check(`no orphan stepPrices ${preset.id}.${sid}`, Boolean(st && st.pricingMode && st.pricingMode !== 'none'));
  }
}

// Helper checks
const bg = CAT.findStone('black-galaxy');
check('findStone returns clone', bg && bg.label === 'Black Galaxy');
if (bg) bg.label = 'MUTATED';
check('findStone mutation does not leak', CAT.findStone('black-galaxy').label === 'Black Galaxy');
check('findStone unknown returns null', CAT.findStone('does-not-exist') === null);
check('stonesFor countertops returns stones', CAT.stonesFor('countertops').length >= 15);
check('stonesFor array filter works', CAT.stonesFor(['pooja-unit', 'bar-unit']).length >= 10);
check('clonePreset returns clone', CAT.clonePreset('foyer').id === 'foyer' && CAT.clonePreset('nope') === null);
const reservedBuilt = CAT.cloneCustom({ id: 'kitchen', title: 'X' });
check('cloneCustom sanitizes reserved id', reservedBuilt.id !== 'kitchen' && /^[a-z0-9][a-z0-9-]{0,47}$/.test(reservedBuilt.id), reservedBuilt.id);
const customBuilt = CAT.cloneCustom({ id: 'My Custom!!', title: 'Custom Alcove', measureModel: 'unit_count', baseRate: 9000, includeStone: true });
check('cloneCustom sanitizes slug', customBuilt.id === 'my-custom', customBuilt.id);
check('buildDefaultPricingFor matches cloneCustom defaultPricing', JSON.stringify(CAT.buildDefaultPricingFor(customBuilt)) === JSON.stringify(customBuilt.defaultPricing));

console.log(JSON.stringify({ images, presetIds: CAT.presets.map((p) => p.id) }));
"""


def check_catalog_js() -> None:
    cat_file = str(ROOT / "scripts" / "category-catalog.js")
    run = subprocess.run(["node", "-e", NODE_CATALOG, cat_file], capture_output=True, text=True, encoding="utf-8")
    assert run.returncode == 0, run.stderr or run.stdout
    data = json.loads(run.stdout)
    missing = [(where, img) for where, img in data["images"] if not (ROOT / img).is_file()]
    assert not missing, f"Missing catalog images on disk: {missing}"
    print(f"[PASS] 2. AAYREK_CATALOG: 40 stones, 22 presets, {len(data['images'])} image refs exist, zero stray ₹, stepPrices parity.")


def check_extra_plan_js() -> dict:
    files = [str(ROOT / "scripts" / name) for name in ("data.js", "category-catalog.js", "quote-plan.js")]
    run = subprocess.run(["node", "-e", NODE_EXTRAS, *files], capture_output=True, text=True, encoding="utf-8")
    assert run.returncode == 0, run.stderr or run.stdout
    print("[PASS] 3. Dynamic plan logic: add/remove/merge/pack/problems, reserved IDs, built-ins off.")
    return json.loads(run.stdout)


def check_plan_js() -> dict:
    files = [str(ROOT / "scripts" / name) for name in ("data.js", "quote-plan.js")]
    run = subprocess.run(["node", "-e", NODE, *files], capture_output=True, text=True, encoding="utf-8")
    assert run.returncode == 0, run.stderr
    print("[PASS] 1. The plan logic: original plan, skipped questions and problems.")
    return json.loads(run.stdout)


def check_api(original: dict, extras: dict) -> None:
    server.init_db()
    httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.AayrekHandler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{httpd.server_address[1]}"
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def req_full(method: str, path: str, body=None, raw: bytes | None = None, ctype: str = "application/json"):
        data = raw if raw is not None else json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(base + path, data=data, method=method, headers={"Content-Type": ctype} if data else {})
        try:
            with opener.open(r) as resp:
                return resp.status, json.loads(resp.read()), resp.headers
        except urllib.error.HTTPError as exc:
            return exc.code, json.loads(exc.read()), exc.headers

    def req(method: str, path: str, body=None, raw: bytes | None = None, ctype: str = "application/json"):
        st, payload, _ = req_full(method, path, body=body, raw=raw, ctype=ctype)
        return st, payload

    rev = ""

    def save(plan: dict, prices: dict | None = None, rev_sent: str | None = None):
        nonlocal rev
        st, answer = req("PUT", "/api/admin/quote-plan", {"plan": plan, "prices": prices or {}, "rev": rev if rev_sent is None else rev_sent})
        if st == 200:
            rev = answer["plan"]["rev"]
        return st, answer

    try:
        st, public = req("GET", "/api/pricing")
        assert st == 200 and public["plan"] is None and public["pricing"] == server.DEFAULT_PRICING
        assert req("GET", "/api/admin/quote-plan")[0] == 401
        assert save(original)[0] == 401
        assert req("POST", "/api/admin/quote-plan/photo", raw=b"x", ctype="multipart/form-data; boundary=x")[0] == 401
        assert req("POST", "/api/admin/login", {"username": "admin", "password": "testpass-e2e"})[0] == 200

        # The original plan is stored as it was sent
        st, answer = save(original)
        assert st == 200, answer
        stored = {k: v for k, v in answer["plan"].items() if k != "rev"}
        assert stored == original, "the server changed a valid plan"
        assert req("GET", "/api/pricing")[1]["pricing"] == server.DEFAULT_PRICING, "saving a plan alone must not touch prices"

        # Choices, wording and an added item with its price arrive at the calculator
        plan = copy.deepcopy(original)
        plan["items"]["designs"] = [{"id": "wave-1", "label": "Wave <script>x</script>\n ceiling", "desc": 'Say "hi" & more', "image": "https://bad.example/x.png", "extra": 1}]
        plan["items"]["finishes"] = [{"id": "laminate", "label": "", "allowedCores": ["mdf", "nope", "bwp"]}]
        plan["items"]["layouts"] = [{"id": "round", "label": "Round"}]
        plan["packages"]["aadi"]["ceiling"]["designs"] = {"list": ["wave-1", "plain", "ghost", "plain"], "start": "ghost"}
        plan["packages"]["aadi"]["wardrobe"]["hardware"] = {"list": ["tandem"], "qty": {"tandem": 500, "spice-rack": 2}}
        plan["packages"]["aadi"]["kitchen"]["on"] = False
        plan["rules"]["wardrobesRequiredFrom"] = 0
        plan["packages"]["aadi"]["highlights"] = ["One <b>point</b>", "", "Two"]
        st, answer = save(plan)
        assert st == 400 and "Wave" in answer["error"], "an added design without a price must be refused"
        for bad_price in (0, -5, "abc", None):
            assert save(plan, {"ceiling.designRates.wave-1": bad_price})[0] == 400
        st, answer = save(plan, {"ceiling.designRates.wave-1": 260, "wardrobe.hardwarePrices.tandem": 900, "totals.discountPct.x": 50, "kitchen.ratePerFt": 1})
        assert st == 200, answer
        public = req("GET", "/api/pricing")[1]
        got = public["plan"]
        design = got["items"]["designs"][0]
        assert design == {"id": "wave-1", "label": "Wave script x /script ceiling", "desc": 'Say "hi" & more', "image": ""}, design
        assert got["items"]["finishes"] == [{"id": "laminate", "allowedCores": ["mdf", "bwp"]}] and got["items"]["layouts"] == []
        aadi = got["packages"]["aadi"]
        assert aadi["ceiling"]["designs"] == {"list": ["wave-1", "plain"], "start": "wave-1"}
        assert aadi["wardrobe"]["hardware"] == {"list": ["tandem"], "qty": {"tandem": 100}}
        assert aadi["kitchen"]["on"] is False and got["rules"]["wardrobesRequiredFrom"] == 0
        assert public["pricing"]["ceiling"]["designRates"]["wave-1"] == 260 and public["pricing"]["wardrobe"]["hardwarePrices"]["tandem"] == 900
        assert public["pricing"]["totals"] == server.DEFAULT_PRICING["totals"] and public["pricing"]["kitchen"]["ratePerFt"] == 15000

        # The home page shows the points; old windows cannot overwrite newer choices
        assert req("GET", "/api/hero-slides")[1]["packages"]["aadi"] == ["One b point /b", "Two"]
        assert save(plan, rev_sent="")[0] == 409 and save(plan, rev_sent="old")[0] == 409

        # The pricing screen keeps the price of an added item, also when it forgets to send it or restores defaults
        st, admin = req("GET", "/api/admin/pricing")
        assert admin["defaults"]["ceiling"]["designRates"]["wave-1"] == 260 and admin["plan"]["rev"] == rev
        prices = copy.deepcopy(admin["pricing"])
        prices["ceiling"]["designRates"]["wave-1"] = 275
        assert req("PUT", "/api/admin/pricing", {"pricing": prices})[1]["pricing"]["ceiling"]["designRates"]["wave-1"] == 275
        del prices["ceiling"]["designRates"]["wave-1"]
        assert req("PUT", "/api/admin/pricing", {"pricing": prices})[1]["pricing"]["ceiling"]["designRates"]["wave-1"] == 275
        reset = req("POST", "/api/admin/pricing/reset")[1]["pricing"]
        assert reset["ceiling"]["designRates"]["wave-1"] == 275 and reset["wardrobe"]["hardwarePrices"]["tandem"] == 0

        # Plans that would leave a customer without a choice are refused
        for part, kind in (("kitchen", "layouts"), ("kitchen", "boards"), ("wardrobe", "finishes"), ("wardrobe", "heights"), ("ceiling", "designs")):
            broken = copy.deepcopy(original)
            broken["packages"]["aarav"][part][kind]["list"] = []
            st, answer = save(broken)
            assert st == 400 and answer["error"].startswith("AARAV"), (part, kind, answer)
            broken["packages"]["aarav"][part]["on"] = False
            assert server.clean_quote_plan(broken)  # fine when that quote is switched off
        broken = copy.deepcopy(original)
        for part in ("kitchen", "wardrobe", "ceiling"):
            broken["packages"]["anant"][part]["on"] = False
        assert save(broken)[0] == 400
        for junk in (None, [], "x", {"packages": []}, {"items": {"finishes": "x"}}):
            assert save(junk)[0] == 400, junk  # type: ignore[arg-type]

        # A photo is kept while an item uses it, and removed with it
        png = b"\x89PNG\r\n\x1a\n" + b"\x01" * 300
        form = b'--b\r\nContent-Disposition: form-data; name="title"\r\n\r\nWave\r\n--b\r\nContent-Disposition: form-data; name="image"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n' + png + b"\r\n--b--\r\n"
        ctype = "multipart/form-data; boundary=b"
        st, answer = req("POST", "/api/admin/quote-plan/photo", raw=form, ctype=ctype)
        assert st == 201 and "-quote-wave-" in answer["image"], answer
        photo = server.BASE_DIR / answer["image"]
        assert photo.read_bytes() == png
        assert req("POST", "/api/admin/quote-plan/photo", raw=form.replace(png, b"<html>"), ctype=ctype)[0] == 400
        plan["items"]["designs"][0].update(image=answer["image"], label="Wave ceiling")
        st, answer = save(plan)
        assert st == 200 and answer["plan"]["items"]["designs"][0]["image"].startswith("uploads/hero/") and photo.exists()
        assert save(original)[0] == 200 and not photo.exists()
        assert "wave-1" not in req("GET", "/api/pricing")[1]["pricing"]["ceiling"]["designRates"]
        print("[PASS] 4. The API: sign-in, saving, prices, checks, conflicts and photos.")

        # Dynamic categories round-trip: foyer, countertops, study-unit, bathroom-vanity + custom style_only
        def upload_png(title: str, marker: bytes) -> tuple[str, Path]:
            data = b"\x89PNG\r\n\x1a\n" + marker + b"\x02" * 280
            body_form = (
                b'--b\r\nContent-Disposition: form-data; name="title"\r\n\r\n'
                + title.encode()
                + b'\r\n--b\r\nContent-Disposition: form-data; name="image"; filename="t.png"\r\nContent-Type: image/png\r\n\r\n'
                + data
                + b"\r\n--b--\r\n"
            )
            status, uploaded = req("POST", "/api/admin/quote-plan/photo", raw=body_form, ctype=ctype)
            assert status == 201 and uploaded["image"].startswith("uploads/hero/"), uploaded
            return uploaded["image"], server.BASE_DIR / uploaded["image"]

        cover_rel, cover_path = upload_png("Heritage Cover", b"COVER")
        item_rel, item_path = upload_png("Heritage Item", b"ITEMX")
        cats = [
            copy.deepcopy(extras["foyer"]),
            copy.deepcopy(extras["countertops"]),
            copy.deepcopy(extras["studyUnit"]),
            copy.deepcopy(extras["vanity"]),
            copy.deepcopy(extras["custom"]),
        ]
        cats[-1]["image"] = cover_rel
        cats[-1]["steps"][0]["items"][0]["image"] = item_rel

        def seed_pkg_extra(cat: dict) -> dict:
            ask = {s["id"]: True for s in cat.get("steps", [])}
            choices = {}
            for s in cat.get("steps", []):
                if s.get("type") == "size":
                    continue
                ids = [it["id"] for it in s.get("items", [])]
                if s.get("type") == "multi":
                    choices[s["id"]] = {"list": ids, "qty": {}}
                else:
                    choices[s["id"]] = {"list": ids, "start": ids[0] if ids else ""}
            return {"on": True, "ask": ask, "choices": choices}

        dyn_plan = copy.deepcopy(original)
        dyn_plan["extraCategories"] = cats
        for pkg_id in dyn_plan["packages"]:
            dyn_plan["packages"][pkg_id]["extras"] = {c["id"]: seed_pkg_extra(c) for c in cats}

        # Seed extras.* prices with explicit overrides (including 0 on addon_flat and multiplier 1.35)
        dyn_prices = {}
        for c in cats:
            cid = c["id"]
            dp = c["defaultPricing"]
            dyn_prices[f"extras.{cid}.baseRate"] = dp["baseRate"]
            dyn_prices[f"extras.{cid}.minVal"] = dp["minVal"]
            dyn_prices[f"extras.{cid}.maxVal"] = dp["maxVal"]
            for pkg_id, pf in dp.get("packageFactors", {}).items():
                dyn_prices[f"extras.{cid}.packageFactors.{pkg_id}"] = pf
            for sid, items_map in dp.get("stepPrices", {}).items():
                for iid, price in items_map.items():
                    dyn_prices[f"extras.{cid}.stepPrices.{sid}.{iid}"] = price
        dyn_prices["extras.heritage-styling.stepPrices.style.curated"] = 1.35
        dyn_prices["extras.heritage-styling.stepPrices.addons.art-frame"] = 0

        st, answer = save(dyn_plan, dyn_prices)
        assert st == 200, answer
        saved_dyn = answer["plan"]
        st, pub_dyn, hdrs = req_full("GET", "/api/pricing")
        assert st == 200
        assert "no-store" in str(hdrs.get("Cache-Control", "")).lower(), f"Expected no-store, got {hdrs.get('Cache-Control')}"
        got_cat_ids = [c["id"] for c in pub_dyn["plan"]["extraCategories"]]
        assert got_cat_ids == ["foyer", "countertops", "study-unit", "bathroom-vanity", "heritage-styling"], got_cat_ids
        assert set(pub_dyn["pricing"]["extras"].keys()) == set(got_cat_ids)
        assert pub_dyn["pricing"]["extras"]["heritage-styling"]["stepPrices"]["style"]["curated"] == 1.35
        assert pub_dyn["pricing"]["extras"]["heritage-styling"]["stepPrices"]["addons"]["art-frame"] == 0

        # Cover and item uploaded photos are preserved in plan_photos() and exist on disk
        tracked_photos = server.plan_photos(saved_dyn)
        assert cover_rel in tracked_photos and item_rel in tracked_photos, tracked_photos
        assert cover_path.exists() and item_path.exists()

        # Reserved IDs rejected by server
        for rid in ("kitchen", "wardrobe", "ceiling", "totals", "card"):
            bad_reserved = copy.deepcopy(dyn_plan)
            bad_reserved["extraCategories"].append({"id": rid, "title": "Bad", "measure": {"model": "style_only"}, "steps": []})
            assert save(bad_reserved)[0] == 400, f"Server accepted reserved id {rid}"

        # All 3 built-ins off is valid when an extra category is on, invalid when all categories are off
        no_builtins = copy.deepcopy(dyn_plan)
        for part in ("kitchen", "wardrobe", "ceiling"):
            no_builtins["packages"]["aadi"][part]["on"] = False
        st, ans_nb = save(no_builtins)
        assert st == 200, ans_nb
        all_off = copy.deepcopy(no_builtins)
        for cid in all_off["packages"]["aadi"]["extras"]:
            all_off["packages"]["aadi"]["extras"][cid]["on"] = False
        assert save(all_off)[0] == 400, "Server accepted package with all built-ins and extras off"

        # Removing item photo deletes only item photo, keeping cover photo
        drop_item_photo = copy.deepcopy(dyn_plan)
        drop_item_photo["extraCategories"][-1]["steps"][0]["items"][0]["image"] = ""
        st, ans_di = save(drop_item_photo)
        assert st == 200, ans_di
        assert not item_path.exists(), "Removed item photo was not deleted"
        assert cover_path.exists() and cover_rel in server.plan_photos(ans_di["plan"])

        # Removing category deletes cover photo and cleans stale extras pricing key
        drop_custom = copy.deepcopy(drop_item_photo)
        drop_custom["extraCategories"] = [c for c in drop_custom["extraCategories"] if c["id"] != "heritage-styling"]
        for pkg_id in drop_custom["packages"]:
            drop_custom["packages"][pkg_id]["extras"].pop("heritage-styling", None)
        st, ans_dc = save(drop_custom)
        assert st == 200, ans_dc
        assert not cover_path.exists(), "Removed category cover photo was not deleted"
        pub_after_drop = req("GET", "/api/pricing")[1]
        assert "heritage-styling" not in pub_after_drop["pricing"]["extras"]
        assert set(pub_after_drop["pricing"]["extras"].keys()) == {"foyer", "countertops", "study-unit", "bathroom-vanity"}

        # Restoring original plan omits extraCategories and removes extras pricing cleanly
        st, ans_orig = save(original)
        assert st == 200, ans_orig
        pub_orig = req("GET", "/api/pricing")[1]
        assert "extraCategories" not in pub_orig["plan"]
        assert "extras" not in pub_orig["pricing"]
        print("[PASS] 5. Dynamic API round-trip: no-store, reserved IDs, built-ins off, photo keep/delete, stale extras cleanup.")

        # Lead submission: specs retention up to 200, categoryCosts no double-counting, partTitle activity log
        assert len(server.clean_specs([[f"K{i}", f"V{i}"] for i in range(220)])) == 200
        assert server.parse_estimated_value({
            "kitchenCost": 100000,
            "wardrobeCost": 50000,
            "ceilingCost": 25000,
            "handlingFee": 10000,
            "categoryCosts": {"kitchen": 999999, "wardrobe": 888888, "ceiling": 777777, "foyer": 40000, "countertops": 60000},
        }) == 285000.0

        specs_60 = [[f"Item {i:02d}", f"Choice {i:02d}"] for i in range(60)]
        lead_body = {
            "source": "calculator",
            "stage": "COMPLETE",
            "submitted": True,
            "name": "Dynamic Lead",
            "phone": "9876543211",
            "city": "Hyderabad",
            "packageName": "AARAV",
            "kitchenCost": 200000,
            "wardrobeCost": 150000,
            "ceilingCost": 50000,
            "handlingFee": 25000,
            "categoryCosts": {
                "kitchen": 999999,
                "wardrobe": 888888,
                "ceiling": 777777,
                "foyer": 45000,
                "countertops": 60000,
                "study-unit": 35000,
                "bathroom-vanity": 28000,
                "heritage-styling": 12000,
            },
            "specs": specs_60,
            "estimateRange": "₹5,50,000 – ₹6,60,000",
        }
        st, created = req("POST", "/api/leads", lead_body)
        assert st == 201 and created["quoteId"], created
        qid = created["quoteId"]

        # categoryCosts validation guards
        for bad_cc in ("nope", ["a"], {"x" * 61: 100}, {"foyer": -1}, {"foyer": "abc"}):
            st_bad, _ = req("POST", "/api/leads", {**lead_body, "quoteId": qid, "categoryCosts": bad_cc})
            assert st_bad == 400, f"Expected 400 for categoryCosts={bad_cc!r}, got {st_bad}"

        # Follow-up quote submission with partTitle logs "<partTitle> Quote Made"
        st, updated = req("POST", "/api/leads", {**lead_body, "quoteId": qid, "part": "foyer", "partTitle": "Foyer Unit"})
        assert st == 201 and updated["quoteId"] == qid

        st, listed = req("GET", f"/api/admin/leads?search={qid}")
        assert st == 200 and len(listed["leads"]) == 1
        lead_row = listed["leads"][0]
        assert int(round(lead_row["estimated_value"])) == 605000, lead_row["estimated_value"]
        st, detail = req("GET", f"/api/admin/leads/{lead_row['id']}")
        assert st == 200
        assert len(detail["lead"]["specs"]) == 60, len(detail["lead"]["specs"])
        actions = [a["action"] for a in detail["activities"]]
        assert "Foyer Unit Quote Made" in actions, actions
        print("[PASS] 6. Lead submission: specs up to 200, non-double-counted categoryCosts, validation guards, partTitle activity log.")
    finally:
        httpd.shutdown()
        httpd.server_close()


if __name__ == "__main__":
    orig = check_plan_js()
    check_catalog_js()
    dyn_extras = check_extra_plan_js()
    check_api(orig, dyn_extras)
    print("\nALL QUOTATION PLAN CHECKS PASSED.")
