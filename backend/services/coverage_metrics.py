"""Overlap / gap detection and coverage metrics (TRD §4 Step 3 & 5).

All distance is straight-line haversine (PRD assumption 4) — no road network.
These functions are pure-ish: they take an open sqlite3 connection and read.
"""
from __future__ import annotations

import math
import statistics
from datetime import date, datetime
from typing import Optional

EARTH_KM = 6371.0088


def haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in km."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    return 2 * EARTH_KM * math.asin(math.sqrt(a))


# --------------------------------------------------------------------------- #
# "Before" metrics — computed from historical visit_logs
# --------------------------------------------------------------------------- #

def before_overlap_incidents(conn, branch_id: str) -> int:
    """Pincode-days visited by >1 distinct officer (redundant coverage)."""
    row = conn.execute(
        """
        SELECT COUNT(*) FROM (
            SELECT vl.pincode, vl.date
            FROM visit_logs vl
            JOIN officers o ON o.officer_id = vl.officer_id
            WHERE o.branch_id = ?
            GROUP BY vl.pincode, vl.date
            HAVING COUNT(DISTINCT vl.officer_id) > 1
        )
        """,
        (branch_id,),
    ).fetchone()
    return int(row[0])


def before_covered_lead_ids(conn, branch_id: str) -> set[str]:
    """Leads that were actually visited historically (distinct lead_ids in logs
    plus any lead already marked visited)."""
    rows = conn.execute(
        """
        SELECT DISTINCT vl.lead_id
        FROM visit_logs vl JOIN officers o ON o.officer_id = vl.officer_id
        WHERE o.branch_id = ?
        """,
        (branch_id,),
    ).fetchall()
    covered = {r[0] for r in rows}
    vis = conn.execute(
        "SELECT lead_id FROM leads WHERE branch_id = ? AND status = 'visited'",
        (branch_id,),
    ).fetchall()
    covered |= {r[0] for r in vis}
    return covered


def before_gap_pincodes(conn, branch_id: str) -> list[str]:
    """Pincodes that have leads but ZERO visits (dead zones)."""
    rows = conn.execute(
        """
        SELECT DISTINCT l.pincode
        FROM leads l
        WHERE l.branch_id = ?
          AND l.pincode NOT IN (
            SELECT DISTINCT vl.pincode FROM visit_logs vl
            JOIN officers o ON o.officer_id = vl.officer_id
            WHERE o.branch_id = ?
          )
        """,
        (branch_id, branch_id),
    ).fetchall()
    return [r[0] for r in rows]


def before_utilization(conn, branch_id: str) -> tuple[float, float]:
    """(avg, std) of visits-per-active-officer from history."""
    officers = conn.execute(
        "SELECT officer_id FROM officers WHERE branch_id = ? AND status = 'active'",
        (branch_id,),
    ).fetchall()
    counts = []
    for (oid,) in officers:
        n = conn.execute(
            "SELECT COUNT(*) FROM visit_logs WHERE officer_id = ?", (oid,)
        ).fetchone()[0]
        counts.append(n)
    if not counts:
        return 0.0, 0.0
    avg = statistics.fmean(counts)
    std = statistics.pstdev(counts) if len(counts) > 1 else 0.0
    return round(avg, 2), round(std, 2)


# --------------------------------------------------------------------------- #
# "After" metrics — computed from a persisted allocation
# --------------------------------------------------------------------------- #

def after_overlap_incidents(conn, branch_id: str, date_str: str) -> int:
    """AVOIDABLE overlap: pincodes assigned to >1 officer that are small enough to
    have fit a single officer. Dense pincodes whose addressable-lead demand exceeds
    the largest officer's capacity MUST be shared (a coordinated split of disjoint
    leads, not redundant overlap) and are excluded — this is the honest "after"
    counterpart to the uncoordinated historical overlap."""
    max_cap = conn.execute(
        "SELECT MAX(daily_capacity) FROM officers WHERE branch_id = ? AND status='active'",
        (branch_id,),
    ).fetchone()[0] or 0

    # addressable-lead count per pincode (pending/stale — the set we allocate)
    demand = {r[0]: r[1] for r in conn.execute(
        "SELECT pincode, COUNT(*) FROM leads "
        "WHERE branch_id = ? AND status IN ('pending','stale') GROUP BY pincode",
        (branch_id,))}

    split = conn.execute(
        """
        SELECT l.pincode
        FROM allocations a JOIN leads l ON l.lead_id = a.lead_id
        WHERE a.branch_id = ? AND a.date = ?
        GROUP BY l.pincode, a.date
        HAVING COUNT(DISTINCT a.officer_id) > 1
        """,
        (branch_id, date_str),
    ).fetchall()

    return sum(1 for (px,) in split if demand.get(px, 0) <= max_cap)


def after_utilization(conn, branch_id: str, date_str: str) -> tuple[float, float]:
    """(avg, std) of assigned-leads-per-active-officer for the allocation."""
    officers = conn.execute(
        "SELECT officer_id FROM officers WHERE branch_id = ? AND status = 'active'",
        (branch_id,),
    ).fetchall()
    counts = []
    for (oid,) in officers:
        n = conn.execute(
            "SELECT COUNT(*) FROM allocations WHERE officer_id = ? AND date = ?",
            (oid, date_str),
        ).fetchone()[0]
        counts.append(n)
    if not counts:
        return 0.0, 0.0
    avg = statistics.fmean(counts)
    std = statistics.pstdev(counts) if len(counts) > 1 else 0.0
    return round(avg, 2), round(std, 2)


# --------------------------------------------------------------------------- #
# Coverage helpers
# --------------------------------------------------------------------------- #

def total_leads(conn, branch_id: str) -> int:
    return conn.execute(
        "SELECT COUNT(*) FROM leads WHERE branch_id = ?", (branch_id,)
    ).fetchone()[0]


def coverage_tier(pct: float) -> str:
    # PRD thresholds: red <70, amber 70-85, green >85
    if pct < 70:
        return "low"
    if pct <= 85:
        return "medium"
    return "high"


def gap_details(conn, branch_id: str, trailing_days: int, as_of: str) -> list[dict]:
    """Rich gap list for the Gaps & Overlap panel.

    A gap pincode = has leads but no visit within `trailing_days` (or never).
    """
    as_of_d = _parse_date(as_of)
    # last visit date per pincode (from history)
    last_by_px = {}
    for r in conn.execute(
        """
        SELECT vl.pincode, MAX(vl.date) AS last_date
        FROM visit_logs vl JOIN officers o ON o.officer_id = vl.officer_id
        WHERE o.branch_id = ?
        GROUP BY vl.pincode
        """,
        (branch_id,),
    ).fetchall():
        last_by_px[r["pincode"]] = r["last_date"]

    # per-pincode lead stats
    px_rows = conn.execute(
        """
        SELECT pincode, MAX(locality) AS locality, COUNT(*) AS n,
               MAX(priority_score) AS max_pri, AVG(lat) AS clat, AVG(lng) AS clng
        FROM leads WHERE branch_id = ?
        GROUP BY pincode
        """,
        (branch_id,),
    ).fetchall()

    officers = conn.execute(
        "SELECT officer_id, name FROM officers WHERE branch_id = ? AND status='active'",
        (branch_id,),
    ).fetchall()

    gaps = []
    for r in px_rows:
        last = last_by_px.get(r["pincode"])
        days_since: Optional[int] = None
        if last:
            days_since = (as_of_d - _parse_date(last)).days
            if days_since < trailing_days:
                continue  # covered recently → not a gap
        # nearest active officer (by their historical visit centroid ~ branch is fine;
        # we approximate with the officer whose visits are closest to this pincode)
        nearest = _nearest_officer(conn, officers, r["clat"], r["clng"])
        gaps.append({
            "pincode": r["pincode"],
            "locality": r["locality"],
            "lead_count": r["n"],
            "last_visited": last,
            "days_since_visit": days_since,
            "max_priority": round(r["max_pri"], 3),
            "nearest_officer": nearest,
        })
    # most urgent first: never-visited on top, then longest since visit
    gaps.sort(key=lambda g: (g["days_since_visit"] is not None, g["days_since_visit"] or 0),
              reverse=True)
    return gaps


def _nearest_officer(conn, officers, lat, lng) -> Optional[str]:
    best = None
    best_d = float("inf")
    for o in officers:
        row = conn.execute(
            "SELECT AVG(lat), AVG(lng) FROM visit_logs WHERE officer_id = ?",
            (o["officer_id"],),
        ).fetchone()
        if row[0] is None:
            continue
        d = haversine(lat, lng, row[0], row[1])
        if d < best_d:
            best_d, best = d, o["name"]
    return best


def _parse_date(s: str) -> date:
    return datetime.strptime(s, "%Y-%m-%d").date()
