# Product Requirements Document (PRD)
## CoverIQ — Intelligent Field Coverage & Territory Optimization Platform

**Prepared for:** AceN-Navadhan Hackathon 2026 (Problem 1: The Coverage Gap)
**Team:** [Your Team Name]
**Version:** 1.0
**Date:** July 2026

---

## 1. Problem Statement

A financial institution operates **120 branches** across multiple states with **2,500+ sales officers** acquiring customers via home/workplace visits. Despite a **35% increase in headcount**, total customer visits have stayed flat. Internal audits reveal:

- Officers unknowingly **overlap** in the same neighborhoods.
- Large geographic areas receive **little to no coverage**.
- Branch Managers spend **~2 hours every morning** manually building allocations using spreadsheets, local knowledge, and phone calls.
- Customers still report **never being contacted**, despite more officers on the ground.

**Business constraint:** Improve productivity **without increasing headcount**.

---

## 2. Goals & Objectives

| Goal | Description |
|---|---|
| **G1 — Eliminate Overlap** | Ensure no two officers are redundantly covering the same micro-area on the same day. |
| **G2 — Maximize Coverage** | Systematically surface underserved zones and route officers there. |
| **G3 — Automate Allocation** | Reduce Branch Manager's daily planning time from ~2 hours to under 5 minutes. |
| **G4 — Transparency** | Give management a live, visual, auditable view of who is covering what, and where the gaps are. |
| **G5 — No Headcount Increase** | All gains must come from smarter routing of the *existing* 2,500 officers. |

### Non-Goals (Out of Scope for Hackathon)
- Real-time GPS tracking of officers in the field (we simulate/assume check-ins).
- Native mobile app for officers (a responsive web view is sufficient for demo).
- Integration with the institution's actual core banking / CRM systems (mocked with synthetic data).
- Multi-state routing across real road networks (straight-line/geodesic distance is an acceptable assumption for v1).

---

## 3. Target Users & Personas

### Persona 1: Branch Manager (Primary)
- Manages 15–25 sales officers at a branch.
- Currently builds allocations manually every morning.
- **Needs:** A one-click daily allocation that's fair, non-overlapping, and covers priority zones.

### Persona 2: Regional/Senior Management (Secondary)
- Oversees multiple branches; wants productivity without added cost.
- **Needs:** A dashboard showing coverage %, overlap incidents, and officer utilization across branches/regions.

### Persona 3: Sales Officer (Tertiary, referenced not built)
- Receives daily assigned zone/leads.
- **Needs (future):** A simple mobile view of "here's where you go today."

---

## 4. Key Assumptions (to be stated explicitly, per hackathon rules)

1. Customer/lead locations are available as **lat/long coordinates** (synthetically generated for the demo, modeled to reflect realistic urban density patterns — e.g., dense clusters in business districts, sparser in outskirts).
2. Each branch has a **fixed roster of officers** with a **daily capacity** (e.g., max visits/day, working radius).
3. "Coverage" is measured by **area/lead density addressed** relative to total addressable leads in a branch's territory.
4. Travel is approximated using **straight-line (haversine) distance** rather than real road-network routing (acceptable simplification for a 24-hour build; flagged as a v2 improvement).
5. Historical visit data (which neighborhoods were visited on which days) is available or can be simulated to detect overlap patterns.
6. One officer is assigned to non-overlapping **zones/leads per day**; reallocation happens daily (not real-time intra-day).

---

## 5. Core Features (MVP for Hackathon Demo)

### F1. Territory Zoning Engine
Automatically partitions a branch's operating area into **non-overlapping zones**, one per officer, using clustering (e.g., k-means or grid-based Voronoi-style partitioning) balanced by lead density and officer capacity.

### F2. Daily Allocation Generator
Given today's active leads + officer roster, auto-generates a ranked, capacity-aware list of assigned leads per officer — replacing the manager's 2-hour manual process.

### F3. Coverage Heatmap (Before/After)
Visual map showing:
- **Before:** historical/manual coverage — overlapping hotspots + dead zones.
- **After:** optimized coverage — even distribution, gaps closed.

### F4. Overlap & Gap Detection
Flags specific neighborhoods/pincodes that are (a) being visited redundantly by 2+ officers, or (b) receiving zero coverage over a rolling period.

### F5. Manager Dashboard
Single-screen view per branch: today's allocation, coverage %, overlap count, gap count, and a one-click "Regenerate Allocation" action.

### F6. Regional Rollup View
Aggregated view across all branches for senior management — coverage %, officer utilization, productivity delta (visits per officer before vs. after).

### F7. Manual Adjustment & Approval Workflow (Branch Manager)
The auto-generated allocation is a **proposal, not a mandate**. Before it takes effect, the Branch Manager can:
- Review the proposed allocation on the map/table.
- **Drag-and-drop** a lead from one officer's list to another (e.g., local knowledge overrides the algorithm — a customer prefers a specific officer, or an officer is out sick).
- **Approve** the (possibly adjusted) allocation, which locks it in as "today's plan" and notionally pushes it to officers.

This closes the trust gap that a pure black-box auto-allocator would create — managers stay in control, the system assists rather than replaces judgment.

### F8. Sales Officer Daily View ("My Day")
An officer-facing screen (built as a responsive mobile-width web view, not a native app — see TRD for rationale) showing:
- Today's **approved**, ranked list of assigned leads.
- Tap-through to customer details (address, contact, notes).
- **"Start Navigation"** — deep-links to Google Maps with the destination pre-filled.
- **Update Visit Status** — Visited (Converted) / Visited (Not Interested) / Attempted (No Answer).
- Status updates reflect back into the Branch Manager's dashboard (near-real-time refresh), closing the loop between planning and execution.

---

## 6. Success Metrics (for Demo & Judging)

| Metric | Target (Demo) |
|---|---|
| Manual allocation time | 2 hrs → **< 30 seconds** (automated) |
| Overlap incidents (same-zone visits/day) | Reduce to **~0** in optimized view |
| Coverage of previously "dead zones" | **≥ 90%** of flagged gap areas assigned an officer |
| Officer utilization variance | Visits/officer standard deviation reduced by **≥ 40%** vs. manual baseline (simulated) |
| Headcount | **Unchanged** — 100% of gains from routing, not hiring |

---

## 7. User Stories

- *As a Branch Manager*, I want to click "Generate Today's Allocation" so that I don't have to manually plan territories every morning.
- *As a Branch Manager*, I want to see which neighborhoods are being ignored so I can course-correct before customers complain.
- *As a Regional Manager*, I want to compare coverage % across branches so I can identify which branches need process help, not more people.
- *As Senior Management*, I want a single number ("productivity uplift") I can report upward without hiring anyone new.
- *As a Branch Manager*, I want to override the system's suggestion for a specific customer so local knowledge isn't ignored.
- *As a Sales Officer*, I want a single ranked list of who to visit today, with one tap to navigate and one tap to log the outcome, so I'm not juggling a spreadsheet in the field.

---

## 8. Constraints & Risks

| Risk | Mitigation |
|---|---|
| No real customer/officer data | Generate realistic synthetic data (Indian city grid, plausible density patterns) and clearly label assumptions per hackathon rule (c). |
| 24-hour build window | Strict MVP scope; defer road-network routing, live GPS, and mobile app to "Future Scope" section of TRD. |
| Judges skeptical of "AI" claims | Keep the algorithm honest and explainable (clustering + capacity constraints), not a black box — this reads as more credible than an over-claimed "AI-powered" pitch. |

---

## 9. Differentiators (Why This Wins)

1. **Directly solves the stated business problem** — no scope creep, no vanity features.
2. **Visually compelling** — live before/after map is instantly understandable to non-technical judges in a 60–90 second recording.
3. **Explainable, not a black box** — clustering + constraints is defensible in the Round 3 architecture interview.
4. **Ties to "no headcount increase"** — directly addresses management's stated constraint, which most competing teams may overlook in favor of flashier but less relevant features.
