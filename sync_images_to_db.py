#!/usr/bin/env python3
"""
Upload all site images under assets/images/ into Supabase Postgres (site_images)
and keep hero_images synced cleanly. Idempotent: skips unchanged files by SHA-256.

Usage:
    python sync_images_to_db.py
"""

from __future__ import annotations

import hashlib
import mimetypes
from pathlib import Path

import db

BASE_DIR = Path(__file__).resolve().parent
IMAGES_DIR = BASE_DIR / "assets" / "images"
EXTS = {".jpg", ".jpeg", ".png", ".webp", ".avif"}


def main() -> None:
    if not db.USE_POSTGRES:
        raise SystemExit("DATABASE_URL is not set to Postgres. Check your .env file.")

    mimetypes.add_type("image/webp", ".webp")
    mimetypes.add_type("image/avif", ".avif")

    files = sorted(p for p in IMAGES_DIR.rglob("*") if p.is_file() and p.suffix.lower() in EXTS)
    if not files:
        print("No images found under assets/images/")
        return

    with db.get_connection() as conn:
        db.apply_postgres_schema(conn)
        existing = {
            r["path"]: r["sha256"]
            for r in conn.execute("SELECT path, sha256 FROM site_images").fetchall()
        }

        uploaded = 0
        skipped = 0
        total_bytes = 0

        for f in files:
            rel_path = f.relative_to(BASE_DIR).as_posix()
            parts = f.relative_to(IMAGES_DIR).parts
            category = parts[0] if len(parts) > 1 else "general"
            data = f.read_bytes()
            total_bytes += len(data)
            sha = hashlib.sha256(data).hexdigest()

            if existing.get(rel_path) == sha:
                skipped += 1
                continue

            ctype = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
            conn.execute(
                """
                INSERT INTO site_images (path, category, content_type, size_bytes, sha256, data, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, NOW())
                ON CONFLICT (path) DO UPDATE SET
                    category = EXCLUDED.category,
                    content_type = EXCLUDED.content_type,
                    size_bytes = EXCLUDED.size_bytes,
                    sha256 = EXCLUDED.sha256,
                    data = EXCLUDED.data,
                    updated_at = NOW()
                """,
                (rel_path, category, ctype, len(data), sha, data),
            )
            uploaded += 1
            print(f"  + {rel_path} ({len(data) / 1024:.1f} KB)")

        cnt = conn.execute("SELECT COUNT(*) AS c, COALESCE(SUM(size_bytes), 0) AS b FROM site_images").fetchone()
        print(
            f"\nDone: uploaded={uploaded}, skipped={skipped}, "
            f"db_rows={cnt['c']}, total_mb={cnt['b'] / (1024 * 1024):.2f} MB"
        )


if __name__ == "__main__":
    main()
