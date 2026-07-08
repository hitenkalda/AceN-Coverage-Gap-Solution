"""Unit tests for the zoning engine (plan Phase 2 checkpoint).

Run:  python backend/test_zoning.py
No pytest dependency — plain asserts so it runs anywhere.
"""
from __future__ import annotations

import random

from services.zoning import compute_allocation


def _make_leads(n, seed=0):
    rng = random.Random(seed)
    leads = []
    # two loose blobs so KMeans has structure to find
    for i in range(n):
        blob = i % 4
        cx, cy = [(19.10, 72.85), (19.14, 72.88), (19.11, 72.83), (19.15, 72.86)][blob]
        leads.append({
            "lead_id": f"L-{i:03d}",
            "lat": cx + rng.uniform(-0.01, 0.01),
            "lng": cy + rng.uniform(-0.01, 0.01),
            "priority_score": round(rng.random(), 3),
            "pincode": f"4000{blob}0",
        })
    return leads


def test_capacity_never_exceeded():
    officers = [{"officer_id": f"OF-{i}", "name": f"Off {i}", "daily_capacity": 5} for i in range(4)]
    leads = _make_leads(20, seed=1)
    plan = compute_allocation(officers, leads, branch_center=(19.12, 72.85))

    for o in plan["officers"]:
        assert len(o["assigned_leads"]) <= o["capacity"], (
            f"{o['officer_id']} exceeded capacity: {len(o['assigned_leads'])} > {o['capacity']}"
        )
    # 20 leads, 4 officers x cap 5 = exactly 20 slots → all placed
    total_assigned = sum(len(o["assigned_leads"]) for o in plan["officers"])
    assert total_assigned == 20, total_assigned
    assert plan["unassigned_lead_ids"] == [], plan["unassigned_lead_ids"]
    print("PASS test_capacity_never_exceeded — 20/20 placed, no zone over cap 5")


def test_oversubscribed_leaves_unassigned():
    # 30 leads but only 4*5 = 20 slots → 10 must remain unassigned (honest coverage)
    officers = [{"officer_id": f"OF-{i}", "name": f"Off {i}", "daily_capacity": 5} for i in range(4)]
    leads = _make_leads(30, seed=2)
    plan = compute_allocation(officers, leads, branch_center=(19.12, 72.85))

    total_assigned = sum(len(o["assigned_leads"]) for o in plan["officers"])
    assert total_assigned == 20, total_assigned
    assert len(plan["unassigned_lead_ids"]) == 10, len(plan["unassigned_lead_ids"])
    for o in plan["officers"]:
        assert len(o["assigned_leads"]) <= 5
    print("PASS test_oversubscribed_leaves_unassigned — 20 placed, 10 unassigned")


def test_priority_first_placement():
    # The highest-priority leads should always get placed even when oversubscribed.
    officers = [{"officer_id": f"OF-{i}", "name": f"Off {i}", "daily_capacity": 5} for i in range(2)]
    leads = _make_leads(20, seed=3)
    plan = compute_allocation(officers, leads, branch_center=(19.12, 72.85))

    assigned_ids = {al["lead_id"] for o in plan["officers"] for al in o["assigned_leads"]}
    by_pri = sorted(leads, key=lambda l: l["priority_score"], reverse=True)
    top10 = {l["lead_id"] for l in by_pri[:10]}
    # 2 officers x 5 = 10 slots; the top-10 priority leads should all be placed
    assert top10 <= assigned_ids, top10 - assigned_ids
    print("PASS test_priority_first_placement — all top-priority leads placed")


def test_surplus_officers_get_empty_zones():
    officers = [{"officer_id": f"OF-{i}", "name": f"Off {i}", "daily_capacity": 5} for i in range(6)]
    leads = _make_leads(4, seed=4)  # fewer leads than officers → 2 surplus officers
    plan = compute_allocation(officers, leads, branch_center=(19.12, 72.85))
    assert len(plan["officers"]) == 6, len(plan["officers"])
    empty = [o for o in plan["officers"] if not o["assigned_leads"]]
    # k = min(6 officers, 4 leads) = 4 zones → exactly 2 officers left idle
    assert len(empty) == 2, len(empty)
    print("PASS test_surplus_officers_get_empty_zones — surplus officers listed idle")


if __name__ == "__main__":
    test_capacity_never_exceeded()
    test_oversubscribed_leaves_unassigned()
    test_priority_first_placement()
    test_surplus_officers_get_empty_zones()
    print("\nAll zoning tests passed.")
