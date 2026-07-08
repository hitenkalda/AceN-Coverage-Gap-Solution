"""
CoverIQ — Synthetic Data Generator (Phase 1: Data Foundation)
=============================================================

Produces a realistic synthetic dataset that makes the "before" coverage problem
visually obvious, per Implementation Plan Phase 1 and TRD §3 / §4 Step 1.

What it generates
-----------------
- 5 branches with real Maharashtra lat/long (Andheri, Thane, Pune, Nagpur, Nashik).
- 15-25 officers per branch, daily_capacity 8-12, a couple on_leave.
- 150-300 leads per branch as *Gaussian clusters* around known locality centers
  (dense business districts + sparse outskirts), NOT uniform random.
- Priority scores as a right-skewed distribution (few high-value, long routine tail).
- Historical visit_logs (trailing 14 days) with DELIBERATELY INJECTED:
    * OVERLAP  — 3-4 distinct officers logging visits in the same "hot" pincode.
    * GAPS     — 2-3 dense pincodes left completely unvisited for the whole window.

Outputs
-------
- data/coveriq.db   : SQLite database (primary store for the Phase 2 FastAPI backend)
- data/seed.json    : JSON snapshot of the same data (fast inspection / in-memory option)

Everything is seeded (SEED) so runs are reproducible.

Run:  python data/generate_data.py
"""

from __future__ import annotations

import json
import math
import os
import sqlite3
from dataclasses import dataclass, field, asdict
from datetime import date, timedelta

import numpy as np

# --------------------------------------------------------------------------- #
# Config
# --------------------------------------------------------------------------- #

SEED = 42
HERE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(HERE, "coveriq.db")
JSON_PATH = os.path.join(HERE, "seed.json")

TODAY = date(2026, 7, 8)          # matches project "currentDate"; keep deterministic
HISTORY_DAYS = 14                 # trailing window for visit_logs ("before" state)
STALE_AFTER_DAYS = 10             # a lead unvisited longer than this is "stale"

# 1 degree latitude ~= 111 km. Locality offsets below are expressed directly in
# degrees (small: ~0.01-0.05 deg ≈ 1-5 km) so we avoid a projection dependency.

rng = np.random.default_rng(SEED)


# --------------------------------------------------------------------------- #
# Locality definitions per branch
# --------------------------------------------------------------------------- #
# Each locality is a sub-cluster the leads are drawn around. `weight` controls how
# many leads land there (business district = heavy, outskirts = light). `spread` is
# the Gaussian std-dev in degrees. `role` drives the injected "before" problem:
#   - "overlap": becomes a redundant hot pincode (many officers historically).
#   - "gap"    : left completely unvisited in history (a dead zone).
#   - "normal" : ordinary coverage.

@dataclass
class Locality:
    name: str
    pincode: str
    dlat: float          # offset from branch center (degrees)
    dlng: float
    weight: float        # relative lead count
    spread: float        # gaussian std-dev in degrees
    role: str = "normal"  # normal | overlap | gap


@dataclass
class BranchDef:
    branch_id: str
    name: str
    city: str
    state: str
    lat: float
    lng: float
    service_radius_km: float
    n_officers: int
    n_leads: int
    localities: list[Locality]


def _localities(base_pin: str, layout: list[tuple]) -> list[Locality]:
    """layout entries: (name, dlat, dlng, weight, spread, role, pin_suffix)"""
    out = []
    for name, dlat, dlng, weight, spread, role, suffix in layout:
        out.append(
            Locality(
                name=name,
                pincode=f"{base_pin[:4]}{suffix}",
                dlat=dlat,
                dlng=dlng,
                weight=weight,
                spread=spread,
                role=role,
            )
        )
    return out


# Real branch centers (Maharashtra). Locality offsets are plausible, not surveyed.
BRANCHES: list[BranchDef] = [
    BranchDef(
        "BR-001", "Andheri Branch", "Mumbai", "Maharashtra", 19.1197, 72.8464, 6.0,
        n_officers=24, n_leads=300,
        localities=_localities("4000", [
            ("Andheri MIDC (business)", 0.018, 0.020, 5.0, 0.006, "overlap", "93"),
            ("SEEPZ / Marol", 0.028, 0.028, 4.0, 0.006, "normal", "93"),
            ("Andheri West Market", -0.010, -0.018, 4.0, 0.007, "overlap", "58"),
            ("Versova (coast)", -0.005, -0.040, 2.0, 0.010, "normal", "61"),
            ("Jogeshwari East", 0.040, 0.010, 2.5, 0.009, "gap", "60"),
            ("Sakinaka fringe", 0.010, 0.045, 1.5, 0.012, "gap", "72"),
        ]),
    ),
    BranchDef(
        "BR-002", "Thane Branch", "Thane", "Maharashtra", 19.2183, 72.9781, 7.0,
        n_officers=20, n_leads=240,
        localities=_localities("4006", [
            ("Thane Wagle Estate (business)", 0.015, -0.015, 5.0, 0.006, "overlap", "04"),
            ("Ghodbunder Rd", 0.030, -0.035, 4.0, 0.008, "normal", "07"),
            ("Naupada", -0.008, 0.006, 3.5, 0.006, "normal", "02"),
            ("Kolshet", 0.022, -0.008, 2.5, 0.009, "normal", "07"),
            ("Mumbra fringe", -0.045, 0.040, 2.0, 0.011, "gap", "12"),
            ("Diva outskirts", -0.055, 0.055, 1.5, 0.013, "gap", "12"),
        ]),
    ),
    BranchDef(
        "BR-003", "Pune Branch", "Pune", "Maharashtra", 18.5204, 73.8567, 8.0,
        n_officers=22, n_leads=270,
        localities=_localities("4110", [
            ("Hinjewadi IT Park (business)", 0.020, -0.070, 5.5, 0.007, "overlap", "57"),
            ("Kharadi / EON (business)", 0.010, 0.075, 4.5, 0.007, "overlap", "14"),
            ("Deccan / FC Rd", 0.010, -0.010, 3.5, 0.006, "normal", "04"),
            ("Kothrud", -0.005, -0.035, 3.0, 0.008, "normal", "38"),
            ("Wagholi fringe", 0.005, 0.095, 1.8, 0.012, "gap", "07"),
            ("Katraj outskirts", -0.060, -0.010, 1.5, 0.012, "gap", "46"),
        ]),
    ),
    BranchDef(
        "BR-004", "Nagpur Branch", "Nagpur", "Maharashtra", 21.1458, 79.0882, 8.0,
        n_officers=18, n_leads=200,
        localities=_localities("4400", [
            ("Sitabuldi (business)", 0.005, -0.010, 5.0, 0.006, "overlap", "12"),
            ("MIDC Hingna", -0.030, -0.060, 4.0, 0.009, "normal", "16"),
            ("Dharampeth", 0.012, -0.020, 3.0, 0.006, "normal", "10"),
            ("Manish Nagar", -0.030, 0.010, 2.5, 0.008, "normal", "15"),
            ("Kamptee Rd fringe", 0.055, 0.020, 1.8, 0.012, "gap", "26"),
            ("Wardha Rd outskirts", -0.055, -0.020, 1.5, 0.013, "gap", "23"),
        ]),
    ),
    BranchDef(
        "BR-005", "Nashik Branch", "Nashik", "Maharashtra", 19.9975, 73.7898, 7.0,
        n_officers=16, n_leads=180,
        localities=_localities("4220", [
            ("College Rd (business)", 0.008, 0.006, 5.0, 0.006, "overlap", "05"),
            ("Nashik MIDC Ambad", -0.020, -0.030, 4.0, 0.008, "normal", "10"),
            ("Gangapur Rd", 0.020, -0.020, 3.0, 0.007, "normal", "13"),
            ("Panchavati", 0.030, 0.010, 2.5, 0.008, "normal", "03"),
            ("Deolali fringe", -0.060, 0.010, 1.8, 0.012, "gap", "15"),
            ("Satpur outskirts", -0.010, -0.055, 1.5, 0.012, "gap", "07"),
        ]),
    ),
]


# --------------------------------------------------------------------------- #
# Row containers (mirror TRD §3 tables)
# --------------------------------------------------------------------------- #

FIRST_NAMES = [
    "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Reyansh", "Kabir", "Ananya",
    "Diya", "Priya", "Ishaan", "Rohan", "Neha", "Pooja", "Sneha", "Rahul",
    "Karan", "Nikhil", "Sanjay", "Meera", "Riya", "Aditi", "Varun", "Tanvi",
    "Amit", "Deepak", "Farhan", "Gaurav", "Harsha", "Isha",
]
LAST_NAMES = [
    "Sharma", "Patil", "Deshmukh", "Iyer", "Nair", "Kulkarni", "Joshi", "Shah",
    "Mehta", "Gupta", "Reddy", "Rao", "Chavan", "More", "Jadhav", "Bhosale",
]


@dataclass
class Officer:
    officer_id: str
    branch_id: str
    name: str
    daily_capacity: int
    status: str  # active | on_leave


@dataclass
class Lead:
    lead_id: str
    branch_id: str
    lat: float
    lng: float
    priority_score: float
    status: str      # pending | visited | stale
    pincode: str
    locality: str    # convenience (not in TRD, handy for the demo)


@dataclass
class VisitLog:
    log_id: str
    officer_id: str
    lead_id: str
    date: str
    lat: float
    lng: float
    pincode: str     # convenience for overlap/gap grouping


# --------------------------------------------------------------------------- #
# Generation
# --------------------------------------------------------------------------- #

def gen_officers(b: BranchDef) -> list[Officer]:
    officers: list[Officer] = []
    # ~1 in 10 officers on leave, at least 1 per branch so "Unavailable" state shows.
    n_leave = max(1, b.n_officers // 12)
    leave_idx = set(rng.choice(b.n_officers, size=n_leave, replace=False).tolist())
    used_names: set[str] = set()
    for i in range(b.n_officers):
        # unique-ish name
        while True:
            name = f"{FIRST_NAMES[rng.integers(len(FIRST_NAMES))]} {LAST_NAMES[rng.integers(len(LAST_NAMES))]}"
            if name not in used_names:
                used_names.add(name)
                break
        officers.append(
            Officer(
                officer_id=f"{b.branch_id[-3:]}-OF-{i+1:03d}",
                branch_id=b.branch_id,
                name=name,
                daily_capacity=int(rng.integers(8, 13)),  # 8..12
                status="on_leave" if i in leave_idx else "active",
            )
        )
    return officers


def gen_leads(b: BranchDef) -> list[Lead]:
    weights = np.array([loc.weight for loc in b.localities], dtype=float)
    probs = weights / weights.sum()
    # how many leads per locality (multinomial keeps total == n_leads)
    counts = rng.multinomial(b.n_leads, probs)

    leads: list[Lead] = []
    idx = 0
    for loc, n in zip(b.localities, counts):
        cx, cy = b.lat + loc.dlat, b.lng + loc.dlng
        for _ in range(int(n)):
            lat = float(cx + rng.normal(0, loc.spread))
            lng = float(cy + rng.normal(0, loc.spread))
            # right-skewed priority: most routine, few high-value
            pr = float(np.clip(rng.beta(1.6, 6.0) + (0.25 if rng.random() < 0.05 else 0.0), 0.02, 0.99))
            idx += 1
            # gap localities are "stale" (unvisited); others mostly pending, some visited
            if loc.role == "gap":
                status = "stale"
            else:
                r = rng.random()
                status = "visited" if r < 0.18 else ("stale" if r < 0.24 else "pending")
            leads.append(
                Lead(
                    lead_id=f"{b.branch_id[-3:]}-L-{idx:04d}",
                    branch_id=b.branch_id,
                    lat=round(lat, 6),
                    lng=round(lng, 6),
                    priority_score=round(pr, 3),
                    status=status,
                    pincode=loc.pincode,
                    locality=loc.name,
                )
            )
    return leads


def gen_visit_logs(b: BranchDef, officers: list[Officer], leads: list[Lead]) -> list[VisitLog]:
    """Historical 'before' visits with injected overlap and gaps.

    - GAP localities get ZERO visits (dead zones).
    - OVERLAP localities get many visits from 3-4 distinct officers (redundancy).
    - Normal localities get scattered coverage from a rotating subset of officers.
    """
    active = [o for o in officers if o.status == "active"]
    leads_by_loc: dict[str, list[Lead]] = {}
    for ld in leads:
        leads_by_loc.setdefault(ld.locality, []).append(ld)

    logs: list[VisitLog] = []
    log_ctr = 0

    def day_str(days_ago: int) -> str:
        return (TODAY - timedelta(days=days_ago)).isoformat()

    for loc in b.localities:
        loc_leads = leads_by_loc.get(loc.name, [])
        if not loc_leads:
            continue

        if loc.role == "gap":
            # Deliberately unvisited across the whole window → shows as a coverage gap.
            continue

        if loc.role == "overlap":
            # Redundancy: 3-4 distinct officers pile into the SAME pincode, several
            # of them on the SAME days → clear overlap incidents in the metrics.
            crew = rng.choice(active, size=min(4, len(active)), replace=False).tolist()
            for day_ago in range(0, HISTORY_DAYS):
                # 2-3 of the crew hit this pincode on the same day
                todays = rng.choice(crew, size=min(3, len(crew)), replace=False).tolist()
                for off in todays:
                    ld = loc_leads[int(rng.integers(len(loc_leads)))]
                    log_ctr += 1
                    logs.append(VisitLog(
                        log_id=f"{b.branch_id[-3:]}-V-{log_ctr:05d}",
                        officer_id=off.officer_id,
                        lead_id=ld.lead_id,
                        date=day_str(day_ago),
                        lat=ld.lat, lng=ld.lng, pincode=loc.pincode,
                    ))
            continue

        # Normal coverage: a rotating handful of officers, sparse across days.
        crew = rng.choice(active, size=min(3, len(active)), replace=False).tolist()
        n_visits = max(3, len(loc_leads) // 6)
        for _ in range(n_visits):
            off = crew[int(rng.integers(len(crew)))]
            ld = loc_leads[int(rng.integers(len(loc_leads)))]
            day_ago = int(rng.integers(0, HISTORY_DAYS))
            log_ctr += 1
            logs.append(VisitLog(
                log_id=f"{b.branch_id[-3:]}-V-{log_ctr:05d}",
                officer_id=off.officer_id,
                lead_id=ld.lead_id,
                date=day_str(day_ago),
                lat=ld.lat, lng=ld.lng, pincode=loc.pincode,
            ))

    return logs


# --------------------------------------------------------------------------- #
# Persistence
# --------------------------------------------------------------------------- #

SCHEMA = """
DROP TABLE IF EXISTS branches;
DROP TABLE IF EXISTS officers;
DROP TABLE IF EXISTS leads;
DROP TABLE IF EXISTS visit_logs;
DROP TABLE IF EXISTS allocations;
DROP TABLE IF EXISTS visits;

CREATE TABLE branches (
    branch_id         TEXT PRIMARY KEY,
    name              TEXT NOT NULL,
    city              TEXT NOT NULL,
    state             TEXT NOT NULL,
    lat               REAL NOT NULL,
    lng               REAL NOT NULL,
    service_radius_km REAL NOT NULL
);

CREATE TABLE officers (
    officer_id     TEXT PRIMARY KEY,
    branch_id      TEXT NOT NULL REFERENCES branches(branch_id),
    name           TEXT NOT NULL,
    daily_capacity INTEGER NOT NULL,
    status         TEXT NOT NULL CHECK (status IN ('active','on_leave'))
);

CREATE TABLE leads (
    lead_id        TEXT PRIMARY KEY,
    branch_id      TEXT NOT NULL REFERENCES branches(branch_id),
    lat            REAL NOT NULL,
    lng            REAL NOT NULL,
    priority_score REAL NOT NULL,
    status         TEXT NOT NULL CHECK (status IN ('pending','visited','stale')),
    pincode        TEXT NOT NULL,
    locality       TEXT NOT NULL
);

CREATE TABLE visit_logs (
    log_id     TEXT PRIMARY KEY,
    officer_id TEXT NOT NULL REFERENCES officers(officer_id),
    lead_id    TEXT NOT NULL REFERENCES leads(lead_id),
    date       TEXT NOT NULL,
    lat        REAL NOT NULL,
    lng        REAL NOT NULL,
    pincode    TEXT NOT NULL
);

-- Populated at runtime by the Phase 2 backend; created here so the DB is complete.
CREATE TABLE allocations (
    allocation_id TEXT PRIMARY KEY,
    branch_id     TEXT NOT NULL REFERENCES branches(branch_id),
    officer_id    TEXT NOT NULL REFERENCES officers(officer_id),
    lead_id       TEXT NOT NULL REFERENCES leads(lead_id),
    date          TEXT NOT NULL,
    zone_id       INTEGER NOT NULL,
    rank          INTEGER NOT NULL,
    status        TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','approved')),
    adjusted      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE visits (
    visit_id      TEXT PRIMARY KEY,
    allocation_id TEXT NOT NULL REFERENCES allocations(allocation_id),
    officer_id    TEXT NOT NULL REFERENCES officers(officer_id),
    lead_id       TEXT NOT NULL REFERENCES leads(lead_id),
    status        TEXT NOT NULL CHECK (status IN
                    ('visited_converted','visited_not_interested','attempted_no_answer')),
    timestamp     TEXT NOT NULL,
    notes         TEXT
);

CREATE INDEX idx_leads_branch    ON leads(branch_id);
CREATE INDEX idx_officers_branch ON officers(branch_id);
CREATE INDEX idx_vlogs_pincode   ON visit_logs(pincode, date);
CREATE INDEX idx_alloc_branch    ON allocations(branch_id, date);
"""


def write_sqlite(branches, officers, leads, vlogs) -> None:
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
    con = sqlite3.connect(DB_PATH)
    try:
        con.executescript(SCHEMA)
        con.executemany(
            "INSERT INTO branches VALUES (?,?,?,?,?,?,?)",
            [(b.branch_id, b.name, b.city, b.state, b.lat, b.lng, b.service_radius_km) for b in branches],
        )
        con.executemany(
            "INSERT INTO officers VALUES (?,?,?,?,?)",
            [(o.officer_id, o.branch_id, o.name, o.daily_capacity, o.status) for o in officers],
        )
        con.executemany(
            "INSERT INTO leads VALUES (?,?,?,?,?,?,?,?)",
            [(l.lead_id, l.branch_id, l.lat, l.lng, l.priority_score, l.status, l.pincode, l.locality) for l in leads],
        )
        con.executemany(
            "INSERT INTO visit_logs VALUES (?,?,?,?,?,?,?)",
            [(v.log_id, v.officer_id, v.lead_id, v.date, v.lat, v.lng, v.pincode) for v in vlogs],
        )
        con.commit()
    finally:
        con.close()


def write_json(branches, officers, leads, vlogs) -> None:
    payload = {
        "generated_for": "CoverIQ — AceN-Navadhan 2026 (Problem 1)",
        "as_of_date": TODAY.isoformat(),
        "branches": [
            {k: v for k, v in asdict(b).items() if k not in ("n_officers", "n_leads", "localities")}
            for b in branches
        ],
        "officers": [asdict(o) for o in officers],
        "leads": [asdict(l) for l in leads],
        "visit_logs": [asdict(v) for v in vlogs],
    }
    with open(JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #

def main() -> None:
    all_officers: list[Officer] = []
    all_leads: list[Lead] = []
    all_vlogs: list[VisitLog] = []

    print(f"Generating CoverIQ synthetic data (seed={SEED}, as_of={TODAY})\n")
    print(f"{'Branch':<16}{'Officers':>9}{'(leave)':>9}{'Leads':>7}{'Visits':>8}"
          f"{'Overlap px':>12}{'Gap px':>8}")
    print("-" * 69)

    for b in BRANCHES:
        officers = gen_officers(b)
        leads = gen_leads(b)
        vlogs = gen_visit_logs(b, officers, leads)

        all_officers += officers
        all_leads += leads
        all_vlogs += vlogs

        n_leave = sum(1 for o in officers if o.status == "on_leave")
        overlap_px = sorted({loc.pincode for loc in b.localities if loc.role == "overlap"})
        gap_px = sorted({loc.pincode for loc in b.localities if loc.role == "gap"})
        print(f"{b.city:<16}{len(officers):>9}{n_leave:>9}{len(leads):>7}{len(vlogs):>8}"
              f"{len(overlap_px):>12}{len(gap_px):>8}")

    print("-" * 69)
    print(f"{'TOTAL':<16}{len(all_officers):>9}{'':>9}{len(all_leads):>7}{len(all_vlogs):>8}\n")

    write_sqlite(BRANCHES, all_officers, all_leads, all_vlogs)
    write_json(BRANCHES, all_officers, all_leads, all_vlogs)
    print(f"Wrote SQLite -> {DB_PATH}")
    print(f"Wrote JSON   -> {JSON_PATH}")


if __name__ == "__main__":
    main()
