"""
AAYREK Interiors — runs server.py on Vercel.

vercel.json sends /api/... and /uploads/... here; Vercel serves every other file itself.
Needs DATABASE_URL in the Vercel project's environment variables. The tables are created
the first time `python server.py` starts with that same DATABASE_URL.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import db  # noqa: E402
from server import AayrekHandler  # noqa: E402

if not db.USE_POSTGRES:
    # Without this, leads would go to a temporary file and be lost
    raise RuntimeError("Add DATABASE_URL to the Vercel project's environment variables, then deploy again.")


class handler(AayrekHandler):
    pass
