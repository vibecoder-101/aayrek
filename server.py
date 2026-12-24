#!/usr/bin/env python3
"""
AAYREK Interiors — Production-Ready Backend & Admin API Server
Zero external dependencies (Python 3 stdlib + SQLite 3).

Usage:
    python server.py
    # Opens on http://localhost:8000 (Admin Panel at http://localhost:8000/admin)

Environment variables (optional):
    PORT            Default: 8000
    HOST            Default: 127.0.0.1
    ADMIN_USER      Default: admin
    ADMIN_PASSWORD  Default: aayrek2026
"""

import csv
import hashlib
import hmac
import io
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import sys
import urllib.parse
from datetime import datetime, timedelta, timezone
from http import cookies
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "aayrek.db"
UPLOAD_DIR = BASE_DIR / "uploads" / "hero"
ADMIN_DIR = BASE_DIR / "admin"

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8000"))
DEFAULT_ADMIN_USER = os.environ.get("ADMIN_USER", "admin")
DEFAULT_ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "aayrek2026")
SESSION_COOKIE = "aayrek_admin_session"
SESSION_TTL_HOURS = 72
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


def parse_estimated_value(record: dict) -> float:
    """Derive a numeric INR value for pipeline KPIs & sorting."""
    home_rooms = float(record.get("homeRoomsCost") or record.get("home_rooms_cost") or 0)
    kitchen = float(record.get("kitchenCost") or record.get("kitchen_cost") or 0)
    wardrobe = float(record.get("wardrobeCost") or record.get("wardrobe_cost") or 0)
    total = home_rooms + kitchen + wardrobe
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


def clean_specs(raw) -> list[list[str]]:
    """Keep customer selections as short [label, value] text pairs, e.g. ["Handles", "Profile"]."""
    specs = []
    for item in raw if isinstance(raw, list) else []:
        if isinstance(item, (list, tuple)) and len(item) == 2:
            label, value = (str(x or "").strip() for x in item)
            if label and value:
                specs.append([label[:60], value[:300]])
    return specs[:20]


def safe_slug(text: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "-", (text or "slide").lower()).strip("-")
    return cleaned[:40] or "slide"


# ---------------------------------------------------------------------------
# Database Initialization & Queries
# ---------------------------------------------------------------------------

def get_db() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    with get_db() as conn:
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
                        slide["is_active"],
                        first_order + slide["sort_order"],
                        now,
                        now,
                    ),
                )


def serialize_lead(row: sqlite3.Row) -> dict:
    d = dict(row)
    try:
        d["rooms"] = json.loads(d.get("rooms_json") or "{}")
    except json.JSONDecodeError:
        d["rooms"] = {}
    try:
        d["specs"] = json.loads(d.pop("specs_json", None) or "[]")
    except json.JSONDecodeError:
        d["specs"] = []
    d["whatsapp_opt_in"] = bool(d.get("whatsapp_opt_in"))
    return d


def serialize_slide(row: sqlite3.Row, index: int = 0) -> dict:
    d = dict(row)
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


# ---------------------------------------------------------------------------
# HTTP Request Handler
# ---------------------------------------------------------------------------

class AayrekHandler(SimpleHTTPRequestHandler):
    server_version = "AAYREK/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, format: str, *args):
        ts = datetime.now().strftime("%H:%M:%S")
        sys.stdout.write(f"[{ts}] {self.address_string()} — {format % args}\n")

    # ---- Response helpers ----

    def send_json(self, payload: dict | list, status: int = 200, extra_headers: dict | None = None) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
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
        return data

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
            or norm.startswith("/assets/document")
            or norm.startswith("/__pycache__")
            or norm.rstrip(". ").endswith((".py", ".pyc", ".md"))
            or norm.startswith("/.git")
            or norm.endswith(".db")
            or norm.endswith(".db-wal")
            or norm.endswith(".db-shm")
        )

    # ---- HTTP Verb Routers ----

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if self.is_private_path(path):
            self.send_json({"error": "Forbidden"}, status=403)
            return

        # API routes
        if path == "/api/health":
            return self.send_json({"ok": True, "time": utc_now_iso()})
        if path == "/api/hero-slides":
            return self.handle_public_hero_slides()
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

        # Admin SPA route
        if path in ("/admin", "/admin/"):
            self.path = "/admin/index.html"
            return super().do_GET()

        # Serve uploaded hero images with long cache header
        if path.startswith("/uploads/"):
            return super().do_GET()

        return super().do_GET()

    def do_HEAD(self) -> None:
        if self.is_private_path(urllib.parse.urlparse(self.path).path):
            self.send_json({"error": "Forbidden"}, status=403)
            return
        super().do_HEAD()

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

        self.send_json({"error": "Not found"}, status=404)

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
        with get_db() as conn:
            rows = conn.execute(
                "SELECT * FROM hero_slides WHERE is_active = 1 ORDER BY sort_order ASC, id DESC"
            ).fetchall()
        slides = [serialize_slide(r, idx) for idx, r in enumerate(rows)]
        # Map to frontend keys as well for convenience
        for s in slides:
            s["image"] = s["image_url"]
            s["alt"] = s["alt_text"] or s["title"]
        self.send_json({"slides": slides})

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
        quote_id = str(body.get("quoteId") or body.get("quote_id") or "").strip()
        if not quote_id:
            prefix = "BRF" if source == "commission_brief" else "AAY"
            quote_id = f"{prefix}-{secrets.token_hex(4).upper()}"

        rooms = body.get("rooms")
        if not isinstance(rooms, dict):
            rooms = {}
        rooms_json = json.dumps(rooms)

        email = str(body.get("email") or "").strip()
        city = str(body.get("city") or body.get("locality") or "Hyderabad").strip() or "Hyderabad"
        whatsapp_opt_in = 1 if body.get("whatsappOptIn", True) else 0
        bhk_label = str(body.get("bhkLabel") or body.get("projectType") or "").strip()
        package_name = str(body.get("packageName") or "").strip()
        package_price_mark = str(body.get("packagePriceMark") or "").strip()
        try:
            size_sqft = int(body.get("sizeSqft") or 0)
            home_rooms_cost = float(body.get("homeRoomsCost") or 0)
            kitchen_cost = float(body.get("kitchenCost") or 0)
            wardrobe_cost = float(body.get("wardrobeCost") or 0)
            wardrobe_count = int(body.get("wardrobeCount") or 0)
        except (TypeError, ValueError):
            return self.send_json({"error": "Costs, area and counts must be numbers."}, status=400)
        home_estimate_range = str(body.get("homeEstimateRange") or "").strip()
        estimate_range = str(body.get("estimateRange") or home_estimate_range or body.get("budget") or "").strip()
        estimated_value = parse_estimated_value(body)
        wardrobe_height = str(body.get("wardrobeHeight") or "").strip()
        wardrobe_type = str(body.get("wardrobeType") or "").strip()
        finish_label = str(body.get("finishLabel") or "").strip()
        core_label = str(body.get("coreLabel") or "").strip()
        specs_json = json.dumps(clean_specs(body.get("specs")), ensure_ascii=False)
        submitted = body.get("submitted") is True
        notes = str(body.get("notes") or body.get("note") or "").strip()
        if source == "commission_brief":
            timeline = str(body.get("timeline") or "").strip()
            channel = str(body.get("channel") or "").strip()
            extra = " · ".join(x for x in [f"Timeline: {timeline}" if timeline else "", f"Via: {channel}" if channel else ""] if x)
            if extra:
                notes = f"{extra}\n{notes}".strip() if notes else extra

        # Smart priority suggestion based on estimated value / stage
        priority = "High" if (submitted or stage == "COMPLETE" or estimated_value >= 1_500_000) else "Medium"

        with get_db() as conn:
            existing = conn.execute("SELECT id, stage, submitted_at FROM leads WHERE quote_id = ?", (quote_id,)).fetchone()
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
                if existing["stage"] != stage and stage == "COMPLETE":
                    conn.execute(
                        "INSERT INTO lead_activities (lead_id, action, detail, created_at) VALUES (?, ?, ?, ?)",
                        (lead_id, "Wardrobes Added", f"{wardrobe_count} wardrobe(s) added to the quote. Range: {estimate_range}", now),
                    )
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
                        quote_id, source, stage, priority,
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
                label = {"commission_brief": "Website Enquiry", "furniture": "Custom Furniture page"}.get(source, "Quote Calculator")
                conn.execute(
                    "INSERT INTO lead_activities (lead_id, action, detail, created_at) VALUES (?, ?, ?, ?)",
                    (lead_id, "Lead Captured", f"New lead saved from {label} ({bhk_label or 'Inquiry'} · {estimate_range or 'TBD'})", now),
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
                        "Details Sent by Customer" if first_time else "Customer Sent Updated Details",
                        f"{bhk_label or 'Inquiry'} · {estimate_range or 'TBD'}",
                        now,
                    ),
                )

        self.send_json({"ok": True, "quote_id": quote_id}, status=201)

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

            token = secrets.token_urlsafe(32)
            now = utc_now_iso()
            expires = (datetime.now(timezone.utc) + timedelta(hours=SESSION_TTL_HOURS)).isoformat(timespec="seconds")
            conn.execute(
                "INSERT INTO sessions (token, admin_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
                (token, admin["id"], expires, now),
            )

        cookie_val = f"{SESSION_COOKIE}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={SESSION_TTL_HOURS * 3600}"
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
        cookie_val = f"{SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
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
        if len(new_pw) < 6:
            return self.send_json({"error": "New password must be at least 6 characters."}, status=400)

        with get_db() as conn:
            row = conn.execute("SELECT password_hash FROM admins WHERE id = ?", (admin["id"],)).fetchone()
            if not row or not verify_password(current_pw, row["password_hash"]):
                return self.send_json({"error": "Current password is incorrect."}, status=400)
            conn.execute("UPDATE admins SET password_hash = ? WHERE id = ?", (hash_password(new_pw), admin["id"]))
        self.send_json({"ok": True})

    # -----------------------------------------------------------------------
    # Admin Dashboard Stats
    # -----------------------------------------------------------------------

    def handle_admin_stats(self) -> None:
        if not self.require_admin():
            return
        today_prefix = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        with get_db() as conn:
            total = conn.execute("SELECT COUNT(*) AS c FROM leads").fetchone()["c"]
            new_count = conn.execute("SELECT COUNT(*) AS c FROM leads WHERE status = 'New'").fetchone()["c"]
            today_count = conn.execute("SELECT COUNT(*) AS c FROM leads WHERE created_at LIKE ?", (f"{today_prefix}%",)).fetchone()["c"]
            complete_count = conn.execute("SELECT COUNT(*) AS c FROM leads WHERE stage = 'COMPLETE'").fetchone()["c"]
            won_count = conn.execute("SELECT COUNT(*) AS c FROM leads WHERE status = 'Won'").fetchone()["c"]
            pipeline_value = conn.execute(
                "SELECT COALESCE(SUM(estimated_value), 0) AS v FROM leads WHERE status != 'Lost'"
            ).fetchone()["v"]
            won_value = conn.execute(
                "SELECT COALESCE(SUM(estimated_value), 0) AS v FROM leads WHERE status = 'Won'"
            ).fetchone()["v"]
            active_slides = conn.execute("SELECT COUNT(*) AS c FROM hero_slides WHERE is_active = 1").fetchone()["c"]
            total_slides = conn.execute("SELECT COUNT(*) AS c FROM hero_slides").fetchone()["c"]

            status_rows = conn.execute("SELECT status, COUNT(*) AS count FROM leads GROUP BY status").fetchall()
            status_map = {s: 0 for s in VALID_STATUSES}
            for r in status_rows:
                status_map[r["status"]] = r["count"]

            city_rows = conn.execute(
                "SELECT city, COUNT(*) AS count FROM leads GROUP BY city ORDER BY count DESC LIMIT 6"
            ).fetchall()
            package_rows = conn.execute(
                "SELECT COALESCE(NULLIF(package_name, ''), 'Brief / Custom') AS name, COUNT(*) AS count FROM leads GROUP BY name ORDER BY count DESC"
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
                    "total_leads": total,
                    "new_leads": new_count,
                    "today_leads": today_count,
                    "complete_quotes": complete_count,
                    "won_leads": won_count,
                    "pipeline_value": round(float(pipeline_value or 0), 2),
                    "won_value": round(float(won_value or 0), 2),
                    "active_slides": active_slides,
                    "total_slides": total_slides,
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
            clauses.append(
                "(name LIKE ? OR phone LIKE ? OR email LIKE ? OR quote_id LIKE ? OR city LIKE ? OR package_name LIKE ? OR bhk_label LIKE ?)"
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
        quote_id = f"MAN-{secrets.token_hex(4).upper()}"
        status = str(body.get("status") or "New")
        if status not in VALID_STATUSES:
            status = "New"
        priority = str(body.get("priority") or "Medium")
        if priority not in VALID_PRIORITIES:
            priority = "Medium"
        estimate_range = str(body.get("estimate_range") or "").strip()
        estimated_value = float(body.get("estimated_value") or 0) or parse_estimated_value({"estimateRange": estimate_range})

        with get_db() as conn:
            cur = conn.execute(
                """
                INSERT INTO leads (
                    quote_id, source, stage, status, priority,
                    name, phone, email, city, whatsapp_opt_in,
                    bhk_label, package_name, estimate_range, estimated_value,
                    notes, admin_notes, follow_up_date, created_at, updated_at
                ) VALUES (?, 'manual', 'MANUAL', ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    quote_id,
                    status,
                    priority,
                    name,
                    phone,
                    str(body.get("email") or "").strip(),
                    str(body.get("city") or "Hyderabad").strip(),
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
                "; ".join(f"{k}: {v}" for k, v in clean_specs(json.loads(r["specs_json"] or "[]"))), r["submitted_at"],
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
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        fname = f"{datetime.now().strftime('%Y%m%d-%H%M%S')}-{safe_slug(title)}-{secrets.token_hex(3)}{ext}"
        dest = UPLOAD_DIR / fname
        dest.write_bytes(file_info["data"])
        return f"uploads/hero/{fname}"

    def _delete_uploaded_file_if_local(self, image_url: str) -> None:
        if image_url and image_url.startswith("uploads/hero/"):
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
        is_active = 1 if str(fields.get("is_active", "1")).lower() in ("1", "true", "yes", "on") else 0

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
                is_active = 1 if (raw_active is True or str(raw_active).lower() in ("1", "true", "yes", "on")) else 0
            else:
                is_active = existing["is_active"]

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
            self._delete_uploaded_file_if_local(old_url_to_remove)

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
        self.send_json({"ok": True, "slides": [serialize_slide(r, idx) for idx, r in enumerate(rows)]})

    def handle_admin_delete_slide(self, slide_id: int) -> None:
        if not self.require_admin():
            return
        with get_db() as conn:
            row = conn.execute("SELECT image_url FROM hero_slides WHERE id = ?", (slide_id,)).fetchone()
            if not row:
                return self.send_json({"error": "Slide not found"}, status=404)
            conn.execute("DELETE FROM hero_slides WHERE id = ?", (slide_id,))
        self._delete_uploaded_file_if_local(row["image_url"])
        self.send_json({"ok": True})


def main() -> None:
    mimetypes.add_type("image/webp", ".webp")
    mimetypes.add_type("image/avif", ".avif")
    init_db()

    server = ThreadingHTTPServer((HOST, PORT), AayrekHandler)
    print("=" * 60)
    print("  AAYREK Interiors — Server Running")
    print(f"  Website:      http://{HOST}:{PORT}/")
    print(f"  Calculator:   http://{HOST}:{PORT}/calculator.html")
    print(f"  Admin Panel:  http://{HOST}:{PORT}/admin")
    print(f"  Default Login: {DEFAULT_ADMIN_USER} / {DEFAULT_ADMIN_PASSWORD}")
    print("=" * 60)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
