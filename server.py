#!/usr/bin/env python3
"""
AAYREK Interiors — Production-Ready Backend & Admin API Server
Uses Supabase Postgres when DATABASE_URL is set, otherwise a local SQLite file (see db.py).

Usage:
    python server.py
    # Opens on http://localhost:8000 (Admin Panel at http://localhost:8000/admin)

Environment variables (optional):
    PORT            Default: 8000
    HOST            Default: 127.0.0.1
    ADMIN_USER      Default: admin
    ADMIN_PASSWORD  First password for a new database. The default only works on this computer.
    DATABASE_URL    Supabase connection string (keep it in .env, never in Git)
"""

import csv
import functools
import hashlib
import hmac
import io
import json
import math
import mimetypes
import os
import re
import secrets
import sys
import traceback
import urllib.parse
from datetime import datetime, timedelta, timezone
from http import cookies
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import db

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads" / "hero"
ADMIN_DIR = BASE_DIR / "admin"

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8000"))
DEFAULT_ADMIN_USER = os.environ.get("ADMIN_USER", "admin")
SHIPPED_PASSWORD = "aayrek2026"  # public knowledge: only accepted on this computer
DEFAULT_ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD") or SHIPPED_PASSWORD
SESSION_COOKIE = "aayrek_admin_session"
SESSION_TTL_HOURS = 72
STUDIO_TIME = timezone(timedelta(hours=5, minutes=30))  # India
MAX_UPLOAD_BYTES = 18 * 1024 * 1024  # 18 MB per hero image

VALID_STATUSES = [
    "New",
    "Contacted",
    "Site Visit Scheduled",
    "Quoted",
    "Won",
    "Lost",
]
VALID_PRIORITIES = ["High", "Medium", "Low"]

# Hero slides for a new site. Photo sources are listed in assets/images/hero/CREDITS.md.
SEED_HERO_SLIDES = [
    {
        "title": "Living room",
        "meta": "Design inspiration",
        "alt_text": "Open living room with a low sofa, timber ceiling and garden views",
        "image_url": "assets/images/hero/living-room-garden.webp",
        "is_active": 1,
        "sort_order": 0,
    },
    {
        "title": "Modular kitchen",
        "meta": "Design inspiration",
        "alt_text": "Modern kitchen with white cabinets, a marble island and leather bar stools",
        "image_url": "assets/images/hero/kitchen.webp",
        "is_active": 1,
        "sort_order": 1,
    },
    {
        "title": "Dressing room",
        "meta": "Design inspiration",
        "alt_text": "Dressing room with a lit open wardrobe, vanity table and mirror",
        "image_url": "assets/images/hero/dressing-room.webp",
        "is_active": 1,
        "sort_order": 2,
    },
    {
        "title": "Bedroom",
        "meta": "Design inspiration",
        "alt_text": "Bedroom with panelled walls, built-in wardrobes and an upholstered bed",
        "image_url": "assets/images/hero/bedroom.webp",
        "is_active": 1,
        "sort_order": 3,
    },
    {
        "title": "Living room",
        "meta": "Design inspiration",
        "alt_text": "Minimal living room with a long grey sofa and full-height windows",
        "image_url": "assets/images/hero/living-room.webp",
        "is_active": 1,
        "sort_order": 4,
    },
]

# Short-lived in-memory cache for public /api/hero-slides (cleared on admin edits)
_HERO_SLIDES_CACHE: dict = {"expires": 0.0, "payload": None}
_HERO_SLIDES_TTL_SEC = 60.0

def invalidate_hero_cache() -> None:
    _HERO_SLIDES_CACHE["expires"] = 0.0
    _HERO_SLIDES_CACHE["payload"] = None


# Canonical default pricing matching scripts/data.js.
# Admins can edit every value here from /admin -> Pricing or /admin/pricing.html.
DEFAULT_PRICING: dict = {
    "kitchen": {
        "ratePerFt": 15000,
        "minFt": 3,
        "maxFt": 20,
        "packageFactors": {
            "aadi": 0.85,
            "aarav": 1.18,
            "anant": 1.68,
        },
        "layoutSides": {
            "l": [6, 8],
            "straight": [10],
            "u": [6, 8, 6],
            "parallel": [8, 8],
        },
        "hardwarePrices": {
            "tandem": 0,
            "spice-rack": 0,
            "wicker-basket": 0,
            "bottle-shutter": 0,
        },
    },
    "wardrobe": {
        "finishRates": {
            "laminate": 1450,
            "acrylic": 2450,
            "veneer": 2450,
            "paint": 2450,
        },
        "doorMultipliers": {
            "sliding": 1.18,
            "swing": 1.0,
        },
        "boardMultipliers": {
            "mdf": 1.0,
            "mr": 1.14,
            "hdhmr": 1.14,
            "bwr": 1.28,
            "bwp": 1.28,
        },
        "heightSqft": {
            "4ft": 24,
            "6ft": 36,
            "7ft": 44,
            "9ft": 58,
        },
        "widthFt": {
            "4ft": 4,
            "6ft": 6,
            "8ft": 8,
            "10ft": 10,
        },
        "hardwarePrices": {
            "tandem": 0,
            "spice-rack": 0,
            "wicker-basket": 0,
            "bottle-shutter": 0,
        },
    },
    "ceiling": {
        "minFt": 6,
        "maxFt": 30,
        "designRates": {
            "plain": 145,
            "cove": 185,
            "tray": 210,
            "profile": 240,
            "wood": 950,
        },
    },
    "totals": {
        "cityMultipliers": {
            "Hyderabad": 1.0,
            "Machilipatnam": 0.94,
            "Vijayawada": 0.96,
            "Guntur": 0.95,
            "Other": 1.0,
        },
        "discountPct": 0,
        "handlingFeePct": 0,
        "gstPct": 0,
        "rangeLowFactor": 0.92,
        "rangeHighFactor": 1.10,
        "roundStep": 5000,
    },
}


def _num(val, fallback, min_val=0.0, max_val=10_000_000.0, integer=False):
    try:
        n = float(val)
    except (TypeError, ValueError):
        return fallback
    if not math.isfinite(n):
        return fallback
    n = max(min_val, min(max_val, n))
    return int(round(n)) if integer else round(n, 4)


def clean_pricing(raw) -> dict:
    """Validate and merge incoming pricing JSON onto DEFAULT_PRICING safely."""
    import copy

    out = copy.deepcopy(DEFAULT_PRICING)
    if not isinstance(raw, dict):
        return out

    # Kitchen
    k = raw.get("kitchen") if isinstance(raw.get("kitchen"), dict) else {}
    out["kitchen"]["ratePerFt"] = _num(k.get("ratePerFt"), out["kitchen"]["ratePerFt"], 0, 500_000, integer=True)
    out["kitchen"]["minFt"] = _num(k.get("minFt"), out["kitchen"]["minFt"], 1, 40, integer=True)
    out["kitchen"]["maxFt"] = _num(k.get("maxFt"), out["kitchen"]["maxFt"], out["kitchen"]["minFt"], 60, integer=True)
    pf = k.get("packageFactors") if isinstance(k.get("packageFactors"), dict) else {}
    for pid, default_val in out["kitchen"]["packageFactors"].items():
        out["kitchen"]["packageFactors"][pid] = _num(pf.get(pid), default_val, 0.1, 10.0)
    ls = k.get("layoutSides") if isinstance(k.get("layoutSides"), dict) else {}
    for lid, default_sides in out["kitchen"]["layoutSides"].items():
        arr = ls.get(lid)
        if isinstance(arr, list) and len(arr) == len(default_sides):
            out["kitchen"]["layoutSides"][lid] = [
                _num(v, default_sides[i], out["kitchen"]["minFt"], out["kitchen"]["maxFt"], integer=True)
                for i, v in enumerate(arr)
            ]
    khw = k.get("hardwarePrices") if isinstance(k.get("hardwarePrices"), dict) else {}
    for hid, default_val in out["kitchen"]["hardwarePrices"].items():
        out["kitchen"]["hardwarePrices"][hid] = _num(khw.get(hid), default_val, 0, 500_000, integer=True)

    # Wardrobe
    w = raw.get("wardrobe") if isinstance(raw.get("wardrobe"), dict) else {}
    fr = w.get("finishRates") if isinstance(w.get("finishRates"), dict) else {}
    for fid, default_val in out["wardrobe"]["finishRates"].items():
        out["wardrobe"]["finishRates"][fid] = _num(fr.get(fid), default_val, 0, 100_000, integer=True)
    dm = w.get("doorMultipliers") if isinstance(w.get("doorMultipliers"), dict) else {}
    for did, default_val in out["wardrobe"]["doorMultipliers"].items():
        out["wardrobe"]["doorMultipliers"][did] = _num(dm.get(did), default_val, 0.1, 10.0)
    bm = w.get("boardMultipliers") if isinstance(w.get("boardMultipliers"), dict) else {}
    for bid, default_val in out["wardrobe"]["boardMultipliers"].items():
        out["wardrobe"]["boardMultipliers"][bid] = _num(bm.get(bid), default_val, 0.1, 10.0)
    hs = w.get("heightSqft") if isinstance(w.get("heightSqft"), dict) else {}
    for hid, default_val in out["wardrobe"]["heightSqft"].items():
        out["wardrobe"]["heightSqft"][hid] = _num(hs.get(hid), default_val, 1, 500)
    wf = w.get("widthFt") if isinstance(w.get("widthFt"), dict) else {}
    for wid, default_val in out["wardrobe"]["widthFt"].items():
        out["wardrobe"]["widthFt"][wid] = _num(wf.get(wid), default_val, 1, 30)
    whw = w.get("hardwarePrices") if isinstance(w.get("hardwarePrices"), dict) else {}
    for hid, default_val in out["wardrobe"]["hardwarePrices"].items():
        out["wardrobe"]["hardwarePrices"][hid] = _num(whw.get(hid), default_val, 0, 500_000, integer=True)

    # Ceiling
    c = raw.get("ceiling") if isinstance(raw.get("ceiling"), dict) else {}
    out["ceiling"]["minFt"] = _num(c.get("minFt"), out["ceiling"]["minFt"], 1, 40, integer=True)
    out["ceiling"]["maxFt"] = _num(c.get("maxFt"), out["ceiling"]["maxFt"], out["ceiling"]["minFt"], 80, integer=True)
    dr = c.get("designRates") if isinstance(c.get("designRates"), dict) else {}
    for did, default_val in out["ceiling"]["designRates"].items():
        out["ceiling"]["designRates"][did] = _num(dr.get(did), default_val, 0, 50_000, integer=True)

    # Totals & cost cuttings
    t = raw.get("totals") if isinstance(raw.get("totals"), dict) else {}
    cm = t.get("cityMultipliers") if isinstance(t.get("cityMultipliers"), dict) else {}
    for city, default_val in out["totals"]["cityMultipliers"].items():
        out["totals"]["cityMultipliers"][city] = _num(cm.get(city), default_val, 0.25, 5.0)
    out["totals"]["discountPct"] = _num(t.get("discountPct"), out["totals"]["discountPct"], 0, 90)
    out["totals"]["handlingFeePct"] = _num(t.get("handlingFeePct"), out["totals"]["handlingFeePct"], 0, 100)
    out["totals"]["gstPct"] = _num(t.get("gstPct"), out["totals"]["gstPct"], 0, 50)
    out["totals"]["rangeLowFactor"] = _num(t.get("rangeLowFactor"), out["totals"]["rangeLowFactor"], 0.5, 1.0)
    out["totals"]["rangeHighFactor"] = _num(t.get("rangeHighFactor"), out["totals"]["rangeHighFactor"], 1.0, 2.0)
    out["totals"]["roundStep"] = _num(t.get("roundStep"), out["totals"]["roundStep"], 1, 100_000, integer=True)

    return out

# The first release shipped with these slides. If they are still exactly as shipped,
# they are replaced by the slides above; anything the owner uploaded or edited stays.
FIRST_RELEASE_SLIDES = {
    ("Jubilee Hills Pavilion", "assets/images/hero-living.jpg"),
    ("Banjara Dining Salon", "assets/images/hero-dining.jpg"),
    ("Kokapet Courtyard House", "assets/images/project-villa.jpg"),
}


# ---------------------------------------------------------------------------
# Helpers: Time, Password Hashing, Parsing
# ---------------------------------------------------------------------------

def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def hash_password(password: str, salt: str | None = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 150_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, expected_hex = stored.split("$", 1)
    except ValueError:
        return False
    actual = hash_password(password, salt).split("$", 1)[1]
    return hmac.compare_digest(actual, expected_hex)


def clean_input(value):
    """Drop characters the database cannot store and cut very long text, all the way through."""
    if isinstance(value, str):
        return value.replace("\x00", "").encode("utf-8", "ignore").decode("utf-8")[:5000]
    if isinstance(value, list):
        return [clean_input(v) for v in value[:200]]
    if isinstance(value, dict):
        return {clean_input(k): clean_input(v) for k, v in list(value.items())[:200]}
    return value


def number_in(value, highest: float) -> float:
    """A number the database can hold, or ValueError."""
    n = float(value or 0)
    if not math.isfinite(n) or not 0 <= n <= highest:
        raise ValueError("out of range")
    return n


def parse_estimated_value(record: dict) -> float:
    """Derive a numeric INR value for pipeline KPIs & sorting."""
    home_rooms = float(record.get("homeRoomsCost") or record.get("home_rooms_cost") or 0)
    kitchen = float(record.get("kitchenCost") or record.get("kitchen_cost") or 0)
    wardrobe = float(record.get("wardrobeCost") or record.get("wardrobe_cost") or 0)
    ceiling = float(record.get("ceilingCost") or record.get("ceiling_cost") or 0)
    handling_fee = float(record.get("handlingFee") or record.get("handling_fee") or record.get("designFee") or record.get("design_fee") or 0)
    total = home_rooms + kitchen + wardrobe + ceiling + handling_fee
    if total > 0:
        return round(total, 2)

    # Fallback: parse range label like "₹30L – ₹60L" or "₹1.2Cr+"
    label = str(record.get("estimateRange") or record.get("homeEstimateRange") or record.get("budget") or "")
    nums = re.findall(r"(\d+(?:\.\d+)?)\s*(Cr|L|K)?", label, flags=re.IGNORECASE)
    values = []
    for num_str, unit in nums:
        v = float(num_str)
        u = unit.lower()
        if u == "cr":
            v *= 10_000_000
        elif u == "l":
            v *= 100_000
        elif u == "k":
            v *= 1_000
        if v >= 50_000:
            values.append(v)
    if values:
        return round(sum(values) / len(values), 2)
    return 0.0


def detect_image_extension(data: bytes, filename: str = "") -> str | None:
    """Validate real image magic bytes to allow only quality image uploads."""
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if len(data) >= 12 and data[4:8] == b"ftyp" and data[8:12] in (b"avif", b"avis", b"mif1", b"heic"):
        return ".avif"
    ext = Path(filename).suffix.lower()
    if ext in (".jpg", ".jpeg", ".png", ".webp") and len(data) > 100:
        return ".jpg" if ext == ".jpeg" else ext
    return None


# The three quotes a customer can make in the calculator
QUOTE_PARTS = {"kitchen": "Kitchen", "wardrobe": "Wardrobe", "ceiling": "False Ceiling"}


def clean_specs(raw) -> list[list[str]]:
    """Keep customer selections as short [label, value] text pairs, e.g. ["Handles", "Profile"]."""
    specs = []
    for item in raw if isinstance(raw, list) else []:
        if isinstance(item, (list, tuple)) and len(item) == 2:
            label, value = (str(x or "").strip() for x in item)
            if label and value:
                specs.append([label[:60], value[:300]])
    return specs[:40]


# Sequential lead reference helper: AAY-<CITY3>-<0001>
_SEQ_QUOTE_RE = re.compile(r"^AAY-[A-Z]{3}-(\d+)$")
_LEAD_SEQ_LOCK_ID = 742026


def city_code(city: str) -> str:
    cleaned = str(city or "").strip()
    if not cleaned or cleaned.lower() in ("not given", "unknown", "n/a"):
        return "HYD"
    letters = re.sub(r"[^A-Za-z]", "", cleaned).upper()
    if len(letters) >= 3:
        return letters[:3]
    return (letters + "XXX")[:3] if letters else "HYD"


def next_quote_id(conn, city: str) -> str:
    """Allocate the next sequential lead reference (starts at 0001)."""
    if db.USE_POSTGRES:
        conn.execute("SELECT pg_advisory_xact_lock(?)", (_LEAD_SEQ_LOCK_ID,))
    rows = conn.execute("SELECT quote_id FROM leads WHERE quote_id LIKE ?", ("AAY-%-%",)).fetchall()
    max_seq = 0
    for r in rows:
        m = _SEQ_QUOTE_RE.match(str(r["quote_id"] or ""))
        if m:
            max_seq = max(max_seq, int(m.group(1)))
    return f"AAY-{city_code(city)}-{max_seq + 1:04d}"


def safe_slug(text: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "-", (text or "slide").lower()).strip("-")
    return cleaned[:40] or "slide"


# ---------------------------------------------------------------------------
# Database Initialization & Queries
# ---------------------------------------------------------------------------

def get_db():
    return db.get_connection()


def init_db() -> None:
    with get_db() as conn:
        if db.USE_POSTGRES:
            db.apply_postgres_schema(conn)
        else:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS admins (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    display_name TEXT NOT NULL,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS sessions (
                    token TEXT PRIMARY KEY,
                    admin_id INTEGER NOT NULL,
                    expires_at TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS leads (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    quote_id TEXT UNIQUE NOT NULL,
                    source TEXT NOT NULL DEFAULT 'calculator',
                    stage TEXT NOT NULL DEFAULT 'HOME_ONLY',
                    status TEXT NOT NULL DEFAULT 'New',
                    priority TEXT NOT NULL DEFAULT 'Medium',
                    name TEXT NOT NULL,
                    phone TEXT NOT NULL,
                    email TEXT DEFAULT '',
                    city TEXT DEFAULT 'Hyderabad',
                    whatsapp_opt_in INTEGER NOT NULL DEFAULT 1,
                    bhk_label TEXT DEFAULT '',
                    size_sqft INTEGER DEFAULT 0,
                    rooms_json TEXT DEFAULT '{}',
                    package_name TEXT DEFAULT '',
                    package_price_mark TEXT DEFAULT '',
                    home_rooms_cost REAL DEFAULT 0,
                    kitchen_cost REAL DEFAULT 0,
                    wardrobe_cost REAL DEFAULT 0,
                    home_estimate_range TEXT DEFAULT '',
                    estimate_range TEXT DEFAULT '',
                    estimated_value REAL DEFAULT 0,
                    wardrobe_count INTEGER DEFAULT 0,
                    wardrobe_height TEXT DEFAULT '',
                    wardrobe_type TEXT DEFAULT '',
                    finish_label TEXT DEFAULT '',
                    core_label TEXT DEFAULT '',
                    notes TEXT DEFAULT '',
                    specs_json TEXT DEFAULT '[]',
                    submitted_at TEXT DEFAULT '',
                    admin_notes TEXT DEFAULT '',
                    follow_up_date TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
                CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_leads_stage ON leads(stage);

                CREATE TABLE IF NOT EXISTS lead_activities (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    lead_id INTEGER NOT NULL,
                    action TEXT NOT NULL,
                    detail TEXT DEFAULT '',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_lead_activities_lead ON lead_activities(lead_id, created_at DESC);

                CREATE TABLE IF NOT EXISTS hero_slides (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    meta TEXT DEFAULT '',
                    alt_text TEXT DEFAULT '',
                    image_url TEXT NOT NULL,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    sort_order INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS pricing_config (
                    id TEXT PRIMARY KEY,
                    config_json TEXT NOT NULL,
                    updated_by TEXT NOT NULL DEFAULT 'system',
                    updated_at TEXT NOT NULL
                );
                """
            )

            # Add columns introduced after the first release to databases that already exist
            lead_columns = {r["name"] for r in conn.execute("PRAGMA table_info(leads)")}
            if "specs_json" not in lead_columns:
                conn.execute("ALTER TABLE leads ADD COLUMN specs_json TEXT DEFAULT '[]'")
            if "submitted_at" not in lead_columns:
                conn.execute("ALTER TABLE leads ADD COLUMN submitted_at TEXT DEFAULT ''")

        # Seed default admin if none exists
        row = conn.execute("SELECT COUNT(*) AS cnt FROM admins").fetchone()
        if row["cnt"] == 0:
            if db.USE_POSTGRES and DEFAULT_ADMIN_PASSWORD == SHIPPED_PASSWORD:
                raise SystemExit("Set ADMIN_PASSWORD in .env before the first start with an online database.")
            conn.execute(
                "INSERT INTO admins (username, display_name, password_hash, created_at) VALUES (?, ?, ?, ?)",
                (DEFAULT_ADMIN_USER, "AAYREK Owner", hash_password(DEFAULT_ADMIN_PASSWORD), utc_now_iso()),
            )

        # Seed hero slides on a new site, or in place of the untouched first-release slides
        old_ids = [
            r["id"]
            for r in conn.execute("SELECT id, title, image_url FROM hero_slides")
            if (r["title"], r["image_url"]) in FIRST_RELEASE_SLIDES
        ]
        conn.executemany("DELETE FROM hero_slides WHERE id = ?", [(i,) for i in old_ids])
        srow = conn.execute("SELECT COUNT(*) AS cnt FROM hero_slides").fetchone()
        if old_ids or srow["cnt"] == 0:
            # Slides the owner added keep their place at the front
            first_order = conn.execute("SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM hero_slides").fetchone()["n"]
            now = utc_now_iso()
            for slide in SEED_HERO_SLIDES:
                conn.execute(
                    """
                    INSERT INTO hero_slides (title, meta, alt_text, image_url, is_active, sort_order, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        slide["title"],
                        slide["meta"],
                        slide["alt_text"],
                        slide["image_url"],
                        db.db_bool(slide["is_active"]),
                        first_order + slide["sort_order"],
                        now,
                        now,
                    ),
                )


def serialize_lead(row) -> dict:
    d = db.normalize_row(row)
    d["rooms"] = db.as_json_value(d.get("rooms_json"), {})
    d["specs"] = db.as_json_value(d.pop("specs_json", None), [])
    d["whatsapp_opt_in"] = bool(d.get("whatsapp_opt_in"))
    return d


def serialize_slide(row, index: int = 0) -> dict:
    d = db.normalize_row(row)
    d["is_active"] = bool(d.get("is_active"))
    d["index"] = f"{index + 1:02d}"
    return d


# ---------------------------------------------------------------------------
# Multipart Form Data Parser (stdlib replacement for deprecated cgi module)
# ---------------------------------------------------------------------------

def parse_multipart(content_type: str, body: bytes) -> tuple[dict[str, str], dict[str, dict]]:
    m = re.search(r'boundary=(?:"([^"]+)"|([^;\s]+))', content_type, flags=re.IGNORECASE)
    if not m:
        raise ValueError("Missing multipart boundary")
    boundary = (m.group(1) or m.group(2)).encode("latin-1")
    delimiter = b"--" + boundary
    fields: dict[str, str] = {}
    files: dict[str, dict] = {}

    parts = body.split(delimiter)
    for part in parts[1:]:
        if part.startswith(b"--"):
            break
        if part.startswith(b"\r\n"):
            part = part[2:]
        if part.endswith(b"\r\n"):
            part = part[:-2]
        sep = part.find(b"\r\n\r\n")
        if sep == -1:
            continue
        raw_headers = part[:sep].decode("utf-8", errors="replace")
        content = part[sep + 4 :]

        disp_match = re.search(r'Content-Disposition:\s*form-data;\s*(.+)', raw_headers, flags=re.IGNORECASE)
        if not disp_match:
            continue
        disp = disp_match.group(1)
        name_match = re.search(r'name="([^"]+)"', disp)
        if not name_match:
            continue
        field_name = name_match.group(1)
        file_match = re.search(r'filename="([^"]*)"', disp)

        if file_match and file_match.group(1):
            ct_match = re.search(r'Content-Type:\s*([^\r\n]+)', raw_headers, flags=re.IGNORECASE)
            files[field_name] = {
                "filename": os.path.basename(file_match.group(1)),
                "content_type": ct_match.group(1).strip() if ct_match else "application/octet-stream",
                "data": content,
            }
        else:
            fields[field_name] = content.decode("utf-8", errors="replace")

    return fields, files


mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/avif", ".avif")


# ---------------------------------------------------------------------------
# HTTP Request Handler
# ---------------------------------------------------------------------------

def always_answer(route):
    """If anything fails, log it and tell the browser, instead of dropping the request."""

    @functools.wraps(route)
    def wrapped(self):
        self.answered = False
        try:
            route(self)
        except (BrokenPipeError, ConnectionResetError):
            self.close_connection = True  # the visitor left
        except Exception:
            traceback.print_exc()
            self.close_connection = True
            if not self.answered:
                self.send_json({"error": "Something went wrong. Please try again."}, status=503)

    return wrapped


class AayrekHandler(SimpleHTTPRequestHandler):
    server_version = "AAYREK/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, format: str, *args):
        ts = datetime.now().strftime("%H:%M:%S")
        sys.stdout.write(f"[{ts}] {self.address_string()} — {format % args}\n")

    # ---- Response helpers ----

    def send_response(self, code, message=None):
        self.answered = True
        super().send_response(code, message)

    def is_local(self) -> bool:
        """True only for a browser on this computer, not for visitors passed on by a host or proxy."""
        return self.client_address[0] in ("127.0.0.1", "::1") and not self.headers.get("X-Forwarded-For")

    def session_cookie(self, token: str, max_age: int) -> str:
        secure = "; Secure" if self.headers.get("X-Forwarded-Proto") == "https" else ""
        return f"{SESSION_COOKIE}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={max_age}{secure}"

    def send_json(self, payload: dict | list, status: int = 200, extra_headers: dict | None = None) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        if not extra_headers or "Cache-Control" not in extra_headers:
            self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)

    def read_body(self, limit: int = MAX_UPLOAD_BYTES) -> bytes:
        length = int(self.headers.get("Content-Length") or "0")
        if length > limit:
            raise ValueError(f"Payload too large (max {limit // (1024 * 1024)} MB)")
        if length <= 0:
            return b""
        return self.rfile.read(length)

    def read_json(self) -> dict:
        raw = self.read_body(2 * 1024 * 1024)
        if not raw:
            return {}
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict):
            raise ValueError("JSON body must be an object")
        return clean_input(data)

    # ---- Auth helpers ----

    def get_session_token(self) -> str | None:
        auth = self.headers.get("Authorization") or ""
        if auth.lower().startswith("bearer "):
            return auth[7:].strip()
        raw_cookie = self.headers.get("Cookie")
        if not raw_cookie:
            return None
        jar = cookies.SimpleCookie()
        try:
            jar.load(raw_cookie)
        except cookies.CookieError:
            return None
        morsel = jar.get(SESSION_COOKIE)
        return morsel.value if morsel else None

    def get_current_admin(self) -> dict | None:
        token = self.get_session_token()
        if not token:
            return None
        with get_db() as conn:
            row = conn.execute(
                """
                SELECT a.id, a.username, a.display_name, s.expires_at
                FROM sessions s
                JOIN admins a ON a.id = s.admin_id
                WHERE s.token = ?
                """,
                (token,),
            ).fetchone()
            if not row:
                return None
            if row["expires_at"] < utc_now_iso():
                conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                return None
            return {"id": row["id"], "username": row["username"], "display_name": row["display_name"], "token": token}

    def require_admin(self) -> dict | None:
        admin = self.get_current_admin()
        if not admin:
            self.send_json({"error": "Authentication required"}, status=401)
            return None
        return admin

    # ---- Block private files ----

    def is_private_path(self, path: str) -> bool:
        # Decode first, so "/%64ata/..." is checked as the "/data/..." it is served as
        norm = urllib.parse.unquote(path).replace("\\", "/").lower()
        norm = "/" + re.sub(r"/(?:\./)*/*", "/", norm).lstrip("/")
        return (
            ".." in norm
            or ":" in norm
            or norm.rstrip("/") == "/data"
            or norm.startswith("/data/")
            or norm.startswith("/supabase")
            or norm.startswith("/assets/document")
            or norm.startswith("/__pycache__")
            or "/." in norm
            or norm in ("/requirements.txt", "/vercel.json")
            or norm.rstrip(". ").endswith((".py", ".pyc", ".md", ".sql"))
            or norm.endswith(".db")
            or norm.endswith(".db-wal")
            or norm.endswith(".db-shm")
        )

    # ---- HTTP Verb Routers ----

    @always_answer
    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if self.is_private_path(path):
            self.send_json({"error": "Forbidden"}, status=403)
            return

        # API routes
        if path == "/api/health":
            with get_db() as conn:
                conn.execute("SELECT 1").fetchone()
            return self.send_json({"ok": True, "database": "online" if db.USE_POSTGRES else "local file", "time": utc_now_iso()})
        if path == "/api/hero-slides":
            return self.handle_public_hero_slides()
        if path == "/api/pricing":
            return self.handle_public_pricing()
        if path == "/api/admin/me":
            return self.handle_admin_me()
        if path == "/api/admin/stats":
            return self.handle_admin_stats()
        if path == "/api/admin/leads":
            return self.handle_admin_list_leads(qs)
        if path == "/api/admin/leads/export.csv":
            return self.handle_admin_export_csv(qs)
        m_lead = re.fullmatch(r"/api/admin/leads/(\d+)", path)
        if m_lead:
            return self.handle_admin_get_lead(int(m_lead.group(1)))
        if path == "/api/admin/hero-slides":
            return self.handle_admin_list_slides()
        if path == "/api/admin/pricing":
            return self.handle_admin_get_pricing()

        # Admin SPA route
        if path in ("/admin", "/admin/"):
            self.path = "/admin/index.html"
            return super().do_GET()
        if path in ("/admin/pricing", "/admin/pricing/"):
            self.path = "/admin/pricing.html"
            return super().do_GET()

        if path.startswith("/uploads/hero/") and self.serve_stored_photo(path.rsplit("/", 1)[1]):
            return

        return super().do_GET()

    @always_answer
    def do_HEAD(self) -> None:
        if self.is_private_path(urllib.parse.urlparse(self.path).path):
            self.send_json({"error": "Forbidden"}, status=403)
            return
        super().do_HEAD()

    @always_answer
    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/leads":
            return self.handle_create_or_update_public_lead()
        if path == "/api/admin/login":
            return self.handle_admin_login()
        if path == "/api/admin/logout":
            return self.handle_admin_logout()
        if path == "/api/admin/change-password":
            return self.handle_admin_change_password()
        if path == "/api/admin/leads":
            return self.handle_admin_create_lead()
        if path == "/api/admin/hero-slides":
            return self.handle_admin_create_slide()
        if path == "/api/admin/hero-slides/reorder":
            return self.handle_admin_reorder_slides()
        if path == "/api/admin/pricing":
            return self.handle_admin_save_pricing()
        if path == "/api/admin/pricing/reset":
            return self.handle_admin_reset_pricing()

        self.send_json({"error": "Not found"}, status=404)

    @always_answer
    def do_PUT(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/admin/pricing":
            return self.handle_admin_save_pricing()

        self.send_json({"error": "Not found"}, status=404)

    @always_answer
    def do_PATCH(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        m_lead = re.fullmatch(r"/api/admin/leads/(\d+)", path)
        if m_lead:
            return self.handle_admin_update_lead(int(m_lead.group(1)))

        m_slide = re.fullmatch(r"/api/admin/hero-slides/(\d+)", path)
        if m_slide:
            return self.handle_admin_update_slide(int(m_slide.group(1)))

        self.send_json({"error": "Not found"}, status=404)

    @always_answer
    def do_DELETE(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        m_lead = re.fullmatch(r"/api/admin/leads/(\d+)", path)
        if m_lead:
            return self.handle_admin_delete_lead(int(m_lead.group(1)))

        m_slide = re.fullmatch(r"/api/admin/hero-slides/(\d+)", path)
        if m_slide:
            return self.handle_admin_delete_slide(int(m_slide.group(1)))

        self.send_json({"error": "Not found"}, status=404)

    # -----------------------------------------------------------------------
    # Public Endpoints
    # -----------------------------------------------------------------------

    def handle_public_hero_slides(self) -> None:
        now_ts = datetime.now(timezone.utc).timestamp()
        if _HERO_SLIDES_CACHE["payload"] is not None and now_ts < _HERO_SLIDES_CACHE["expires"]:
            return self.send_json(
                _HERO_SLIDES_CACHE["payload"],
                extra_headers={"Cache-Control": "public, max-age=60, stale-while-revalidate=300"},
            )
        with get_db() as conn:
            rows = conn.execute(
                f"SELECT * FROM hero_slides WHERE is_active = {db.sql_bool(True)} ORDER BY sort_order ASC, id DESC"
            ).fetchall()
        slides = [serialize_slide(r, idx) for idx, r in enumerate(rows)]
        for s in slides:
            s["image"] = s["image_url"]
            s["alt"] = s["alt_text"] or s["title"]
        payload = {"slides": slides}
        _HERO_SLIDES_CACHE["payload"] = payload
        _HERO_SLIDES_CACHE["expires"] = now_ts + _HERO_SLIDES_TTL_SEC
        self.send_json(payload, extra_headers={"Cache-Control": "public, max-age=60, stale-while-revalidate=300"})

    def handle_create_or_update_public_lead(self) -> None:
        try:
            body = self.read_json()
        except Exception as exc:
            return self.send_json({"error": f"Invalid JSON: {exc}"}, status=400)

        name = str(body.get("name") or "").strip()
        phone = str(body.get("phone") or "").strip()
        if not name or len(re.sub(r"\D", "", phone)) < 8:
            return self.send_json({"error": "Valid name and phone number are required."}, status=400)

        now = utc_now_iso()
        source = str(body.get("source") or "calculator").strip()
        stage = str(body.get("stage") or ("BRIEF" if source == "commission_brief" else "HOME_ONLY")).strip()
        supplied_quote_id = str(body.get("quoteId") or body.get("quote_id") or "").strip()

        rooms = body.get("rooms")
        if not isinstance(rooms, dict):
            rooms = {}
        rooms_json = json.dumps(rooms)

        email = str(body.get("email") or "").strip()
        city = str(body.get("city") or body.get("locality") or "Hyderabad").strip() or "Hyderabad"
        whatsapp_opt_in = db.db_bool(body.get("whatsappOptIn", True))
        bhk_label = str(body.get("bhkLabel") or body.get("projectType") or "").strip()
        package_name = str(body.get("packageName") or "").strip()
        package_price_mark = str(body.get("packagePriceMark") or "").strip()
        try:
            size_sqft = int(number_in(body.get("sizeSqft"), 1_000_000))
            home_rooms_cost = number_in(body.get("homeRoomsCost"), 10_000_000_000)
            kitchen_cost = number_in(body.get("kitchenCost"), 10_000_000_000)
            wardrobe_cost = number_in(body.get("wardrobeCost"), 10_000_000_000)
            number_in(body.get("ceilingCost"), 10_000_000_000)  # part of the estimated value; shown to the admin in specs
            number_in(body.get("handlingFee"), 100_000_000)
            number_in(body.get("designFee"), 100_000_000)  # legacy field kept accepted
            wardrobe_count = int(number_in(body.get("wardrobeCount"), 1_000))
        except (TypeError, ValueError):
            return self.send_json({"error": "Costs, area and counts must be sensible numbers."}, status=400)
        home_estimate_range = str(body.get("homeEstimateRange") or "").strip()
        estimate_range = str(body.get("estimateRange") or home_estimate_range or body.get("budget") or "").strip()
        estimated_value = parse_estimated_value(body)
        wardrobe_height = str(body.get("wardrobeHeight") or "").strip()
        wardrobe_type = str(body.get("wardrobeType") or "").strip()
        finish_label = str(body.get("finishLabel") or "").strip()
        core_label = str(body.get("coreLabel") or "").strip()
        specs_json = json.dumps(clean_specs(body.get("specs")), ensure_ascii=False)
        submitted = body.get("submitted") is True
        quoted_part = QUOTE_PARTS.get(str(body.get("part") or ""))
        notes = str(body.get("notes") or body.get("note") or "").strip()
        if source == "commission_brief":
            timeline = str(body.get("timeline") or "").strip()
            channel = str(body.get("channel") or "").strip()
            extra = " · ".join(x for x in [f"Timeline: {timeline}" if timeline else "", f"Via: {channel}" if channel else ""] if x)
            if extra:
                notes = f"{extra}\n{notes}".strip() if notes else extra

        summary = " · ".join(x for x in [bhk_label or "Inquiry", package_name, estimate_range] if x)

        # Smart priority suggestion based on estimated value / stage
        priority = "High" if (submitted or stage == "COMPLETE" or estimated_value >= 1_500_000) else "Medium"

        def save() -> str:
            with get_db() as conn:
                assigned_id = supplied_quote_id or next_quote_id(conn, city)
                existing = conn.execute("SELECT id, stage, submitted_at FROM leads WHERE quote_id = ?", (assigned_id,)).fetchone()
                if existing:
                    conn.execute(
                        """
                        UPDATE leads SET
                            stage = ?, name = ?, phone = ?, email = ?, city = ?,
                            whatsapp_opt_in = ?, bhk_label = ?, size_sqft = ?, rooms_json = ?,
                            package_name = ?, package_price_mark = ?,
                            home_rooms_cost = ?, kitchen_cost = ?, wardrobe_cost = ?,
                            home_estimate_range = ?, estimate_range = ?, estimated_value = ?,
                            wardrobe_count = ?, wardrobe_height = ?, wardrobe_type = ?,
                            finish_label = ?, core_label = ?, notes = ?, specs_json = ?,
                            priority = CASE WHEN priority = 'Low' THEN ? ELSE priority END,
                            updated_at = ?
                        WHERE id = ?
                        """,
                        (
                            stage, name, phone, email, city,
                            whatsapp_opt_in, bhk_label, size_sqft, rooms_json,
                            package_name, package_price_mark,
                            home_rooms_cost, kitchen_cost, wardrobe_cost,
                            home_estimate_range, estimate_range, estimated_value,
                            wardrobe_count, wardrobe_height, wardrobe_type,
                            finish_label, core_label, notes, specs_json,
                            priority, now, existing["id"],
                        ),
                    )
                    lead_id = existing["id"]
                else:
                    cur = conn.execute(
                        """
                        INSERT INTO leads (
                            quote_id, source, stage, status, priority,
                            name, phone, email, city, whatsapp_opt_in,
                            bhk_label, size_sqft, rooms_json,
                            package_name, package_price_mark,
                            home_rooms_cost, kitchen_cost, wardrobe_cost,
                            home_estimate_range, estimate_range, estimated_value,
                            wardrobe_count, wardrobe_height, wardrobe_type,
                            finish_label, core_label, notes, specs_json,
                            created_at, updated_at
                        ) VALUES (
                            ?, ?, ?, 'New', ?,
                            ?, ?, ?, ?, ?,
                            ?, ?, ?,
                            ?, ?,
                            ?, ?, ?,
                            ?, ?, ?,
                            ?, ?, ?,
                            ?, ?, ?, ?,
                            ?, ?
                        )
                        """,
                        (
                            assigned_id, source, stage, priority,
                            name, phone, email, city, whatsapp_opt_in,
                            bhk_label, size_sqft, rooms_json,
                            package_name, package_price_mark,
                            home_rooms_cost, kitchen_cost, wardrobe_cost,
                            home_estimate_range, estimate_range, estimated_value,
                            wardrobe_count, wardrobe_height, wardrobe_type,
                            finish_label, core_label, notes, specs_json,
                            now, now,
                        ),
                    )
                    lead_id = cur.lastrowid
                    label = {"commission_brief": "Website Enquiry", "furniture": "Custom Furniture page", "kitchen_wardrobe": "Kitchen & Wardrobe page"}.get(source, "Quote Calculator")
                    conn.execute(
                        "INSERT INTO lead_activities (lead_id, action, detail, created_at) VALUES (?, ?, ?, ?)",
                        (lead_id, "Lead Captured", f"New lead saved from {label} ({summary})", now),
                    )

                # The customer pressed "Send my details" (as opposed to the automatic save)
                if submitted:
                    first_time = not (existing and existing["submitted_at"])
                    conn.execute(
                        "UPDATE leads SET submitted_at = ?, priority = CASE WHEN ? THEN 'High' ELSE priority END WHERE id = ?",
                        (now, first_time, lead_id),
                    )
                    conn.execute(
                        "INSERT INTO lead_activities (lead_id, action, detail, created_at) VALUES (?, ?, ?, ?)",
                        (
                            lead_id,
                            "Details Sent by Customer" if first_time else f"{quoted_part} Quote Made" if quoted_part else "Customer Sent Updated Details",
                            summary,
                            now,
                        ),
                    )
                return assigned_id

        quote_id = ""
        for attempt in range(6):
            try:
                quote_id = save()
                break
            except db.IntegrityError:
                if attempt == 5:
                    raise

        self.send_json({"ok": True, "quote_id": quote_id, "quoteId": quote_id}, status=201)

    # -----------------------------------------------------------------------
    # Admin Authentication Endpoints
    # -----------------------------------------------------------------------

    def handle_admin_login(self) -> None:
        try:
            body = self.read_json()
        except Exception:
            return self.send_json({"error": "Invalid JSON"}, status=400)

        username = str(body.get("username") or "").strip()
        password = str(body.get("password") or "")
        if not username or not password:
            return self.send_json({"error": "Username and password are required."}, status=400)

        with get_db() as conn:
            admin = conn.execute("SELECT * FROM admins WHERE username = ?", (username,)).fetchone()
            if not admin or not verify_password(password, admin["password_hash"]):
                return self.send_json({"error": "Invalid username or password."}, status=401)

            if password == SHIPPED_PASSWORD and not self.is_local():
                return self.send_json(
                    {"error": "This account still has its first password. Change it on the studio computer, then sign in here."},
                    status=403,
                )

            token = secrets.token_urlsafe(32)
            now = utc_now_iso()
            conn.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))
            expires = (datetime.now(timezone.utc) + timedelta(hours=SESSION_TTL_HOURS)).isoformat(timespec="seconds")
            conn.execute(
                "INSERT INTO sessions (token, admin_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
                (token, admin["id"], expires, now),
            )

        cookie_val = self.session_cookie(token, SESSION_TTL_HOURS * 3600)
        self.send_json(
            {
                "ok": True,
                "admin": {"id": admin["id"], "username": admin["username"], "display_name": admin["display_name"]},
            },
            extra_headers={"Set-Cookie": cookie_val},
        )

    def handle_admin_logout(self) -> None:
        token = self.get_session_token()
        if token:
            with get_db() as conn:
                conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
        cookie_val = self.session_cookie("", 0)
        self.send_json({"ok": True}, extra_headers={"Set-Cookie": cookie_val})

    def handle_admin_me(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        self.send_json({"admin": {"id": admin["id"], "username": admin["username"], "display_name": admin["display_name"]}})

    def handle_admin_change_password(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        try:
            body = self.read_json()
        except Exception:
            return self.send_json({"error": "Invalid JSON"}, status=400)

        current_pw = str(body.get("current_password") or "")
        new_pw = str(body.get("new_password") or "")
        if len(new_pw) < 6 or new_pw == SHIPPED_PASSWORD:
            return self.send_json({"error": "Choose a new password with at least 6 characters (not the default password)."}, status=400)

        with get_db() as conn:
            row = conn.execute("SELECT password_hash FROM admins WHERE id = ?", (admin["id"],)).fetchone()
            if not row or not verify_password(current_pw, row["password_hash"]):
                return self.send_json({"error": "Current password is incorrect."}, status=400)
            conn.execute("UPDATE admins SET password_hash = ? WHERE id = ?", (hash_password(new_pw), admin["id"]))
            # Anyone signed in with the old password is signed out
            conn.execute("DELETE FROM sessions WHERE admin_id = ? AND token != ?", (admin["id"], admin["token"]))
        self.send_json({"ok": True})

    # -----------------------------------------------------------------------
    # Admin Dashboard Stats
    # -----------------------------------------------------------------------

    def handle_admin_stats(self) -> None:
        if not self.require_admin():
            return
        midnight = datetime.now(STUDIO_TIME).replace(hour=0, minute=0, second=0, microsecond=0)
        today_start = midnight.astimezone(timezone.utc).isoformat(timespec="seconds")
        with get_db() as conn:
            k = conn.execute(
                f"""
                SELECT
                    COUNT(*) AS total,
                    COUNT(CASE WHEN status = 'New' THEN 1 END) AS new_count,
                    COUNT(CASE WHEN created_at >= ? THEN 1 END) AS today_count,
                    COUNT(CASE WHEN stage = 'COMPLETE' THEN 1 END) AS complete_count,
                    COUNT(CASE WHEN status = 'Won' THEN 1 END) AS won_count,
                    SUM(CASE WHEN status != 'Lost' THEN estimated_value END) AS pipeline_value,
                    SUM(CASE WHEN status = 'Won' THEN estimated_value END) AS won_value,
                    (SELECT COUNT(*) FROM hero_slides) AS total_slides,
                    (SELECT COUNT(*) FROM hero_slides WHERE is_active = {db.sql_bool(True)}) AS active_slides
                FROM leads
                """,
                (today_start,),
            ).fetchone()

            status_rows = conn.execute("SELECT status, COUNT(*) AS count FROM leads GROUP BY status").fetchall()
            status_map = {s: 0 for s in VALID_STATUSES}
            for r in status_rows:
                status_map[r["status"]] = r["count"]

            city_rows = conn.execute(
                "SELECT city, COUNT(*) AS count FROM leads GROUP BY city ORDER BY count DESC LIMIT 6"
            ).fetchall()
            package_rows = conn.execute(
                "SELECT COALESCE(NULLIF(package_name, ''), 'Brief / Custom') AS name, COUNT(*) AS count "
                "FROM leads GROUP BY COALESCE(NULLIF(package_name, ''), 'Brief / Custom') ORDER BY count DESC"
            ).fetchall()

            recent_rows = conn.execute("SELECT * FROM leads ORDER BY created_at DESC LIMIT 6").fetchall()
            followup_rows = conn.execute(
                """
                SELECT * FROM leads
                WHERE follow_up_date != '' AND status NOT IN ('Won', 'Lost')
                ORDER BY follow_up_date ASC LIMIT 6
                """
            ).fetchall()

        self.send_json(
            {
                "kpis": {
                    "total_leads": k["total"],
                    "new_leads": k["new_count"],
                    "today_leads": k["today_count"],
                    "complete_quotes": k["complete_count"],
                    "won_leads": k["won_count"],
                    "pipeline_value": round(float(k["pipeline_value"] or 0), 2),
                    "won_value": round(float(k["won_value"] or 0), 2),
                    "active_slides": k["active_slides"],
                    "total_slides": k["total_slides"],
                },
                "by_status": status_map,
                "by_city": [dict(r) for r in city_rows],
                "by_package": [dict(r) for r in package_rows],
                "recent_leads": [serialize_lead(r) for r in recent_rows],
                "follow_ups": [serialize_lead(r) for r in followup_rows],
            }
        )

    # -----------------------------------------------------------------------
    # Admin Leads CRUD & Export
    # -----------------------------------------------------------------------

    def _build_lead_filters(self, qs: dict) -> tuple[str, list]:
        clauses = []
        params: list = []

        status = (qs.get("status", [""])[0] or "").strip()
        if status and status != "All":
            clauses.append("status = ?")
            params.append(status)

        if (qs.get("sent", [""])[0] or "") == "1":
            clauses.append("submitted_at != ''")

        stage = (qs.get("stage", [""])[0] or "").strip()
        if stage and stage != "All":
            clauses.append("stage = ?")
            params.append(stage)

        priority = (qs.get("priority", [""])[0] or "").strip()
        if priority and priority != "All":
            clauses.append("priority = ?")
            params.append(priority)

        city = (qs.get("city", [""])[0] or "").strip()
        if city and city != "All":
            clauses.append("city = ?")
            params.append(city)

        search = (qs.get("search", [""])[0] or "").strip()
        if search:
            like = f"%{search}%"
            op = db.like_op()
            clauses.append(
                f"(name {op} ? OR phone {op} ? OR email {op} ? OR quote_id {op} ? OR city {op} ? OR package_name {op} ? OR bhk_label {op} ?)"
            )
            params.extend([like] * 7)

        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        return where, params

    def handle_admin_list_leads(self, qs: dict) -> None:
        if not self.require_admin():
            return
        where, params = self._build_lead_filters(qs)
        sort = (qs.get("sort", ["newest"])[0] or "newest").strip()
        order_map = {
            "newest": "created_at DESC",
            "oldest": "created_at ASC",
            "value_desc": "estimated_value DESC, created_at DESC",
            "updated": "updated_at DESC",
            "followup": "CASE WHEN follow_up_date = '' THEN 1 ELSE 0 END, follow_up_date ASC",
        }
        order_sql = order_map.get(sort, "created_at DESC")

        with get_db() as conn:
            rows = conn.execute(f"SELECT * FROM leads {where} ORDER BY {order_sql}", params).fetchall()
            cities_rows = conn.execute("SELECT DISTINCT city FROM leads WHERE city != '' ORDER BY city ASC").fetchall()
            new_count = conn.execute("SELECT COUNT(*) AS c FROM leads WHERE status = 'New'").fetchone()["c"]
        self.send_json(
            {
                "leads": [serialize_lead(r) for r in rows],
                "total": len(rows),
                "new_count": new_count,
                "cities": [r["city"] for r in cities_rows],
            }
        )

    def handle_admin_get_lead(self, lead_id: int) -> None:
        if not self.require_admin():
            return
        with get_db() as conn:
            row = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
            if not row:
                return self.send_json({"error": "Lead not found"}, status=404)
            activities = conn.execute(
                "SELECT * FROM lead_activities WHERE lead_id = ? ORDER BY created_at DESC",
                (lead_id,),
            ).fetchall()
        self.send_json({"lead": serialize_lead(row), "activities": [dict(a) for a in activities]})

    def handle_admin_create_lead(self) -> None:
        if not self.require_admin():
            return
        try:
            body = self.read_json()
        except Exception:
            return self.send_json({"error": "Invalid JSON"}, status=400)

        name = str(body.get("name") or "").strip()
        phone = str(body.get("phone") or "").strip()
        if not name or not phone:
            return self.send_json({"error": "Name and phone are required."}, status=400)

        now = utc_now_iso()
        city = str(body.get("city") or "Hyderabad").strip() or "Hyderabad"
        status = str(body.get("status") or "New")
        if status not in VALID_STATUSES:
            status = "New"
        priority = str(body.get("priority") or "Medium")
        if priority not in VALID_PRIORITIES:
            priority = "Medium"
        estimate_range = str(body.get("estimate_range") or "").strip()
        try:
            estimated_value = number_in(body.get("estimated_value"), 10_000_000_000)
        except (TypeError, ValueError):
            return self.send_json({"error": "Estimated value must be a number."}, status=400)
        estimated_value = estimated_value or parse_estimated_value({"estimateRange": estimate_range})

        row = None
        for attempt in range(6):
            try:
                with get_db() as conn:
                    quote_id = next_quote_id(conn, city)
                    cur = conn.execute(
                        """
                        INSERT INTO leads (
                            quote_id, source, stage, status, priority,
                            name, phone, email, city, whatsapp_opt_in,
                            bhk_label, package_name, estimate_range, estimated_value,
                            notes, admin_notes, follow_up_date, created_at, updated_at
                        ) VALUES (?, 'manual', 'MANUAL', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            quote_id,
                            status,
                            priority,
                            name,
                            phone,
                            str(body.get("email") or "").strip(),
                            city,
                            db.db_bool(True),
                            str(body.get("bhk_label") or "").strip(),
                            str(body.get("package_name") or "").strip(),
                            estimate_range,
                            estimated_value,
                            str(body.get("notes") or "").strip(),
                            str(body.get("admin_notes") or "").strip(),
                            str(body.get("follow_up_date") or "").strip(),
                            now,
                            now,
                        ),
                    )
                    lead_id = cur.lastrowid
                    conn.execute(
                        "INSERT INTO lead_activities (lead_id, action, detail, created_at) VALUES (?, ?, ?, ?)",
                        (lead_id, "Added Manually", "Lead entered directly via Admin Panel", now),
                    )
                    row = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
                break
            except db.IntegrityError:
                if attempt == 5:
                    raise
        self.send_json({"ok": True, "lead": serialize_lead(row)}, status=201)

    def handle_admin_update_lead(self, lead_id: int) -> None:
        if not self.require_admin():
            return
        try:
            body = self.read_json()
        except Exception:
            return self.send_json({"error": "Invalid JSON"}, status=400)

        with get_db() as conn:
            existing = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
            if not existing:
                return self.send_json({"error": "Lead not found"}, status=404)

            now = utc_now_iso()
            updates = {}
            logs = []

            if "status" in body and body["status"] in VALID_STATUSES and body["status"] != existing["status"]:
                updates["status"] = body["status"]
                logs.append(("Status Changed", f"{existing['status']} → {body['status']}"))

            if "priority" in body and body["priority"] in VALID_PRIORITIES and body["priority"] != existing["priority"]:
                updates["priority"] = body["priority"]
                logs.append(("Priority Updated", f"{existing['priority']} → {body['priority']}"))

            if "admin_notes" in body and str(body["admin_notes"] or "") != (existing["admin_notes"] or ""):
                updates["admin_notes"] = str(body["admin_notes"] or "")
                logs.append(("Note Saved", updates["admin_notes"][:120]))

            if "follow_up_date" in body and str(body["follow_up_date"] or "") != (existing["follow_up_date"] or ""):
                updates["follow_up_date"] = str(body["follow_up_date"] or "")
                detail = f"Follow-up set to {updates['follow_up_date']}" if updates["follow_up_date"] else "Follow-up cleared"
                logs.append(("Follow-Up Updated", detail))

            if updates:
                updates["updated_at"] = now
                set_sql = ", ".join(f"{k} = ?" for k in updates.keys())
                conn.execute(f"UPDATE leads SET {set_sql} WHERE id = ?", (*updates.values(), lead_id))
                for action, detail in logs:
                    conn.execute(
                        "INSERT INTO lead_activities (lead_id, action, detail, created_at) VALUES (?, ?, ?, ?)",
                        (lead_id, action, detail, now),
                    )

            row = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
            activities = conn.execute(
                "SELECT * FROM lead_activities WHERE lead_id = ? ORDER BY created_at DESC",
                (lead_id,),
            ).fetchall()
        self.send_json({"ok": True, "lead": serialize_lead(row), "activities": [dict(a) for a in activities]})

    def handle_admin_delete_lead(self, lead_id: int) -> None:
        if not self.require_admin():
            return
        with get_db() as conn:
            cur = conn.execute("DELETE FROM leads WHERE id = ?", (lead_id,))
            if cur.rowcount == 0:
                return self.send_json({"error": "Lead not found"}, status=404)
        self.send_json({"ok": True})

    def handle_admin_export_csv(self, qs: dict) -> None:
        if not self.require_admin():
            return
        where, params = self._build_lead_filters(qs)
        with get_db() as conn:
            rows = conn.execute(f"SELECT * FROM leads {where} ORDER BY created_at DESC", params).fetchall()

        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "Quote ID", "Status", "Priority", "Stage", "Source", "Created At",
            "Name", "Phone", "Email", "City", "WhatsApp Opt-In",
            "BHK / Project", "Sq.ft", "Package", "Home Rooms Cost", "Kitchen Cost",
            "Wardrobe Cost", "Estimate Range", "Est. Value (INR)",
            "Wardrobe Count", "Height", "Type", "Finish", "Core Material", "Other Selections", "Sent by Customer At",
            "Follow-Up Date", "Client Notes", "Internal Admin Notes",
        ])
        for r in rows:
            writer.writerow([
                r["quote_id"], r["status"], r["priority"], r["stage"], r["source"], r["created_at"],
                r["name"], r["phone"], r["email"], r["city"], "Yes" if r["whatsapp_opt_in"] else "No",
                r["bhk_label"], r["size_sqft"], r["package_name"], r["home_rooms_cost"], r["kitchen_cost"],
                r["wardrobe_cost"], r["estimate_range"], r["estimated_value"],
                r["wardrobe_count"], r["wardrobe_height"], r["wardrobe_type"], r["finish_label"], r["core_label"],
                "; ".join(f"{k}: {v}" for k, v in clean_specs(db.as_json_value(r["specs_json"], []))), r["submitted_at"],
                r["follow_up_date"], r["notes"], r["admin_notes"],
            ])

        raw = buf.getvalue().encode("utf-8-sig")
        self.send_response(200)
        self.send_header("Content-Type", "text/csv; charset=utf-8")
        self.send_header("Content-Disposition", f'attachment; filename="AAYREK-Leads-{datetime.now().strftime("%Y-%m-%d")}.csv"')
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    # -----------------------------------------------------------------------
    # Admin Homepage Hero Slides CRUD & Quality Image Uploads
    # -----------------------------------------------------------------------

    def handle_admin_list_slides(self) -> None:
        if not self.require_admin():
            return
        with get_db() as conn:
            rows = conn.execute("SELECT * FROM hero_slides ORDER BY sort_order ASC, id DESC").fetchall()
        self.send_json({"slides": [serialize_slide(r, idx) for idx, r in enumerate(rows)]})

    def _save_uploaded_image(self, file_info: dict, title: str) -> str:
        ext = detect_image_extension(file_info["data"], file_info["filename"])
        if not ext:
            raise ValueError("Unsupported image format. Please upload a JPG, PNG, WebP, or AVIF image.")
        fname = f"{datetime.now().strftime('%Y%m%d-%H%M%S')}-{safe_slug(title)}-{secrets.token_hex(3)}{ext}"
        if db.USE_POSTGRES:
            # Hosts clear their disk on every deploy, so photos are kept in the database
            with get_db() as conn:
                conn.execute("INSERT INTO hero_images (name, data) VALUES (?, ?)", (fname, file_info["data"]))
        else:
            UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
            (UPLOAD_DIR / fname).write_bytes(file_info["data"])
        return f"uploads/hero/{fname}"

    def serve_stored_photo(self, name: str) -> bool:
        """Send a photo kept in the database with ETag / 304 caching. False if missing."""
        if not db.USE_POSTGRES:
            return False
        etag = f'"{hashlib.sha256(name.encode("utf-8")).hexdigest()[:24]}"'
        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
            self.end_headers()
            return True
        with get_db() as conn:
            row = conn.execute("SELECT data FROM hero_images WHERE name = ?", (name,)).fetchone()
        if not row:
            return False
        payload = bytes(row["data"])
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(name)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("ETag", etag)
        self.send_header("Cache-Control", "public, max-age=31536000, immutable")  # each upload gets a new name
        self.end_headers()
        self.wfile.write(payload)
        return True

    def _delete_uploaded_photo(self, image_url: str) -> None:
        if not (image_url or "").startswith("uploads/hero/"):
            return
        if db.USE_POSTGRES:
            with get_db() as conn:
                conn.execute("DELETE FROM hero_images WHERE name = ?", (image_url.rsplit("/", 1)[1],))
        target = (BASE_DIR / image_url).resolve()
        if target.parent == UPLOAD_DIR.resolve() and target.exists():
            try:
                target.unlink()
            except OSError:
                pass

    def handle_admin_create_slide(self) -> None:
        if not self.require_admin():
            return
        ctype = self.headers.get("Content-Type") or ""
        try:
            body = self.read_body(MAX_UPLOAD_BYTES)
            if "multipart/form-data" in ctype:
                fields, files = parse_multipart(ctype, body)
            else:
                fields = json.loads(body.decode("utf-8")) if body else {}
                files = {}
        except Exception as exc:
            return self.send_json({"error": f"Upload failed: {exc}"}, status=400)

        title = str(fields.get("title") or "").strip()
        if not title:
            return self.send_json({"error": "Please enter a slide title."}, status=400)
        meta = str(fields.get("meta") or "").strip()
        alt_text = str(fields.get("alt_text") or title).strip()
        is_active = db.db_bool(str(fields.get("is_active", "1")).lower() in ("1", "true", "yes", "on"))

        if "image" in files and files["image"]["data"]:
            try:
                image_url = self._save_uploaded_image(files["image"], title)
            except ValueError as exc:
                return self.send_json({"error": str(exc)}, status=400)
        else:
            image_url = str(fields.get("image_url") or "").strip()
            if not image_url:
                return self.send_json({"error": "Please select a high-quality image file to upload."}, status=400)

        now = utc_now_iso()
        with get_db() as conn:
            # Place new uploads at the start (sort_order = 0) so the owner's latest daily photo shines first!
            if str(fields.get("position", "first")) == "first":
                conn.execute("UPDATE hero_slides SET sort_order = sort_order + 1")
                sort_order = 0
            else:
                mx = conn.execute("SELECT COALESCE(MAX(sort_order), -1) AS m FROM hero_slides").fetchone()["m"]
                sort_order = mx + 1

            cur = conn.execute(
                """
                INSERT INTO hero_slides (title, meta, alt_text, image_url, is_active, sort_order, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (title, meta, alt_text, image_url, is_active, sort_order, now, now),
            )
            row = conn.execute("SELECT * FROM hero_slides WHERE id = ?", (cur.lastrowid,)).fetchone()
        invalidate_hero_cache()
        self.send_json({"ok": True, "slide": serialize_slide(row, 0)}, status=201)

    def handle_admin_update_slide(self, slide_id: int) -> None:
        if not self.require_admin():
            return
        ctype = self.headers.get("Content-Type") or ""
        try:
            body = self.read_body(MAX_UPLOAD_BYTES)
            if "multipart/form-data" in ctype:
                fields, files = parse_multipart(ctype, body)
            else:
                fields = json.loads(body.decode("utf-8")) if body else {}
                files = {}
        except Exception as exc:
            return self.send_json({"error": f"Update failed: {exc}"}, status=400)

        with get_db() as conn:
            existing = conn.execute("SELECT * FROM hero_slides WHERE id = ?", (slide_id,)).fetchone()
            if not existing:
                return self.send_json({"error": "Slide not found"}, status=404)

            title = str(fields.get("title", existing["title"])).strip() or existing["title"]
            meta = str(fields.get("meta", existing["meta"])).strip()
            alt_text = str(fields.get("alt_text", existing["alt_text"])).strip()
            if "is_active" in fields:
                raw_active = fields["is_active"]
                is_active = db.db_bool(raw_active is True or str(raw_active).lower() in ("1", "true", "yes", "on"))
            else:
                is_active = db.db_bool(existing["is_active"])

            image_url = existing["image_url"]
            old_url_to_remove = None
            if "image" in files and files["image"]["data"]:
                try:
                    image_url = self._save_uploaded_image(files["image"], title)
                    old_url_to_remove = existing["image_url"]
                except ValueError as exc:
                    return self.send_json({"error": str(exc)}, status=400)

            now = utc_now_iso()
            conn.execute(
                """
                UPDATE hero_slides
                SET title = ?, meta = ?, alt_text = ?, image_url = ?, is_active = ?, updated_at = ?
                WHERE id = ?
                """,
                (title, meta, alt_text, image_url, is_active, now, slide_id),
            )
            row = conn.execute("SELECT * FROM hero_slides WHERE id = ?", (slide_id,)).fetchone()

        if old_url_to_remove:
            self._delete_uploaded_photo(old_url_to_remove)

        invalidate_hero_cache()
        self.send_json({"ok": True, "slide": serialize_slide(row, 0)})

    def handle_admin_reorder_slides(self) -> None:
        if not self.require_admin():
            return
        try:
            body = self.read_json()
        except Exception:
            return self.send_json({"error": "Invalid JSON"}, status=400)
        order = body.get("order")
        if not isinstance(order, list):
            return self.send_json({"error": "order must be an array of slide IDs"}, status=400)
        now = utc_now_iso()
        with get_db() as conn:
            for idx, slide_id in enumerate(order):
                conn.execute("UPDATE hero_slides SET sort_order = ?, updated_at = ? WHERE id = ?", (idx, now, int(slide_id)))
            rows = conn.execute("SELECT * FROM hero_slides ORDER BY sort_order ASC, id DESC").fetchall()
        invalidate_hero_cache()
        self.send_json({"ok": True, "slides": [serialize_slide(r, idx) for idx, r in enumerate(rows)]})

    # -----------------------------------------------------------------------
    # Public & Admin Pricing Configuration
    # -----------------------------------------------------------------------

    def _load_pricing_row(self) -> tuple[dict, str, str]:
        with get_db() as conn:
            row = conn.execute("SELECT config_json, updated_by, updated_at FROM pricing_config WHERE id = ?", ("default",)).fetchone()
        if not row:
            return clean_pricing(DEFAULT_PRICING), "default", ""
        parsed = db.as_json_value(row["config_json"], DEFAULT_PRICING)
        return clean_pricing(parsed), str(row["updated_by"] or "admin"), db.as_iso_str(row["updated_at"])

    def handle_public_pricing(self) -> None:
        # Every worker must see committed edits when a new calculator opens.
        pricing, _, updated_at = self._load_pricing_row()
        self.send_json({"pricing": pricing, "updated_at": updated_at},
                       extra_headers={"Cache-Control": "no-store"})

    def handle_admin_get_pricing(self) -> None:
        if not self.require_admin():
            return
        pricing, updated_by, updated_at = self._load_pricing_row()
        self.send_json({
            "pricing": pricing,
            "defaults": DEFAULT_PRICING,
            "updated_by": updated_by,
            "updated_at": updated_at,
        })

    def handle_admin_save_pricing(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        try:
            body = self.read_json()
        except Exception:
            return self.send_json({"error": "Invalid JSON"}, status=400)
        raw_cfg = body.get("pricing") if isinstance(body.get("pricing"), dict) else body
        pricing = clean_pricing(raw_cfg)
        now = utc_now_iso()
        updated_by = str(admin.get("username") or "admin")
        payload_json = json.dumps(pricing)
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO pricing_config (id, config_json, updated_by, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    config_json = excluded.config_json,
                    updated_by = excluded.updated_by,
                    updated_at = excluded.updated_at
                """,
                ("default", payload_json, updated_by, now),
            )
        self.send_json({
            "ok": True,
            "pricing": pricing,
            "defaults": DEFAULT_PRICING,
            "updated_by": updated_by,
            "updated_at": now,
        })

    def handle_admin_reset_pricing(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        pricing = clean_pricing(DEFAULT_PRICING)
        now = utc_now_iso()
        updated_by = str(admin.get("username") or "admin")
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO pricing_config (id, config_json, updated_by, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    config_json = excluded.config_json,
                    updated_by = excluded.updated_by,
                    updated_at = excluded.updated_at
                """,
                ("default", json.dumps(pricing), updated_by, now),
            )
        self.send_json({
            "ok": True,
            "pricing": pricing,
            "defaults": DEFAULT_PRICING,
            "updated_by": updated_by,
            "updated_at": now,
        })

    def handle_admin_delete_slide(self, slide_id: int) -> None:
        if not self.require_admin():
            return
        with get_db() as conn:
            row = conn.execute("SELECT image_url FROM hero_slides WHERE id = ?", (slide_id,)).fetchone()
            if not row:
                return self.send_json({"error": "Slide not found"}, status=404)
            conn.execute("DELETE FROM hero_slides WHERE id = ?", (slide_id,))
        self._delete_uploaded_photo(row["image_url"])
        invalidate_hero_cache()
        self.send_json({"ok": True})


def main() -> None:
    init_db()

    server = ThreadingHTTPServer((HOST, PORT), AayrekHandler)
    print("=" * 60)
    print("  AAYREK Interiors — Server Running")
    print(f"  Database:     {db.BACKEND_NAME}")
    print(f"  Website:      http://{HOST}:{PORT}/")
    print(f"  Calculator:   http://{HOST}:{PORT}/calculator.html")
    print(f"  Admin Panel:  http://{HOST}:{PORT}/admin")
    print("=" * 60)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
