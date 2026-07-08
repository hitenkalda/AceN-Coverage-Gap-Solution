"""CoverIQ FastAPI backend — all endpoints from TRD §5.

Run (from repo root):
    uvicorn backend.main:app --reload --port 8000
Swagger UI: http://localhost:8000/docs
"""
from __future__ import annotations

from datetime import datetime

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .db import get_conn
from .models import (
    BeforeAfterResponse, BranchSummary, GapItem, GenerateResponse, MyDayResponse,
    Officer, RegionSummary, ReassignBody, VisitBody,
)
from .services import allocation_service as alloc
from .services import coverage_metrics as cm

app = FastAPI(title="CoverIQ API", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # demo: no auth, local only
    allow_methods=["*"],
    allow_headers=["*"],
)


def _maps_url(lat: float, lng: float) -> str:
    return f"https://www.google.com/maps/dir/?api=1&destination={lat},{lng}"


# --------------------------------------------------------------------------- #
# Branches
# --------------------------------------------------------------------------- #

@app.get("/branches", response_model=list[BranchSummary])
def list_branches():
    con = get_conn()
    try:
        out = []
        for b in con.execute("SELECT * FROM branches ORDER BY branch_id").fetchall():
            bid = b["branch_id"]
            officer_count = con.execute(
                "SELECT COUNT(*) FROM officers WHERE branch_id = ?", (bid,)).fetchone()[0]
            active_count = con.execute(
                "SELECT COUNT(*) FROM officers WHERE branch_id = ? AND status='active'",
                (bid,)).fetchone()[0]
            lead_count = cm.total_leads(con, bid)
            bm = alloc.before_metrics(con, bid)
            cov = bm["coverage_pct"]
            out.append({
                **dict(b),
                "officer_count": officer_count,
                "active_officer_count": active_count,
                "lead_count": lead_count,
                "coverage_pct": cov,
                "coverage_tier": cm.coverage_tier(cov),
            })
        return out
    finally:
        con.close()


@app.get("/branches/{branch_id}/officers", response_model=list[Officer])
def branch_officers(branch_id: str):
    con = get_conn()
    try:
        if alloc.get_branch(con, branch_id) is None:
            raise HTTPException(404, f"Branch {branch_id} not found")
        rows = con.execute(
            "SELECT * FROM officers WHERE branch_id = ? ORDER BY officer_id", (branch_id,)
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        con.close()


@app.get("/branches/{branch_id}/leads")
def branch_leads(branch_id: str):
    con = get_conn()
    try:
        if alloc.get_branch(con, branch_id) is None:
            raise HTTPException(404, f"Branch {branch_id} not found")
        rows = con.execute(
            "SELECT * FROM leads WHERE branch_id = ? ORDER BY lead_id", (branch_id,)
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        con.close()


# --------------------------------------------------------------------------- #
# Allocation
# --------------------------------------------------------------------------- #

@app.post("/branches/{branch_id}/allocation/generate", response_model=GenerateResponse)
def generate_allocation(branch_id: str):
    con = get_conn()
    try:
        try:
            plan = alloc.generate_and_persist(con, branch_id)
        except KeyError:
            raise HTTPException(404, f"Branch {branch_id} not found")
        return alloc.build_generate_response(con, branch_id, plan)
    finally:
        con.close()


@app.get("/branches/{branch_id}/allocation/today", response_model=GenerateResponse)
def allocation_today(branch_id: str):
    con = get_conn()
    try:
        if alloc.get_branch(con, branch_id) is None:
            raise HTTPException(404, f"Branch {branch_id} not found")
        plan = alloc.load_today_plan(con, branch_id)
        if plan is None:
            raise HTTPException(404, "No allocation generated yet for today")
        return alloc.build_generate_response(con, branch_id, plan)
    finally:
        con.close()


@app.get("/branches/{branch_id}/coverage/before-after", response_model=BeforeAfterResponse)
def coverage_before_after(branch_id: str):
    con = get_conn()
    try:
        if alloc.get_branch(con, branch_id) is None:
            raise HTTPException(404, f"Branch {branch_id} not found")
        # ensure an allocation exists so the "after" side is populated
        plan = alloc.load_today_plan(con, branch_id)
        if plan is None:
            plan = alloc.generate_and_persist(con, branch_id)

        zones = [
            {
                "officer_id": o["officer_id"],
                "name": o["name"],
                "zone_id": o["zone_id"],
                "color_idx": o["color_idx"],
                "points": [[al["lat"], al["lng"]] for al in o["assigned_leads"]],
            }
            for o in plan["officers"] if o["assigned_leads"]
        ]
        return {
            "branch_id": branch_id,
            "date": alloc.APP_DATE,
            "before": {
                "metrics": alloc.before_metrics(con, branch_id),
                "heat": alloc.before_heat_points(con, branch_id),
            },
            "after": {
                "metrics": alloc.after_metrics_side(con, branch_id),
                "zones": zones,
            },
        }
    finally:
        con.close()


@app.get("/branches/{branch_id}/gaps", response_model=list[GapItem])
def branch_gaps(branch_id: str, state: str = "before", trailing_days: int = 7):
    con = get_conn()
    try:
        if alloc.get_branch(con, branch_id) is None:
            raise HTTPException(404, f"Branch {branch_id} not found")
        if state == "after":
            # after optimisation, "gaps" = pincodes still receiving no allocation
            all_px = con.execute(
                "SELECT pincode, MAX(locality) loc, COUNT(*) n, MAX(priority_score) mp "
                "FROM leads WHERE branch_id = ? GROUP BY pincode", (branch_id,)).fetchall()
            covered = {r[0] for r in con.execute(
                "SELECT DISTINCT l.pincode FROM allocations a JOIN leads l ON l.lead_id=a.lead_id "
                "WHERE a.branch_id = ? AND a.date = ?", (branch_id, alloc.APP_DATE))}
            return [
                {"pincode": r["pincode"], "locality": r["loc"], "lead_count": r["n"],
                 "last_visited": None, "days_since_visit": None,
                 "max_priority": round(r["mp"], 3), "nearest_officer": None}
                for r in all_px if r["pincode"] not in covered
            ]
        return cm.gap_details(con, branch_id, trailing_days, alloc.APP_DATE)
    finally:
        con.close()


@app.patch("/branches/{branch_id}/allocation/{allocation_id}/reassign")
def reassign(branch_id: str, allocation_id: str, body: ReassignBody):
    con = get_conn()
    try:
        row = con.execute(
            "SELECT * FROM allocations WHERE allocation_id = ? AND branch_id = ?",
            (allocation_id, branch_id)).fetchone()
        if row is None:
            raise HTTPException(404, "Allocation row not found")
        if row["lead_id"] != body.lead_id:
            raise HTTPException(400, "lead_id does not match this allocation row")
        newo = con.execute(
            "SELECT officer_id, status FROM officers WHERE officer_id = ? AND branch_id = ?",
            (body.new_officer_id, branch_id)).fetchone()
        if newo is None:
            raise HTTPException(404, "Target officer not found in this branch")
        if newo["status"] != "active":
            raise HTTPException(400, "Cannot assign to an on-leave officer")

        # adopt the target officer's zone_id + append to end of their route
        zrow = con.execute(
            "SELECT zone_id, MAX(rank) AS maxr FROM allocations "
            "WHERE branch_id = ? AND date = ? AND officer_id = ?",
            (branch_id, row["date"], body.new_officer_id)).fetchone()
        new_zone = zrow["zone_id"] if zrow and zrow["zone_id"] is not None else row["zone_id"]
        new_rank = (zrow["maxr"] + 1) if zrow and zrow["maxr"] is not None else 1

        con.execute(
            "UPDATE allocations SET officer_id = ?, zone_id = ?, rank = ?, adjusted = 1 "
            "WHERE allocation_id = ?",
            (body.new_officer_id, new_zone, new_rank, allocation_id))
        con.commit()
        return {"allocation_id": allocation_id, "lead_id": body.lead_id,
                "new_officer_id": body.new_officer_id, "adjusted": True}
    finally:
        con.close()


@app.post("/branches/{branch_id}/allocation/{date}/approve")
def approve(branch_id: str, date: str):
    con = get_conn()
    try:
        cur = con.execute(
            "UPDATE allocations SET status = 'approved' WHERE branch_id = ? AND date = ?",
            (branch_id, date))
        con.commit()
        if cur.rowcount == 0:
            raise HTTPException(404, "No allocation to approve for that branch/date")
        adj = con.execute(
            "SELECT COUNT(*) FROM allocations WHERE branch_id = ? AND date = ? AND adjusted = 1",
            (branch_id, date)).fetchone()[0]
        officers = con.execute(
            "SELECT COUNT(DISTINCT officer_id) FROM allocations WHERE branch_id = ? AND date = ?",
            (branch_id, date)).fetchone()[0]
        return {"branch_id": branch_id, "date": date, "status": "approved",
                "rows_approved": cur.rowcount, "adjustments": adj, "officers": officers}
    finally:
        con.close()


# --------------------------------------------------------------------------- #
# Officer "My Day" + visits
# --------------------------------------------------------------------------- #

@app.get("/officers/{officer_id}/tasks", response_model=MyDayResponse)
def officer_tasks(officer_id: str):
    con = get_conn()
    try:
        orow = con.execute("SELECT * FROM officers WHERE officer_id = ?", (officer_id,)).fetchone()
        if orow is None:
            raise HTTPException(404, f"Officer {officer_id} not found")

        rows = con.execute(
            """
            SELECT a.allocation_id, a.rank, a.adjusted, l.lead_id, l.lat, l.lng,
                   l.priority_score, l.pincode, l.locality,
                   v.status AS visit_status
            FROM allocations a
            JOIN leads l ON l.lead_id = a.lead_id
            LEFT JOIN visits v ON v.allocation_id = a.allocation_id
            WHERE a.officer_id = ? AND a.date = ? AND a.status = 'approved'
            ORDER BY a.rank
            """,
            (officer_id, alloc.APP_DATE),
        ).fetchall()

        tasks = [{
            "allocation_id": r["allocation_id"],
            "lead_id": r["lead_id"],
            "rank": r["rank"],
            "lat": r["lat"],
            "lng": r["lng"],
            "priority": r["priority_score"],
            "pincode": r["pincode"],
            "locality": r["locality"],
            "adjusted": bool(r["adjusted"]),
            "visit_status": r["visit_status"],
            "maps_url": _maps_url(r["lat"], r["lng"]),
        } for r in rows]
        completed = sum(1 for t in tasks if t["visit_status"])

        return {
            "officer_id": officer_id,
            "officer_name": orow["name"],
            "branch_id": orow["branch_id"],
            "date": alloc.APP_DATE,
            "total": len(tasks),
            "completed": completed,
            "tasks": tasks,
        }
    finally:
        con.close()


@app.post("/visits")
def log_visit(body: VisitBody):
    con = get_conn()
    try:
        a = con.execute(
            "SELECT officer_id, lead_id FROM allocations WHERE allocation_id = ?",
            (body.allocation_id,)).fetchone()
        if a is None:
            raise HTTPException(404, "Allocation not found")

        # one visit per allocation — replace any prior log (officer can correct status)
        con.execute("DELETE FROM visits WHERE allocation_id = ?", (body.allocation_id,))
        n = con.execute("SELECT COUNT(*) FROM visits").fetchone()[0]
        visit_id = f"VS-{n + 1:06d}"
        con.execute(
            "INSERT INTO visits (visit_id, allocation_id, officer_id, lead_id, status, timestamp, notes) "
            "VALUES (?,?,?,?,?,?,?)",
            (visit_id, body.allocation_id, a["officer_id"], a["lead_id"], body.status,
             datetime.utcnow().isoformat(timespec="seconds"), body.notes),
        )
        con.commit()
        return {"visit_id": visit_id, "allocation_id": body.allocation_id, "status": body.status}
    finally:
        con.close()


# --------------------------------------------------------------------------- #
# Regional rollup
# --------------------------------------------------------------------------- #

@app.get("/regions/summary", response_model=RegionSummary)
def regions_summary():
    con = get_conn()
    try:
        branches = con.execute("SELECT * FROM branches ORDER BY branch_id").fetchall()
        stats = []
        cov_before_all, cov_after_all = [], []
        total_officers = total_leads = 0

        for b in branches:
            bid = b["branch_id"]
            total_officers += con.execute(
                "SELECT COUNT(*) FROM officers WHERE branch_id = ?", (bid,)).fetchone()[0]
            total_leads += cm.total_leads(con, bid)

            bm = alloc.before_metrics(con, bid)
            # ensure an allocation exists for the "after" side
            if alloc.load_today_plan(con, bid) is None:
                alloc.generate_and_persist(con, bid)
            am = alloc.after_metrics_side(con, bid)

            cov_before_all.append(bm["coverage_pct"])
            cov_after_all.append(am["coverage_pct"])
            stats.append({
                "branch_id": bid,
                "city": b["city"],
                "coverage_before_pct": bm["coverage_pct"],
                "coverage_after_pct": am["coverage_pct"],
                "overlap_before": bm["overlap_incidents"],
                "overlap_after": am["overlap_incidents"],
                "utilization_std_before": bm["utilization_std"],
                "utilization_std_after": am["utilization_std"],
            })

        avg_before = round(sum(cov_before_all) / len(cov_before_all), 1) if cov_before_all else 0.0
        avg_after = round(sum(cov_after_all) / len(cov_after_all), 1) if cov_after_all else 0.0
        return {
            "branches": stats,
            "total_officers": total_officers,
            "total_leads": total_leads,
            "avg_coverage_before_pct": avg_before,
            "avg_coverage_after_pct": avg_after,
            "coverage_uplift_pct": round(avg_after - avg_before, 1),
            "new_hires": 0,
        }
    finally:
        con.close()


@app.get("/")
def root():
    return {"service": "CoverIQ API", "docs": "/docs", "date": alloc.APP_DATE}
