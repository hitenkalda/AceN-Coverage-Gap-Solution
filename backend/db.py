"""SQLite access for the CoverIQ backend.

Single-file zero-ops store (TRD §2). The DB is produced by
`data/generate_data.py`; here we just open connections against it.
"""
from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager

# backend/db.py -> ../data/coveriq.db
_HERE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get(
    "COVERIQ_DB",
    os.path.normpath(os.path.join(_HERE, "..", "data", "coveriq.db")),
)


def get_conn() -> sqlite3.Connection:
    """Open a connection with Row access and FK enforcement on."""
    if not os.path.exists(DB_PATH):
        raise RuntimeError(
            f"Database not found at {DB_PATH}. Run: python data/generate_data.py"
        )
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    return con


@contextmanager
def conn_ctx():
    con = get_conn()
    try:
        yield con
        con.commit()
    finally:
        con.close()


def rows_to_dicts(rows) -> list[dict]:
    return [dict(r) for r in rows]
