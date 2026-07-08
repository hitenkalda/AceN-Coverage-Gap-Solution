"""Orchestration between the DB and the pure zoning engine.

Loads officers/leads, runs `compute_allocation`, persists rows to the
`allocations` table, and computes the before/after metric bundles.
"""
from __future__ import annotations

from . import coverage_metrics as cm
from .zoning import compute_allocation

# The demo's "today" — matches the as_of date baked into the synthetic data so
# trailing-window gap logic lines up with the generated visit history.
APP_DATE = "2026-07-08"

# leads that still need a visit (addressable set for allocation)
ADDRESSABLE_STATUSES = ("pending", "stale")


# --------------------------------------------------------------------------- #
# Loading
# --------------------------------------------------------------------------- #

def get_branch(conn, branch_id: str) -> dict | None:
    row = conn.execute("SELECT * FROM branches WHERE branch_id = ?", (branch_id,)).fetchone()
    return dict(row) if row else None


def active_officers(conn, branch_id: str) -> list[dict]:
    rows = conn.execute(
        "SELECT officer_id, name, daily_capacity FROM officers "
        "WHERE branch_id = ? AND status = 'active' ORDER BY officer_id",
        (branch_id,),
    ).fetchall()
    return [dict(r) for r in rows]


def addressable_leads(conn, branch_id: str) -> list[dict]:
    qs = ",".join("?" * len(ADDRESSABLE_STATUSES))
    rows = conn.execute(
        f"SELECT lead_id, lat, lng, priority_score, pincode FROM leads "
        f"WHERE branch_id = ? AND status IN ({qs})",
        (branch_id, *ADDRESSABLE_STATUSES),
    ).fetchall()
    return [dict(r) for r in rows]


# --------------------------------------------------------------------------- #
# Generate + persist
# --------------------------------------------------------------------------- #

def generate_and_persist(conn, branch_id: str, date_str: str = APP_DATE) -> dict:
    branch = get_branch(conn, branch_id)
    if branch is None:
        raise KeyError(branch_id)

    officers = active_officers(conn, branch_id)
    leads = addressable_leads(conn, branch_id)
    plan = compute_allocation(
        officers, leads, branch_center=(branch["lat"], branch["lng"])
    )

    # Reset any prior allocation (and dependent visits) for this branch+date.
    conn.execute(
        """DELETE FROM visits WHERE allocation_id IN
           (SELECT allocation_id FROM allocations WHERE branch_id = ? AND date = ?)""",
        (branch_id, date_str),
    )
    conn.execute(
        "DELETE FROM allocations WHERE branch_id = ? AND date = ?", (branch_id, date_str)
    )

    seq = 0
    rows = []
    for off in plan["officers"]:
        for al in off["assigned_leads"]:
            seq += 1
            alloc_id = f"AL-{branch_id[-3:]}-{date_str.replace('-', '')}-{seq:04d}"
            al["allocation_id"] = alloc_id  # attach for the response
            rows.append((
                alloc_id, branch_id, off["officer_id"], al["lead_id"], date_str,
                off["zone_id"], al["rank"], "proposed", 0,
            ))
    conn.executemany(
        "INSERT INTO allocations "
        "(allocation_id, branch_id, officer_id, lead_id, date, zone_id, rank, status, adjusted) "
        "VALUES (?,?,?,?,?,?,?,?,?)",
        rows,
    )
    conn.commit()
    return plan


# --------------------------------------------------------------------------- #
# Metrics
# --------------------------------------------------------------------------- #

def allocation_metrics(conn, branch_id: str, date_str: str = APP_DATE) -> dict:
    total = cm.total_leads(conn, branch_id)
    allocated = conn.execute(
        "SELECT COUNT(DISTINCT lead_id) FROM allocations WHERE branch_id = ? AND date = ?",
        (branch_id, date_str),
    ).fetchone()[0]
    coverage = round(100.0 * allocated / total, 1) if total else 0.0

    # gap zones remaining = pincodes with addressable leads but 0 allocations
    all_px = {r[0] for r in conn.execute(
        "SELECT DISTINCT pincode FROM leads WHERE branch_id = ?", (branch_id,))}
    covered_px = {r[0] for r in conn.execute(
        "SELECT DISTINCT l.pincode FROM allocations a JOIN leads l ON l.lead_id = a.lead_id "
        "WHERE a.branch_id = ? AND a.date = ?", (branch_id, date_str))}
    gap_remaining = len(all_px - covered_px)

    overlap = cm.after_overlap_incidents(conn, branch_id, date_str)
    avg, std = cm.after_utilization(conn, branch_id, date_str)
    return {
        "coverage_pct": coverage,
        "overlap_incidents": overlap,
        "gap_zones_remaining": gap_remaining,
        "avg_visits_per_officer": avg,
        "utilization_std": std,
    }


def before_metrics(conn, branch_id: str) -> dict:
    total = cm.total_leads(conn, branch_id)
    covered = len(cm.before_covered_lead_ids(conn, branch_id))
    coverage = round(100.0 * covered / total, 1) if total else 0.0
    avg, std = cm.before_utilization(conn, branch_id)
    return {
        "coverage_pct": coverage,
        "overlap_incidents": cm.before_overlap_incidents(conn, branch_id),
        "gap_zones": len(cm.before_gap_pincodes(conn, branch_id)),
        "avg_visits_per_officer": avg,
        "utilization_std": std,
    }


def after_metrics_side(conn, branch_id: str, date_str: str = APP_DATE) -> dict:
    m = allocation_metrics(conn, branch_id, date_str)
    return {
        "coverage_pct": m["coverage_pct"],
        "overlap_incidents": m["overlap_incidents"],
        "gap_zones": m["gap_zones_remaining"],
        "avg_visits_per_officer": m["avg_visits_per_officer"],
        "utilization_std": m["utilization_std"],
    }


# --------------------------------------------------------------------------- #
# Response assembly
# --------------------------------------------------------------------------- #

def build_generate_response(conn, branch_id: str, plan: dict, date_str: str = APP_DATE) -> dict:
    # status: if any approved rows exist for this date, report approved
    approved = conn.execute(
        "SELECT COUNT(*) FROM allocations WHERE branch_id = ? AND date = ? AND status = 'approved'",
        (branch_id, date_str),
    ).fetchone()[0]
    status = "approved" if approved else "proposed"
    return {
        "branch_id": branch_id,
        "date": date_str,
        "status": status,
        "officers": plan["officers"],
        "unassigned_lead_ids": plan["unassigned_lead_ids"],
        "metrics": allocation_metrics(conn, branch_id, date_str),
    }


def load_today_plan(conn, branch_id: str, date_str: str = APP_DATE) -> dict | None:
    """Reconstruct a plan dict from persisted allocation rows (no re-run)."""
    rows = conn.execute(
        """
        SELECT a.allocation_id, a.officer_id, o.name, a.zone_id, a.rank, a.adjusted,
               l.lead_id, l.lat, l.lng, l.priority_score, l.pincode
        FROM allocations a
        JOIN officers o ON o.officer_id = a.officer_id
        JOIN leads l ON l.lead_id = a.lead_id
        WHERE a.branch_id = ? AND a.date = ?
        ORDER BY a.officer_id, a.rank
        """,
        (branch_id, date_str),
    ).fetchall()
    if not rows:
        return None

    by_officer: dict[str, dict] = {}
    for r in rows:
        o = by_officer.setdefault(r["officer_id"], {
            "officer_id": r["officer_id"],
            "name": r["name"],
            "zone_id": r["zone_id"],
            "color_idx": r["zone_id"] % 12,
            "capacity": conn.execute(
                "SELECT daily_capacity FROM officers WHERE officer_id = ?", (r["officer_id"],)
            ).fetchone()[0],
            "assigned_leads": [],
        })
        o["assigned_leads"].append({
            "allocation_id": r["allocation_id"],
            "lead_id": r["lead_id"],
            "lat": r["lat"],
            "lng": r["lng"],
            "priority": r["priority_score"],
            "rank": r["rank"],
            "pincode": r["pincode"],
            "adjusted": bool(r["adjusted"]),
        })
    return {"officers": list(by_officer.values()), "unassigned_lead_ids": []}


def before_heat_points(conn, branch_id: str) -> list[list[float]]:
    rows = conn.execute(
        "SELECT vl.lat, vl.lng FROM visit_logs vl JOIN officers o ON o.officer_id = vl.officer_id "
        "WHERE o.branch_id = ?",
        (branch_id,),
    ).fetchall()
    return [[r["lat"], r["lng"], 0.8] for r in rows]
