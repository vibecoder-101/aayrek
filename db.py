#!/usr/bin/env python3
"""
AAYREK Interiors — Database Adapter (Supabase Postgres + SQLite fallback)

Uses Supabase Postgres whenever DATABASE_URL is set (via environment or .env),
and falls back to local SQLite (data/aayrek.db) otherwise.
"""

from __future__ import annotations

import json
import os
import re
import sqlite3
import threading
import time
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any, Iterable

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
SQLITE_PATH = DATA_DIR / "aayrek.db"
PG_SCHEMA_PATH = BASE_DIR / "supabase" / "schema.sql"


def load_dotenv(path: Path = BASE_DIR / ".env") -> None:
    """Minimal .env loader (no extra dependency). Never overrides existing env vars."""
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


load_dotenv()

DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()
USE_POSTGRES = DATABASE_URL.startswith(("postgres://", "postgresql://"))
if DATABASE_URL and not USE_POSTGRES:
    # Stop here: carrying on would quietly save leads to a local file instead
    raise RuntimeError("DATABASE_URL must start with postgresql://")
BACKEND_NAME = "Supabase Postgres" if USE_POSTGRES else f"SQLite ({SQLITE_PATH.name})"

if USE_POSTGRES:
    try:
        import psycopg
        from psycopg.rows import dict_row
    except ImportError as exc:
        raise RuntimeError(
            "DATABASE_URL is set to Postgres, but 'psycopg' is not installed. "
            "Install it with: pip install -r requirements.txt  (or run via uv)"
        ) from exc
    IntegrityError = psycopg.IntegrityError
else:
    IntegrityError = sqlite3.IntegrityError


def _ensure_sslmode(url: str) -> str:
    if "sslmode=" in url:
        return url
    sep = "&" if "?" in url else "?"
    return f"{url}{sep}sslmode=require"


def normalize_row(row: Any) -> dict[str, Any]:
    """Convert a SQLite Row or Postgres dict row into plain JSON-safe Python values."""
    out: dict[str, Any] = {}
    for k, v in dict(row).items():
        if isinstance(v, Decimal):
            out[k] = float(v)
        elif isinstance(v, datetime):
            if v.tzinfo is None:
                v = v.replace(tzinfo=timezone.utc)
            out[k] = v.astimezone(timezone.utc).isoformat(timespec="seconds")
        elif isinstance(v, date):
            out[k] = v.isoformat()
        else:
            out[k] = v
    return out


def as_iso_str(val: Any) -> str:
    if isinstance(val, datetime):
        if val.tzinfo is None:
            val = val.replace(tzinfo=timezone.utc)
        return val.astimezone(timezone.utc).isoformat(timespec="seconds")
    return str(val or "")


def as_json_value(raw: Any, fallback: Any) -> Any:
    if isinstance(raw, (dict, list)):
        return raw
    try:
        return json.loads(raw or json.dumps(fallback))
    except (TypeError, ValueError):
        return fallback


def db_bool(val: Any) -> bool | int:
    return bool(val) if USE_POSTGRES else (1 if val else 0)


def like_op() -> str:
    return "ILIKE" if USE_POSTGRES else "LIKE"


def sql_bool(val: bool) -> str:
    if USE_POSTGRES:
        return "TRUE" if val else "FALSE"
    return "1" if val else "0"


class _PgCursorWrapper:
    """Mimics the subset of sqlite3.Cursor used in server.py."""

    def __init__(self, cur, lastrowid: int | None = None):
        self._cur = cur
        self.lastrowid = lastrowid
        self.rowcount = cur.rowcount

    def fetchone(self):
        row = self._cur.fetchone()
        return normalize_row(row) if row is not None else None

    def fetchall(self):
        return [normalize_row(r) for r in self._cur.fetchall()]

    def __iter__(self):
        for r in self._cur:
            yield normalize_row(r)


def _translate_qmarks(sql: str) -> str:
    """Replace ? placeholders with %s outside single-quoted SQL literals."""
    out: list[str] = []
    in_str = False
    i = 0
    n = len(sql)
    while i < n:
        ch = sql[i]
        if ch == "'":
            out.append(ch)
            if in_str and i + 1 < n and sql[i + 1] == "'":
                out.append("'")
                i += 2
                continue
            in_str = not in_str
        elif ch == "?" and not in_str:
            out.append("%s")
        else:
            out.append(ch)
        i += 1
    return "".join(out)


_INSERT_RETURNING_TABLES = re.compile(
    r"^\s*INSERT\s+INTO\s+(leads|lead_activities|hero_slides|admins)\b",
    flags=re.IGNORECASE,
)


class _PgConnWrapper:
    """Context-managed Postgres connection wrapper matching sqlite3.Connection usage."""

    dialect = "postgres"

    def __init__(self, raw_conn):
        self._conn = raw_conn

    def __enter__(self) -> "_PgConnWrapper":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        try:
            if exc_type is None:
                self._conn.commit()
            else:
                self._conn.rollback()
        except BaseException:
            self._conn.close()
            raise
        _put_back(self._conn)

    def execute(self, sql: str, params: Iterable[Any] = ()):
        pg_sql = _translate_qmarks(sql).strip().rstrip(";")
        need_id = bool(_INSERT_RETURNING_TABLES.match(pg_sql)) and "RETURNING" not in pg_sql.upper()
        if need_id:
            pg_sql = f"{pg_sql} RETURNING id"

        cur = self._conn.cursor()
        cur.execute(pg_sql, tuple(params))
        lastrowid = None
        if need_id:
            row = cur.fetchone()
            lastrowid = row["id"] if row else None
        return _PgCursorWrapper(cur, lastrowid=lastrowid)

    def executemany(self, sql: str, seq_of_params: Iterable[Iterable[Any]]):
        pg_sql = _translate_qmarks(sql)
        cur = self._conn.cursor()
        cur.executemany(pg_sql, [tuple(p) for p in seq_of_params])
        return _PgCursorWrapper(cur)

    def executescript(self, script: str) -> None:
        cur = self._conn.cursor()
        cur.execute(script)


# Opening a connection to Supabase takes about a second, so finished ones are kept and reused
_MAX_IDLE = 4
_MAX_IDLE_SECONDS = 120
_idle: list[tuple[float, Any]] = []
_idle_lock = threading.Lock()


def _put_back(conn) -> None:
    with _idle_lock:
        if not conn.closed and len(_idle) < _MAX_IDLE:
            _idle.append((time.monotonic(), conn))
            return
    conn.close()


def _take_idle():
    """A kept connection that still answers, or None."""
    while True:
        with _idle_lock:
            if not _idle:
                return None
            since, conn = _idle.pop()
        age = time.monotonic() - since
        if age < _MAX_IDLE_SECONDS:
            try:
                if age > 2:
                    conn.execute("SELECT 1")
                    conn.rollback()
                return conn
            except psycopg.Error:
                pass
        conn.close()


def get_connection():
    """Return a context-managed database connection (Postgres or SQLite)."""
    if USE_POSTGRES:
        # prepare_threshold=None is required for Supabase Transaction Pooler (port 6543)
        raw = _take_idle() or psycopg.connect(
            _ensure_sslmode(DATABASE_URL),
            row_factory=dict_row,
            prepare_threshold=None,
            connect_timeout=8,
        )
        return _PgConnWrapper(raw)

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(SQLITE_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def apply_postgres_schema(conn: _PgConnWrapper) -> None:
    schema_sql = PG_SCHEMA_PATH.read_text(encoding="utf-8")
    conn.executescript(schema_sql)
