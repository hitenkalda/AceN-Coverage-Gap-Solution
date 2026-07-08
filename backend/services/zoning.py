"""Territory Zoning & Allocation engine (TRD §4).

Pipeline:
  1. KMeans(k = #active officers) on lead lat/lng  → k compact zones.
  2. Match officers → zones (largest zone to highest-capacity officer) to
     minimise overflow.
  3. Greedy, PRIORITY-FIRST capacity-balancing pass: highest-priority leads are
     placed first, each into its nearest zone that still has a free slot. Leads
     that can't fit anywhere (branch is over-subscribed) stay unassigned →
     honest coverage < 100%.
  4. Nearest-neighbour route ordering within each officer's zone → visit `rank`.

Pure function `compute_allocation(...)` takes plain dicts so it is trivially
unit-testable without a database (see backend/test_zoning.py).
"""
from __future__ import annotations

from typing import Optional

import numpy as np
from sklearn.cluster import KMeans

from .coverage_metrics import haversine

RANDOM_STATE = 42


def _centroid(points: list[tuple[float, float]]) -> tuple[float, float]:
    arr = np.array(points, dtype=float)
    return float(arr[:, 0].mean()), float(arr[:, 1].mean())


def _nn_order(leads: list[dict], start: tuple[float, float]) -> list[dict]:
    """Order leads by greedy nearest-neighbour starting from `start`."""
    remaining = list(leads)
    ordered: list[dict] = []
    cur = start
    while remaining:
        j = min(
            range(len(remaining)),
            key=lambda i: haversine(cur[0], cur[1], remaining[i]["lat"], remaining[i]["lng"]),
        )
        chosen = remaining.pop(j)
        ordered.append(chosen)
        cur = (chosen["lat"], chosen["lng"])
    return ordered


def compute_allocation(
    officers: list[dict],
    leads: list[dict],
    branch_center: tuple[float, float],
    random_state: int = RANDOM_STATE,
) -> dict:
    """Return an allocation plan.

    officers: [{officer_id, name, daily_capacity}]  (active only)
    leads:    [{lead_id, lat, lng, priority_score, pincode}]  (addressable only)
    branch_center: (lat, lng) — route ordering seed / fallback.

    Returns:
      {
        "officers": [
          {officer_id, name, zone_id, color_idx, capacity,
           assigned_leads: [{lead_id, lat, lng, priority, rank, pincode}]}
        ],
        "unassigned_lead_ids": [...],
      }
    """
    if not officers:
        return {"officers": [], "unassigned_lead_ids": [l["lead_id"] for l in leads]}

    # No leads → every officer gets an empty zone.
    if not leads:
        return {
            "officers": [
                {
                    "officer_id": o["officer_id"],
                    "name": o["name"],
                    "zone_id": i,
                    "color_idx": i % 12,
                    "capacity": o["daily_capacity"],
                    "assigned_leads": [],
                }
                for i, o in enumerate(officers)
            ],
            "unassigned_lead_ids": [],
        }

    k = min(len(officers), len(leads))
    X = np.array([[l["lat"], l["lng"]] for l in leads], dtype=float)

    km = KMeans(n_clusters=k, n_init=10, random_state=random_state)
    labels = km.fit_predict(X)
    centroids = km.cluster_centers_

    # --- Step 2: match officers to zones -----------------------------------
    # Larger raw zones get higher-capacity officers (reduces overflow).
    zone_sizes = [int((labels == c).sum()) for c in range(k)]
    zones_by_size = sorted(range(k), key=lambda c: zone_sizes[c], reverse=True)
    officers_by_cap = sorted(range(len(officers)), key=lambda i: officers[i]["daily_capacity"], reverse=True)

    officer_of_zone: dict[int, dict] = {}
    for rank_i, zone in enumerate(zones_by_size):
        officer_of_zone[zone] = officers[officers_by_cap[rank_i]]
    # officers beyond k (fewer leads than officers) get an empty zone later.
    leftover_officers = [officers[officers_by_cap[i]] for i in range(k, len(officers))]

    remaining_cap = {z: officer_of_zone[z]["daily_capacity"] for z in range(k)}

    # --- Step 3: priority-first greedy assignment --------------------------
    order = sorted(range(len(leads)), key=lambda i: leads[i]["priority_score"], reverse=True)
    assigned_zone: dict[str, int] = {}
    unassigned: list[str] = []

    for li in order:
        lead = leads[li]
        # zones ranked by distance to this lead
        zone_dist = sorted(
            range(k),
            key=lambda z: haversine(lead["lat"], lead["lng"], centroids[z][0], centroids[z][1]),
        )
        placed = False
        for z in zone_dist:
            if remaining_cap[z] > 0:
                assigned_zone[lead["lead_id"]] = z
                remaining_cap[z] -= 1
                placed = True
                break
        if not placed:
            unassigned.append(lead["lead_id"])

    # --- Step 3b: pincode cohesion -----------------------------------------
    # A pincode is one neighbourhood; splitting a small one across officers looks
    # like "overlap". Consolidate each split pincode into the zone that already
    # holds most of its leads, when that zone has spare capacity. Dense pincodes
    # that exceed a single officer's capacity stay split (a coordinated division
    # of labour, not redundant overlap).
    from collections import Counter, defaultdict

    leads_by_id = {l["lead_id"]: l for l in leads}
    px_leads: dict[str, list[str]] = defaultdict(list)
    for lead_id in assigned_zone:
        px_leads[leads_by_id[lead_id]["pincode"]].append(lead_id)

    for _px, lead_ids in px_leads.items():
        if len(lead_ids) < 2:
            continue
        zone_counts = Counter(assigned_zone[lid] for lid in lead_ids)
        if len(zone_counts) < 2:
            continue  # already cohesive
        target, _ = zone_counts.most_common(1)[0]
        for lid in lead_ids:
            cur = assigned_zone[lid]
            if cur != target and remaining_cap[target] > 0:
                remaining_cap[cur] += 1
                remaining_cap[target] -= 1
                assigned_zone[lid] = target

    # --- Step 4: build per-officer lists with NN route ordering ------------
    zone_leads: dict[int, list[dict]] = {z: [] for z in range(k)}
    for lead_id, z in assigned_zone.items():
        zone_leads[z].append(leads_by_id[lead_id])

    out_officers = []
    for z in range(k):
        officer = officer_of_zone[z]
        zl = zone_leads[z]
        if zl:
            start = _centroid([(l["lat"], l["lng"]) for l in zl])
        else:
            start = branch_center
        ordered = _nn_order(zl, start)
        assigned_leads = [
            {
                "lead_id": l["lead_id"],
                "lat": l["lat"],
                "lng": l["lng"],
                "priority": l["priority_score"],
                "rank": rank + 1,
                "pincode": l["pincode"],
            }
            for rank, l in enumerate(ordered)
        ]
        out_officers.append({
            "officer_id": officer["officer_id"],
            "name": officer["name"],
            "zone_id": z,
            "color_idx": z % 12,
            "capacity": officer["daily_capacity"],
            "assigned_leads": assigned_leads,
        })

    # officers with no zone (surplus staff) — listed empty so UI shows them idle
    for j, officer in enumerate(leftover_officers):
        out_officers.append({
            "officer_id": officer["officer_id"],
            "name": officer["name"],
            "zone_id": k + j,
            "color_idx": (k + j) % 12,
            "capacity": officer["daily_capacity"],
            "assigned_leads": [],
        })

    return {"officers": out_officers, "unassigned_lead_ids": unassigned}
