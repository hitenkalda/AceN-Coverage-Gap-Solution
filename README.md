# CoverIQ — Field Coverage Intelligence

**Hackathon submission for AceN-Navadhan Problem 1: "The Coverage Gap"**

A financial institution with 120+ branches and 2,500+ sales officers discovered that despite a **35% headcount increase**, total customer visits stayed flat. Officers were overlapping in some neighborhoods while ignoring others. Branch Managers spent ~2 hours every morning manually building territory plans using spreadsheets and phone calls.

**CoverIQ** is an allocation engine that solves this: it auto-generates non-overlapping, capacity-aware officer territories, lets Branch Managers review/adjust/approve the plan, and gives Sales Officers a simple daily task view to execute it.

**Key result:** ~40pp average coverage uplift, 0 overlaps, 0 new hires.

---

## Features

### Branch Manager Dashboard (`/branch/[branchId]`)

| Feature | Description |
|---|---|
| **Before/After Map** | Toggle between historical overlap heatmap (red hotspots = wasted effort) and algorithm-generated zone mosaic (clean, non-overlapping territories) |
| **One-Click Regenerate** | Runs capacity-balanced KMeans clustering on all addressable leads — generates an optimized plan in under 2 seconds |
| **Drag-and-Drop Adjust** | Use `dnd-kit` to reassign any lead between officers. Reassigned leads get an "adjusted" badge for audit transparency |
| **Metrics Panel** | Animated counters for coverage %, overlap incidents, gap zones remaining, and utilization variance with before/after delta arrows |
| **Gaps & Overlap Panel** | Detailed per-pincode gap analysis showing last visit date, lead count, max priority, and nearest officer |
| **Approve & Publish** | One-click approval flips the plan to `approved` status, making it visible to officers on their "My Day" view |

### Sales Officer "My Day" (`/officer/[officerId]`)

- Ranked task list (nearest-neighbor route ordering within zone)
- Priority color coding (red/amber/gray dots)
- **Start Navigation** — deep-links to Google Maps directions to the lead's location (no API key needed)
- **Visit status logging** — three outcomes: Visited (Converted), Visited (Not Interested), Attempted (No Answer)
- **Empty state** — shows "No allocation approved yet" when the manager hasn't published the plan
- **Live polling** — manager dashboard picks up visit updates without manual refresh

### Regional Rollup (`/regions`)

- **Hero stat:** "+X% coverage, 0 new hires" — the headline result
- **Grouped bar chart:** Coverage % before vs after per branch (Recharts)
- **Utilization variance line chart:** Standard deviation of workloads before vs after (lower = more balanced)
- **Branch breakdown table:** Per-branch stats with color-coded tier indicators and before→after deltas

### Landing Page (`/`)

- Multi-branch overview with coverage %, officer/lead counts, and color-coded tier badges (red < 70%, amber 70-85%, green > 85%)

---

## Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| Backend | **FastAPI (Python 3.9+)** | Modern, typed, async-ready REST framework |
| Clustering | **scikit-learn KMeans** + greedy capacity balancing | No training needed, explainable, deterministic |
| Geo distance | **haversine** (via `geopy` or inline) | Lightweight, no GIS server dependency |
| Data store | **SQLite** | Zero-ops, single-file, sufficient for demo scale |
| Frontend | **Next.js 14 (App Router)** + React | TypeScript, server components for data fetching |
| Styling | **Tailwind CSS** with custom design tokens | Consistent, fast iteration |
| Map | **Leaflet** + **react-leaflet** + **leaflet.heat** | Free, no API key, supports heatmaps + polygons |
| Charts | **Recharts** | Clean, responsive bar/line charts for rollup |
| Drag & drop | **@dnd-kit** | Lightweight, accessible, well-maintained |
| Voronoi | **d3-delaunay** | Computes zone mosaic cells from lead coordinates |

---

## How to Run

### Prerequisites

- **Python 3.9+** with `pip`
- **Node.js 18+** with `npm`
- (Optional) A terminal that can run two parallel processes

### 1. Install dependencies

```bash
# Backend
cd backend
pip install -r requirements.txt
cd ..

# Frontend
cd frontend
npm install
cd ..
```

### 2. Start the Backend (FastAPI)

```bash
# From the project root
python -m uvicorn backend.main:app --port 8000
```

The API serves at `http://localhost:8000` — Swagger docs at `http://localhost:8000/docs`.

### 3. Start the Frontend (Next.js)

```bash
# In a separate terminal
cd frontend
npm run dev
```

The app serves at `http://localhost:3000`.

### 4. Open in browser

| URL | Purpose |
|---|---|
| `http://localhost:3000` | Landing page — branch overview |
| `http://localhost:3000/branch/BR-001` | Andheri Branch Dashboard |
| `http://localhost:3000/regions` | Regional Rollup (cross-branch charts) |
| `http://localhost:3000/officer/OF-001` | Sales Officer "My Day" view |
| `http://localhost:8000/docs` | API Swagger documentation |

---

## Demo Walkthrough (90-second script)

1. **Landing page** — "5 branches, uneven coverage, no more hires allowed"
2. **Branch Dashboard** — toggle to "Before" heatmap showing overlap + dead zones
3. **Click "Regenerate Allocation"** — map redraws into clean zone mosaic (money shot)
4. **Drag a lead** between officers — "adjusted" badge + capacity bars update live
5. **Click "Approve"** — allocation published to officers
6. **Cut to `/officer/[id]`** — ranked task list, tap for detail, Start Navigation, log a visit
7. **Return to dashboard** — visit count updated via polling (no manual refresh)
8. **Metrics panel** — animated counters showing coverage jump, overlap drop to 0
9. **Gaps panel** — remaining honest edge cases (not oversold)
10. **Regional Rollup** — "+40% coverage, 0 new hires" as closing frame

---

## Project Structure

```
Ace N/
├── backend/
│   ├── main.py                       # FastAPI app — all 12+ endpoints
│   ├── models.py                     # Pydantic models (request/response types)
│   ├── db.py                         # SQLite connection utility
│   ├── requirements.txt
│   ├── test_zoning.py                # 4 unit tests for the zoning engine
│   └── services/
│       ├── zoning.py                 # KMeans + capacity balancing + pincode cohesion
│       ├── coverage_metrics.py       # Overlap/gap/utilization computations
│       └── allocation_service.py     # Orchestration: load → zone → persist → metrics
│
├── frontend/
│   ├── src/
│   │   ├── app/                      # Next.js App Router pages
│   │   │   ├── page.tsx              # Landing (branch overview)
│   │   │   ├── layout.tsx            # Root layout with fonts
│   │   │   ├── branch/[branchId]/    # Branch Dashboard
│   │   │   ├── officer/[officerId]/  # Sales Officer "My Day"
│   │   │   └── regions/              # Regional Rollup
│   │   ├── components/
│   │   │   ├── Dashboard.tsx          # Main orchestrator
│   │   │   ├── CoverageMap.tsx        # Leaflet map with heatmap + Voronoi zones
│   │   │   ├── MetricsPanel.tsx       # Animated metric counters with delta arrows
│   │   │   ├── AllocationTable.tsx    # dnd-kit drag-drop reassignment
│   │   │   ├── GapsPanel.tsx          # Per-pincode gap analysis table
│   │   │   ├── ApproveBar.tsx         # Sticky approve bar
│   │   │   ├── TopBar.tsx             # Header with regenerate button
│   │   │   ├── MyDayView.tsx          # Officer task list + visit logging
│   │   │   ├── RegionalRollup.tsx     # Recharts bar/line charts + hero stat
│   │   │   └── Toast.tsx              # Auto-dismissing notifications
│   │   └── lib/
│   │       ├── api.ts                 # Typed API client (12 methods matching TRD §5)
│   │       ├── colors.ts              # Zone palette, tier colors, priority colors
│   │       ├── hull.ts                # Convex hull computation for zone polygons
│   │       └── voronoi.ts             # d3-delaunay Voronoi cell computation
│   ├── package.json
│   ├── tailwind.config.ts             # Design tokens (colors, fonts, shadows)
│   └── tsconfig.json
│
├── data/
│   ├── generate_data.py               # Synthetic data generator
│   ├── plot_check.py                  # Matplotlib sanity check for data quality
│   ├── coveriq.db                     # Pre-generated SQLite database
│   └── seed.json                      # Seed data snapshot
│
├── 01_PRD.md                          # Product Requirements Document
├── 02_TRD.md                          # Technical Requirements Document
├── 03_App_Flow.md                     # Screen-by-screen flow + demo script
├── 04_UI_UX_Design.md                 # Design tokens, component specs, visual direction
├── 05_Implementation_Plan.md          # Build schedule with checkpoints
├── ASSUMPTIONS.md                     # Explicit assumptions per hackathon rule (c)
├── CLAUDE.md                          # Agent context for AI-assisted development
└── README.md                          # This file
```

---

## API Overview

| Endpoint | Method | Description |
|---|---|---|
| `/branches` | GET | List all branches with summary stats |
| `/branches/{id}/officers` | GET | Officer roster for a branch |
| `/branches/{id}/leads` | GET | Active leads for a branch |
| `/branches/{id}/allocation/generate` | POST | Run zoning engine → return allocation plan |
| `/branches/{id}/allocation/today` | GET | Fetch the current day's plan (no re-run) |
| `/branches/{id}/coverage/before-after` | GET | Heatmap + metrics for both states |
| `/branches/{id}/gaps` | GET | Under-covered pincodes with detail |
| `/branches/{id}/allocation/{id}/reassign` | PATCH | Drag-and-drop lead reassignment |
| `/branches/{id}/allocation/{date}/approve` | POST | Publish plan to officers |
| `/regions/summary` | GET | Cross-branch aggregate metrics |
| `/officers/{id}/tasks` | GET | Officer's approved task list for today |
| `/visits` | POST | Log a visit outcome |

---

## Zoning Algorithm

1. **KMeans clustering** (scikit-learn) on lead lat/lng → k = number of active officers
2. **Officer-zone matching** — largest zone paired with highest-capacity officer
3. **Priority-first greedy assignment** — high-priority leads placed first into nearest zone with a free slot
4. **Pincode cohesion pass** — split pincodes consolidated into the majority zone when capacity permits
5. **Nearest-neighbor route ordering** within each officer's assigned zone

---

## Key Design Decisions

- **Capacity-constrained clustering** ensures no officer gets more leads than they can handle in a day
- **No real maps API** — Google Maps deep links (`maps/dir/?api=1&destination=lat,lng`) work without an API key
- **No WebSockets** — officer/manager sync uses `setInterval` polling (explicitly acceptable per TRD §6.1)
- **No authentication** — branch and officer selected via URL param / dropdown (demo scope)
- **SQLite instead of PostGIS** — zero configuration, sufficient for 5 branches / 100 officers

---

## Team

Built for the **AceN-Navadhan Hackathon 2026** by DJSCE.
