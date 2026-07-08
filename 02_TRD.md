# Technical Requirements Document (TRD)
## CoverIQ — System Architecture & Implementation Spec

**Version:** 1.0 | **Companion to:** PRD.md

---

## 1. System Overview

```
┌─────────────────────────────┐
│        Frontend (Next.js)   │
│  - Manager Dashboard        │
│  - Leaflet Map (Before/After)│
│  - Regional Rollup View     │
└──────────────┬──────────────┘
               │ REST (JSON)
┌──────────────▼──────────────┐
│     Backend (FastAPI)       │
│  - Zoning Engine            │
│  - Allocation Generator     │
│  - Overlap/Gap Detector     │
│  - Metrics Aggregator       │
└──────────────┬──────────────┘
               │
┌──────────────▼──────────────┐
│   Data Layer (SQLite/JSON)  │
│  - Branches, Officers       │
│  - Leads/Customers          │
│  - Historical Visit Logs    │
└──────────────────────────────┘
```

---

## 2. Tech Stack

| Layer | Choice | Rationale |
|---|---|---|
| Backend | **FastAPI (Python)** | Matches your existing stack (ReconAI); fast to scaffold; async-ready. |
| Clustering/ML | **scikit-learn** (KMeans / Balanced K-Means) | Battle-tested, no training required, explainable. |
| Geo calculations | **geopy / haversine** | Lightweight, no GIS server needed. |
| Data store | **SQLite** (or in-memory JSON for pure demo speed) | Zero-ops, ships in a single file, fine for hackathon scale. |
| Frontend | **Next.js + React** | Matches your stack; fast iteration. |
| Map rendering | **Leaflet.js + react-leaflet** | Free, no API key, well-documented, renders heatmaps and polygons easily. |
| Heatmap layer | **leaflet.heat** | Simple density heatmap plugin. |
| Charts (rollup view) | **Recharts** | Clean, minimal, matches "classy not vibe-coded" aesthetic. |
| Styling | **Tailwind CSS** | Fast, consistent, avoids "unstyled hackathon look." |
| Hosting (demo) | Local (`localhost`) or Vercel (frontend) + local FastAPI (screen-recorded) | No need to deploy publicly for a video submission. |

---

## 3. Data Model

### 3.1 `branches`
| Field | Type | Notes |
|---|---|---|
| branch_id | string | PK |
| name | string | e.g., "Andheri Branch" |
| city | string | |
| state | string | |
| lat, lng | float | Branch center coordinate |
| service_radius_km | float | Operating radius assumption |

### 3.2 `officers`
| Field | Type | Notes |
|---|---|---|
| officer_id | string | PK |
| branch_id | string | FK |
| name | string | Synthetic |
| daily_capacity | int | Max visits/day (assumption: 8–12) |
| status | enum | active / on_leave |

### 3.3 `leads` (customers to be visited)
| Field | Type | Notes |
|---|---|---|
| lead_id | string | PK |
| branch_id | string | FK |
| lat, lng | float | Customer location |
| priority_score | float | 0–1 (e.g., loan value, urgency) |
| status | enum | pending / visited / stale (unvisited > N days) |
| pincode | string | For human-readable zone grouping |

### 3.4 `visit_logs` (synthetic historical data — to demonstrate "before" state)
| Field | Type | Notes |
|---|---|---|
| log_id | string | PK |
| officer_id | string | FK |
| lead_id | string | FK |
| date | date | |
| lat, lng | float | Snapshot of visit location |

### 3.5 `allocations` (generated output)
| Field | Type | Notes |
|---|---|---|
| allocation_id | string | PK |
| branch_id | string | FK |
| officer_id | string | FK |
| lead_id | string | FK |
| date | date | |
| zone_id | int | Cluster/zone assigned |
| rank | int | Visit order within officer's day |
| status | enum | `proposed` / `approved` — set to `proposed` on generation, flipped to `approved` when the Branch Manager confirms (F7). Only `approved` allocations appear on the Sales Officer's "My Day" view. |
| adjusted | boolean | `true` if a manager manually moved this lead to a different officer than the algorithm proposed — lets us show "X manual overrides" as a metric, which is a nice trust-signal stat for the demo. |

### 3.6 `visits` (officer field updates)
| Field | Type | Notes |
|---|---|---|
| visit_id | string | PK |
| allocation_id | string | FK |
| officer_id | string | FK |
| lead_id | string | FK |
| status | enum | `visited_converted` / `visited_not_interested` / `attempted_no_answer` |
| timestamp | datetime | When the officer logged the update |
| notes | string (optional) | Free text |

---

## 4. Core Algorithm — Territory Zoning & Allocation

### Step 1: Synthetic Data Generation (for demo realism)
- Generate lead coordinates using **Gaussian clusters** around real Mumbai/Maharashtra localities (business districts = dense clusters; outskirts = sparse, uniform scatter) to mimic realistic customer distribution.
- Generate a **"before" visit log** by randomly (with bias) assigning historical visits — deliberately injecting overlap (multiple officers hitting the same pincode) and gaps (some pincodes never visited) to make the "problem" visible in the demo.

### Step 2: Balanced Clustering (Zoning Engine)
- Use **capacity-constrained k-means** (k = number of active officers in a branch):
  1. Run standard k-means on lead lat/lng to get `k` initial centroids.
  2. Iteratively reassign leads so each cluster size ≤ officer's `daily_capacity`, using a greedy balancing pass (assign closest available slot; overflow leads go to next-nearest under-capacity cluster).
  3. Weight cluster assignment by `priority_score` so high-priority leads are placed first.
- Output: each officer gets a **geographically compact, non-overlapping zone** sized to their capacity.

### Step 3: Overlap & Gap Detection
- **Overlap:** group `visit_logs` by pincode + date; flag pincodes visited by **> 1 distinct officer** within the same day/week window.
- **Gap:** compute all pincodes with lead activity; flag any with **zero visits** in the trailing N days (e.g., 7 or 14 days).
- Both are computed for the **"before"** (historical) dataset to show the problem, and recomputed as **near-zero** after CoverIQ's allocation to show the fix.

### Step 4: Daily Allocation Output
- For each officer: ordered list of leads (nearest-neighbor route ordering within their zone, priority-weighted), capped at `daily_capacity`.
- Persist to `allocations` table; this is what renders in the dashboard and map.

### Step 5: Metrics Computation
- **Coverage %** = (leads with `status=visited or allocated` / total active leads) per branch.
- **Overlap count** = distinct pincode-days with >1 officer (before vs. after).
- **Utilization variance** = standard deviation of visits-per-officer (before vs. after).

---

## 5. API Contract (FastAPI)

| Endpoint | Method | Description |
|---|---|---|
| `/branches` | GET | List all branches with summary stats |
| `/branches/{id}/officers` | GET | Officer roster for a branch |
| `/branches/{id}/leads` | GET | Active leads for a branch (for map rendering) |
| `/branches/{id}/allocation/generate` | POST | Runs zoning + allocation engine, returns today's allocation |
| `/branches/{id}/allocation/today` | GET | Fetch already-generated allocation |
| `/branches/{id}/coverage/before-after` | GET | Returns before/after heatmap data + metrics |
| `/branches/{id}/gaps` | GET | List of currently under-covered pincodes/zones |
| `/regions/summary` | GET | Rollup metrics across all branches |
| `/branches/{id}/allocation/{allocation_id}/reassign` | PATCH | Move a lead from one officer to another (drag-and-drop backing call). Body: `{ "lead_id": "...", "new_officer_id": "..." }`. Sets `adjusted=true` on that row. |
| `/branches/{id}/allocation/{date}/approve` | POST | Flips all `proposed` rows for that date to `approved`. This is what makes the allocation visible on officers' "My Day" view. |
| `/officers/{officer_id}/tasks` | GET | Returns the officer's **approved** allocation for today only (ranked lead list) — powers the "My Day" screen. Returns empty list if nothing approved yet. |
| `/visits` | POST | Officer logs a visit outcome. Body: `{ "allocation_id", "status", "notes"? }`. Writes to `visits` table; the Branch Manager dashboard picks this up on its next poll. |

**Example response — `/branches/{id}/allocation/generate`:**
```json
{
  "branch_id": "BR-014",
  "date": "2026-07-09",
  "officers": [
    {
      "officer_id": "OF-0231",
      "zone_id": 3,
      "assigned_leads": [
        {"lead_id": "L-9931", "lat": 19.0760, "lng": 72.8777, "priority": 0.82, "rank": 1},
        {"lead_id": "L-9944", "lat": 19.0781, "lng": 72.8790, "priority": 0.65, "rank": 2}
      ]
    }
  ],
  "metrics": {
    "coverage_pct": 94.2,
    "overlap_incidents": 0,
    "gap_zones_remaining": 2
  }
}
```

---

## 6. Frontend Component Map

| Component | Purpose |
|---|---|
| `<BranchSelector />` | Dropdown/search to pick a branch (demo: 3–5 seeded branches) |
| `<CoverageMap />` | Leaflet map; toggles between "Before" and "After" heatmap layers + officer zone polygons |
| `<AllocationTable />` | Per-officer list of assigned leads, capacity bar, visit order |
| `<MetricsPanel />` | Coverage %, overlap count, gap count — animated counters for demo polish |
| `<RegenerateButton />` | Triggers `/allocation/generate`; shows loading state + success toast |
| `<RegionalRollup />` | Cross-branch bar/line charts (Recharts) — coverage %, productivity delta |
| `<AllocationTable />` (extended) | Now drag-and-drop enabled (`dnd-kit` or `react-dnd`) — dragging a lead row onto a different officer card calls the `reassign` endpoint and updates local state optimistically. |
| `<ApproveBar />` | Sticky bottom/top bar on the dashboard: "3 leads manually reassigned · Approve Today's Allocation" primary button. Disabled state until first generation has run. |
| `<MyDayView />` (new, mobile-width page e.g. `/officer/[officerId]`) | Officer-facing screen: ranked task list, tap-to-expand customer card, "Start Navigation" button, 3-button visit status logger. Polls `/officers/{id}/tasks` on load; no auth complexity needed for demo — officer picked from a simple dropdown/URL param. |

### 6.1 Why a Responsive Web View, Not a Native App
The Manus-generated plan called for React Native with offline sync and push notifications. For this build:
- **Same stack, zero new tooling** — `<MyDayView />` is just another Next.js route rendered at mobile width; no separate build pipeline, app store, or device testing.
- **"Start Navigation"** doesn't need a native maps SDK — a simple deep link (`https://www.google.com/maps/dir/?api=1&destination={lat},{lng}`) opens the user's default maps app/browser and is functionally identical in a demo recording.
- **Push notifications and offline sync are simulated**, not real: the officer view polls the API every few seconds instead of using WebSockets/notifications. This is an explicit, stated assumption (add to `ASSUMPTIONS.md`) — real-time sync is flagged as Future Scope (§8).
- In the demo video, this screen is shown in a narrow browser window/device frame to read as "the mobile app" without the engineering overhead of actually building one.

---

## 7. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Allocation generation time | < 3 seconds for ~500 leads / 20 officers (demo scale) |
| Map render | Smooth interaction at ≤ 1,000 plotted points (cluster/marker-cluster if more) |
| Explainability | Every allocation decision traceable to: officer capacity, distance, priority score — no opaque ML |
| Code quality | Typed Python (Pydantic models), typed TS (interfaces for API responses) — signals "engineered," not vibe-coded |

---

## 8. Future Scope (mention in pitch, don't build)

- Real road-network travel time (OSRM/Google Directions API) instead of haversine distance.
- Live officer GPS check-in/check-out for real-time reallocation.
- Officer mobile app (React Native) for daily route + navigation.
- Reinforcement-learning-based long-term territory drift correction (adapting zones as customer density shifts over months).
- Integration with actual core banking/CRM lead source instead of synthetic data.
