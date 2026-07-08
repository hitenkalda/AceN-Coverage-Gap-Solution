# App Flow Document
## CoverIQ — Screen-by-Screen & Interaction Flow

**Companion to:** PRD.md, TRD.md

---

## 1. High-Level User Journey

```
Login/Landing
     │
     ▼
Branch Overview (list/map of all branches)
     │
     ▼
Select Branch ──────────────► Branch Dashboard
                                    │
              ┌─────────────────────┼─────────────────────┐
              ▼                     ▼                     ▼
      Coverage Map View     Allocation Table View   Gaps & Overlap Panel
              │                     │                     │
              ▼                     ▼                     ▼
     Toggle Before/After   Per-Officer Detail      Drill into flagged zone
              │
              ▼
     Click "Regenerate Allocation"
              │
              ▼
     Loading state → New allocation rendered live
              │
              ▼
     Metrics Panel updates (coverage %, overlap, gaps)
              │
              ▼
  (Optional) Navigate to Regional Rollup View
```

---

## 2. Screen-by-Screen Breakdown

### Screen 1: Landing / Branch Overview
**Purpose:** Entry point; sets context that this is a multi-branch system (not a toy single-location demo).

- Header: "CoverIQ — Field Coverage Intelligence" + AceN-Navadhan style branding.
- A **map of India/Maharashtra** with seeded branch pins (3–5 branches for demo: e.g., Andheri, Thane, Pune, Nagpur).
- Sidebar list: branch name, city, officer count, **current coverage %** (color-coded: red < 70%, amber 70–85%, green > 85%).
- CTA per branch: "View Dashboard →"

*Demo narrative beat:* "Here's our multi-branch view — management can see at a glance which branches are struggling with coverage."

---

### Screen 2: Branch Dashboard (Core Screen)
**Purpose:** The Branch Manager's daily command center — this is where most of the demo lives.

**Layout (3 zones):**

1. **Top bar:** Branch name, date, officer count, "Regenerate Allocation" button (primary CTA, top-right).
2. **Left/main panel — Coverage Map:**
   - Leaflet map centered on branch service area.
   - Toggle switch: **"Before" (manual/historical)** ↔ **"After" (CoverIQ optimized)**.
   - Before: red-hot overlapping clusters + visibly empty/grey dead zones.
   - After: color-coded officer zone polygons (each officer = one color), evenly distributed, no overlap.
3. **Right panel — Metrics + Allocation:**
   - Metrics cards: Coverage %, Overlap Incidents, Gap Zones, Avg. Visits/Officer (before vs. after, shown as a delta with ↑/↓ arrow).
   - Below: scrollable **Allocation Table** — one row per officer, expandable to show their assigned lead list + capacity bar (e.g., "9/10 slots filled").

**Key interaction:** Clicking **"Regenerate Allocation"**:
- Button shows loading spinner + microcopy ("Optimizing 340 leads across 22 officers…")
- Map re-renders zones live (this is the "wow" moment for the video)
- Metrics cards animate to new values
- Toast: "Allocation generated in 1.8s — 0 overlaps, 96% coverage"
- Allocation is saved with `status: proposed` — it is a **suggestion**, not yet live for officers.

**New interaction — Manual Adjustment:**
- In the Allocation Table, the manager can **drag a lead row from one officer onto another officer's card**.
- The map and capacity bars update instantly to reflect the move; the moved lead is flagged (small "adjusted" badge) so it's clear this was a human override, not the algorithm's choice.
- A sticky **Approve Bar** appears once at least one allocation exists: *"3 leads manually reassigned · Approve Today's Allocation"* with a primary button.

**New interaction — Approve:**
- Clicking **"Approve Today's Allocation"** flips all rows to `status: approved`.
- Confirmation toast: *"Today's allocation approved — visible to all 22 officers now."*
- Only after this step does the allocation appear on any Sales Officer's "My Day" view (Screen 5).

---

### Screen 3: Gaps & Overlap Panel
**Purpose:** Directly answers management's original complaint — "which areas are being missed?"

- List/table of flagged zones: pincode, last visited date (or "Never"), nearest officer, priority score of unvisited leads there.
- "Before" state: long list of red-flagged gaps.
- "After" state: near-empty list — with a note like "2 zones remain low-priority and are queued for next cycle" (honest, not oversold).
- Map mini-view alongside each row showing the zone location.

---

### Screen 4: Regional Rollup View
**Purpose:** For senior management persona — the "prove this scales" screen.

- Bar chart: Coverage % across all 3–5 demo branches (before vs. after, grouped bars).
- Line chart: Officer utilization variance trend.
- Single hero stat, large and centered: **"+38% effective coverage, 0 new hires."**
- This screen exists specifically to hit the PRD's "no headcount increase" success criterion visually.

---

## 3. Screen 5: Sales Officer "My Day" View (Now In-Scope — Web, Mobile-Width)

**Purpose:** Closes the loop from "manager plans" to "officer executes" — this is what makes the demo feel like a complete product rather than just a planning tool.

**Access:** A simple officer picker (dropdown or `/officer/[officerId]` URL) — no real auth needed for the demo.

**Layout (single column, mobile-width):**
1. **Header:** Officer name, today's date, "X of Y visits complete" progress indicator.
2. **Task list:** Ranked cards, one per assigned lead — customer name (or lead ID), address snippet, priority dot, current status badge.
3. **Tap a card → expanded detail:** full address, contact info (synthetic), any notes, and two buttons:
   - **"Start Navigation"** → deep-links to Google Maps (`/maps/dir/?api=1&destination=lat,lng`) in a new tab.
   - **Status selector** — three buttons: *Visited (Converted)* / *Visited (Not Interested)* / *Attempted (No Answer)*. Tapping one logs the visit and collapses the card back into the list with an updated badge.
4. **Empty state:** *"No allocation approved yet for today — check back after your Branch Manager approves the plan."* (Handles the case where the manager hasn't hit Approve yet — an honest, non-broken-looking state.)

**Interaction loop back to Screen 2:** When an officer logs a visit, the Branch Manager's Allocation Table (Screen 2) picks it up on its next poll (every few seconds) and updates that officer's row with a small "✓ 4/9 visited" indicator — a lightweight, believable version of "real-time" for the demo without building real push infrastructure.

**Demo framing:** Show this screen in a narrow browser window (phone-sized) right after the manager clicks "Approve" on the main dashboard — cutting between the two screens sells the end-to-end story in the video.

---

## 4. Empty/Edge States (shows engineering maturity, not vibe-coded)

| Scenario | Handling |
|---|---|
| Branch with no active leads today | Dashboard shows "No pending leads for this branch today" instead of blank map. |
| Officer at 0% capacity (on leave) | Excluded from zoning; flagged in Allocation Table as "Unavailable." |
| Allocation generation takes > expected | Loading state with progress microcopy, not a frozen UI. |
| All zones already at 100% coverage | Metrics panel shows a green "Fully Covered" state instead of an empty gaps list looking broken. |

---

## 5. Demo Video Script Alignment (90–120 sec, updated for the full loop)

1. **(0–10s)** Landing screen — "Here's the problem: 120 branches, uneven coverage, no more hires allowed."
2. **(10–20s)** Branch Dashboard, "Before" toggle — show overlap hotspots + dead zones.
3. **(20–35s)** Click "Regenerate Allocation" live — map redraws into clean, balanced zones. Money shot #1.
4. **(35–45s)** Drag one lead from an overloaded officer to another — show the "adjusted" badge and capacity bars update live. Sells the "human stays in control" story.
5. **(45–55s)** Click "Approve Today's Allocation" — confirmation toast.
6. **(55–75s)** Cut to "My Day" view (narrow window) — officer sees the approved list, taps "Start Navigation" (Google Maps opens), logs a visit as "Converted." Money shot #2 — this is the end-to-end loop closing.
7. **(75–85s)** Cut back to manager dashboard — the officer's row now shows the updated visit count, proving the loop is live, not staged.
8. **(85–100s)** Metrics panel — coverage jumps from ~62% to ~95%, overlap incidents drop to 0.
9. **(100–110s)** Gaps panel — show remaining honest edge cases (not overselling to 100%).
10. **(110–120s)** Regional Rollup — "+38% coverage, 0 new hires" hero stat as closing frame.

*If time-constrained, steps 4–7 (adjust/approve/officer loop) are the highest-value addition over the original script — prioritize keeping these over trimming to fit 90s exactly.*
