# Implementation Plan
## CoverIQ — Build Schedule for AceN-Navadhan Hackathon

**Deadline:** 8:00 PM, July 9, 2026 (per hackathon rules)
**Available window:** ~24–28 hours from now
**Team size assumption:** 1 (solo) — plan is written so it also scales to a 2–4 person team by parallelizing marked tracks

---

## 0. Before You Write Any Code (30 min)

- [ ] Re-read Problem 1 statement once more; write your **assumptions list** into a `ASSUMPTIONS.md` file now (hackathon rule `c` explicitly requires this — don't leave it to the end).
- [ ] Decide your **demo scope**: 3–5 seeded branches (recommend real Maharashtra cities: Mumbai/Andheri, Thane, Pune, Nagpur, Nashik) — enough to make the Regional Rollup view meaningful without over-building data.
- [ ] Set up repo structure:
```
coveriq/
├── backend/        (FastAPI)
├── frontend/        (Next.js)
├── data/             (synthetic data generation scripts)
├── ASSUMPTIONS.md
└── README.md
```

---

## Phase 1 — Data Foundation (Hours 0–3)

**Goal:** Realistic synthetic dataset that makes the "before" problem visually obvious.

- [ ] Write a Python script (`data/generate_data.py`) that produces:
  - 5 branches with real-world lat/long (Andheri, Thane, Pune, Nagpur, Nashik).
  - 15–25 officers per branch, each with `daily_capacity` 8–12.
  - 150–300 leads per branch, generated as **Gaussian clusters** around known locality centers (not uniform random — uniform data won't visually demonstrate "dense area, ignored area" the way clustered data will).
  - Priority scores (skewed distribution — a few high-value leads, long tail of routine ones).
  - Synthetic **historical visit_logs** with deliberately injected overlap (force 3–4 officers to log visits in the same pincode) and deliberate gaps (leave 2–3 dense pincodes completely unvisited for 10+ days).
- [ ] Load into SQLite (or keep as JSON/pandas DataFrame in-memory if that's faster to iterate on — fine for hackathon scale).
- [ ] Sanity-check by plotting the raw data once (matplotlib scatter, throwaway script) to confirm clusters + gaps are visually obvious before building the real map.

**Checkpoint:** You can `SELECT` or load leads/officers/visit_logs for any branch and visually confirm the "before" mess exists in the data.

---

## Phase 2 — Backend Core (Hours 3–9)

**Goal:** Working API that returns real allocation + metrics, callable via curl/Postman before any frontend exists.

- [ ] FastAPI project scaffold, Pydantic models for all entities in TRD §3.
- [ ] Implement **balanced k-means zoning** (`services/zoning.py`):
  - Start with scikit-learn `KMeans(n_clusters=active_officer_count)`.
  - Add greedy capacity-balancing pass (reassign overflow leads to nearest under-capacity cluster).
  - Unit-test with a small synthetic case (e.g., 20 leads / 4 officers, capacity 5 each) to confirm no cluster exceeds capacity.
- [ ] Implement **overlap/gap detection** (`services/coverage_metrics.py`) against `visit_logs`.
- [ ] Implement all endpoints from TRD §5. Test each with sample `curl` calls / FastAPI's auto `/docs` (Swagger) — this alone is a good sanity checkpoint.
- [ ] Implement `/regions/summary` rollup (simple aggregation across branches — do this now while data shapes are fresh in mind).
- [ ] Implement `reassign`, `approve`, `/officers/{id}/tasks`, and `/visits` endpoints (TRD §5) — these are small, mostly CRUD-level, and cheap to add now while you're already in the FastAPI models.

**Checkpoint:** Hitting `/branches/{id}/allocation/generate` in Swagger UI returns a sane JSON payload with non-overlapping zones and correct capacity respect. **Do not move to frontend until this checkpoint is solid** — a broken backend under a pretty frontend is the classic vibe-coded failure mode.

---

## Phase 3 — Frontend Shell + Map (Hours 9–17)

**Goal:** The visual core — this is where "classy, not vibe-coded" is won or lost.

- [ ] Next.js + Tailwind scaffold; install `react-leaflet`, `leaflet.heat`, `recharts`.
- [ ] Apply design tokens from UI/UX doc §2 as a Tailwind theme config (`tailwind.config.js`) — do this once, globally, rather than hardcoding hex values inline everywhere.
- [ ] Build `<CoverageMap />`:
  - Base layer: CartoDB Positron light tiles.
  - "Before" heatmap layer (`leaflet.heat`) fed by `visit_logs`.
  - "After" zone polygons — compute convex hulls (or simple buffered points) around each officer's assigned leads from the allocation response, colored by the Zone Mosaic palette.
  - Before/After segmented toggle control.
- [ ] Build top bar, branch selector, "Regenerate Allocation" button wired to the real API.
- [ ] Get the **staggered zone-morph animation** working (UI/UX §2.4) — this is your single highest-leverage polish item for the demo video; budget real time for it.
- [ ] Add `dnd-kit` (lighter than `react-dnd`) to the Allocation Table; wire drag-drop to the `/reassign` endpoint; add the "Adjusted" pill.
- [ ] Build the sticky **Approve Bar** and wire to `/approve` endpoint.

**Checkpoint:** Clicking "Regenerate Allocation" on a live branch visibly redraws the map from a messy "before" heatmap to a clean zone mosaic, backed by real backend output (not mocked). Manager can drag a lead between officers and approve the plan.

---

## Phase 4 — Dashboard Panels + Officer "My Day" View (Hours 17–21)

- [ ] `<MetricsPanel />` with animated count-up numbers, before/after deltas.
- [ ] `<AllocationTable />` with expandable per-officer lead lists (drag-drop already added in Phase 3).
- [ ] `<GapsPanel />` with the honest "queued for next cycle" framing for remaining edge cases.
- [ ] Build `<MyDayView />` at `/officer/[officerId]`: task list, expand-to-detail, "Start Navigation" deep link (`google.com/maps/dir/?api=1&destination=lat,lng`), 3-button visit status logger, empty state for "no approved allocation yet."
- [ ] Wire the manager dashboard to **poll** the officer/allocation endpoint every few seconds so visit updates from the officer view surface without a manual refresh (plain `setInterval` + fetch — no WebSockets needed for a demo).
- [ ] Pass over every screen against the **Accessibility & Polish Checklist** (UI/UX §5) — focus rings, loading states, empty states, number formatting. Cheap now, expensive to retrofit later.

**Checkpoint:** Full loop works live end-to-end: generate → drag-adjust → approve → officer sees it on "My Day" → officer logs a visit → manager dashboard reflects the update without a page reload.

---

## Phase 5 — Regional Rollup + EONET Integration (Optional Polish, Hours 21–23)

- [ ] `<RegionalRollup />` — Recharts grouped bar chart + the single hero stat frame.
- [ ] *(Only if ahead of schedule)* Simple secondary badge/panel: "External disaster feed: NASA EONET — 0 active events near [region]" — a small, honest integration rather than a core dependency. Not core to Problem 1, keep it lightweight.
- [ ] Skip EONET entirely, and consider trimming Regional Rollup to a single static chart, if Phase 4's end-to-end checkpoint isn't rock-solid by hour 21 — a fully working core loop beats a stretched scope every time in judging.

---

## Phase 6 — Recording, Assumptions Doc, Submission (Hours 23–25)

- [ ] Finalize `ASSUMPTIONS.md` — list every assumption from PRD §4 in plain language (hackathon explicitly rewards teams who state these clearly).
- [ ] Write a 1-page `README.md`: problem summary, approach, tech stack, how to run locally.
- [ ] Record the demo video following the **App Flow §5 script** (90–120 seconds, tight, no dead air):
  1. Problem framing (10s)
  2. Before state (10s)
  3. Live regenerate — money shot #1 (15s)
  4. Drag-adjust a lead (10s)
  5. Approve allocation (10s)
  6. Cut to officer "My Day," navigate + log a visit — money shot #2 (20s)
  7. Cut back to manager dashboard showing the live update (10s)
  8. Metrics jump (10s)
  9. Honest gaps view (10s)
  10. Regional rollup hero stat as closing frame (10s)
- [ ] Do **one dry run** of the recording before the final take — check audio, screen resolution, and that animations aren't janky when actually screen-captured (animation frame drops are common surprises during recording).
- [ ] Upload to Google Drive, set sharing to "Anyone with the link can view," and send **exactly one email** to `corphr@acen.app` with subject line **"Hackathon 2026 – DJSCE <team name>"** — per rule (h), do not send a second email unless correcting a genuine error, since only the last one before deadline counts.

---

## Time Buffer & Risk Management

| If you're behind schedule at... | Cut this first |
|---|---|
| Hour 12 | Drop the staggered zone-morph animation — instant redraw is fine, functionality > polish. |
| Hour 17 | Drop drag-and-drop reassignment — keep a simpler "Approve" button with no manual adjustment; still a complete story, just less interactive. |
| Hour 21 | Drop live polling between officer view and manager dashboard — show the two screens separately in the video instead of proving the live sync. |
| Hour 22 | Drop Regional Rollup view — single-branch dashboard + officer loop is still a complete, demoable story. |
| Hour 23 | Drop Gaps Panel as a separate screen — fold "gap count" into the existing Metrics Panel only, and drop EONET entirely (always optional). |

**Never cut:** the core Before/After map toggle, the live "Regenerate Allocation" moment, and the Officer "My Day" view — together these are the full thesis (plan → adjust → execute) and the sequence judges will remember most.

---

## Definition of Done (Submission Checklist)

- [ ] Working end-to-end demo: real backend, real (synthetic) data, real frontend — no hardcoded/faked screenshots pretending to be live.
- [ ] Assumptions clearly documented per hackathon rule (c).
- [ ] Video recorded, uploaded to Drive, sharing permissions set correctly.
- [ ] One email sent to `corphr@acen.app` with the exact required subject line format.
- [ ] Sent well before 8:00 PM July 9 deadline — do not cut it to the final minutes given upload/email steps can be slow.
