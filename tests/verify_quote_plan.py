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


def check_plan_js() -> dict:
    files = [str(ROOT / "scripts" / name) for name in ("data.js", "quote-plan.js")]
    run = subprocess.run(["node", "-e", NODE, *files], capture_output=True, text=True, encoding="utf-8")
    assert run.returncode == 0, run.stderr
    print("[PASS] 1. The plan logic: original plan, skipped questions and problems.")
    return json.loads(run.stdout)


def check_api(original: dict) -> None:
    server.init_db()
    httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.AayrekHandler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{httpd.server_address[1]}"
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def req(method: str, path: str, body=None, raw: bytes | None = None, ctype: str = "application/json"):
        data = raw if raw is not None else json.dumps(body).encode() if body is not None else None
        r = urllib.request.Request(base + path, data=data, method=method, headers={"Content-Type": ctype} if data else {})
        try:
            with opener.open(r) as resp:
                return resp.status, json.loads(resp.read())
        except urllib.error.HTTPError as exc:
            return exc.code, json.loads(exc.read())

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
        print("[PASS] 2. The API: sign-in, saving, prices, checks, conflicts and photos.")
    finally:
        httpd.shutdown()
        httpd.server_close()


if __name__ == "__main__":
    check_api(check_plan_js())
    print("\nALL QUOTATION PLAN CHECKS PASSED.")
