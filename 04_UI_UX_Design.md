# UI/UX Design Document
## CoverIQ — Visual Design System & Interface Spec

**Companion to:** PRD.md, TRD.md, App_Flow.md
**Design intent:** This is an **operations console for a financial institution** — it should read as a serious, trustworthy internal tool a Branch Manager would actually be handed, not a hackathon toy. Precision over decoration.

---

## 1. Design Direction

**Concept: "The Coverage Console."**
The product's entire value proposition is spatial — turning a mess of overlapping visits and dead zones into a clean, legible territory map. So the map *is* the hero, not a supporting widget bolted onto a generic dashboard template. Everything else in the UI is quiet scaffolding around it.

**Signature element:** The **Zone Mosaic** — when an allocation is generated, each officer's territory renders as a distinct, flat-colored polygon on the map, like a stained-glass partition of the city. This mosaic is the single most memorable visual in the product: judges should recognize a CoverIQ screenshot instantly by this pattern alone.

We deliberately avoid the current AI-generated-design defaults: no cream-background/serif/terracotta combo, no near-black-with-neon-accent look, no hairline-rule broadsheet layout. Instead: a **cool, structured "control room" palette** — it should feel closer to an air-traffic-control or logistics-dispatch console than a marketing site, because that's what this actually is.

---

## 2. Design Tokens

### 2.1 Color Palette

| Token | Hex | Usage |
|---|---|---|
| `--ink-900` | `#0F1A2B` | Primary text, top bar background |
| `--slate-700` | `#334155` | Secondary text |
| `--slate-200` | `#E2E8F0` | Borders, dividers |
| `--canvas` | `#F7F9FC` | App background (cool off-white, not cream) |
| `--surface` | `#FFFFFF` | Cards, panels |
| `--signal-blue` | `#2563EB` | Primary actions ("Regenerate Allocation"), active states |
| `--coverage-green` | `#0F9D6C` | Positive metrics, "covered" states |
| `--gap-amber` | `#D97706` | Warnings, amber-tier coverage (70–85%) |
| `--overlap-red` | `#DC2626` | Overlap incidents, red-tier coverage (<70%), "Before" hotspots |

**Officer Zone Mosaic palette** (distinct, desaturated-but-legible hues so up to ~12 zones stay visually distinguishable on one map):
`#3B82F6` `#14B8A6` `#8B5CF6` `#F59E0B` `#EC4899` `#22C55E` `#6366F1` `#F97316` `#06B6D4` `#A855F7` `#84CC16` `#EF4444`

### 2.2 Typography

| Role | Typeface | Notes |
|---|---|---|
| Display / Headlines | **IBM Plex Sans** (SemiBold/Bold) | Technical, structured, engineered feel — fits an ops console, not a marketing page. |
| Body | **Inter** (Regular/Medium) | Neutral, highly legible at small sizes for dense data tables. |
| Data / Numeric (metrics, coordinates, IDs) | **IBM Plex Mono** | Tabular figures for metrics cards and lead/officer IDs — reinforces "this is a precise instrument," a deliberate departure from generic sans-only dashboards. |

**Type scale:** 12 / 14 / 16 / 20 / 28 / 40px, with Plex Mono used at 14–28px specifically for metric values (e.g., "94.2%" in mono reads as measured/instrumented, not decorative).

### 2.3 Layout & Spacing

- 8px base spacing unit.
- 12-column grid on desktop; map panel spans 8 columns, right rail spans 4.
- Border radius: **6px** (small, structured — not the rounded/soft "app-store" look; reinforces console feel).
- Elevation: flat design, one subtle shadow tier only (`0 1px 3px rgba(15,26,43,0.08)`) for cards — avoid heavy drop shadows or glassmorphism, which read as templated.

### 2.4 Motion

- **Allocation regeneration** is the one moment that earns real animation: zone polygons should morph/redraw with a ~600ms ease, color-fading in zone by zone (staggered 40ms per zone) rather than an instant snap — this is the "wow" moment and deserves orchestration.
- Metric counters animate numerically (count-up) over ~800ms when values change.
- Everything else — hovers, panel switches, toggles — uses a fast, restrained 150ms ease, no bounce/spring effects. Restraint elsewhere makes the regeneration moment land harder.
- Respect `prefers-reduced-motion`: fall back to instant state changes.

---

## 3. Component Specifications

### 3.1 Top Bar
- Height 64px, `--ink-900` background, white text.
- Left: CoverIQ wordmark (Plex Sans SemiBold) + current branch name (Inter, `--slate-200`).
- Right: Date, officer count badge, primary button **"Regenerate Allocation"** (`--signal-blue`, white text, 6px radius).

### 3.2 Coverage Map (hero component)
- Full-bleed Leaflet map, `--canvas` base tiles (use a light, low-saturation basemap — CartoDB Positron style — so the zone mosaic colors are what pops, not the basemap).
- **Before/After toggle:** segmented control, top-left of map, two states: "Manual (Before)" / "CoverIQ (After)" — label it in plain language, not jargon.
- **Before state:** heatmap layer (red-to-transparent gradient) showing visit density overlap; dead zones rendered as visibly flat/uncolored.
- **After state:** flat-colored zone polygons (Zone Mosaic palette), one per officer, with a thin `--slate-200` stroke between zones for legibility. Hovering a zone highlights it and dims others to 40% opacity.
- Legend, bottom-left: small, unobtrusive, mono-spaced officer count per zone color.

### 3.3 Metrics Panel (right rail, top)
Four compact cards in a 2×2 grid:
1. **Coverage %** — large Plex Mono numeral, color-coded (green/amber/red per PRD thresholds), small before→after delta arrow beneath.
2. **Overlap Incidents** — numeral + trend arrow.
3. **Gap Zones** — numeral + "View list →" link into Gaps Panel.
4. **Avg Visits/Officer** — numeral, small sparkline (Recharts) showing before/after distribution shape.

### 3.4 Allocation Table (right rail, below metrics)
- Compact row-per-officer: avatar-less identicon (colored circle matching their zone color — reinforces the mosaic mapping), name, capacity bar (`filled/total`, e.g., "9/10"), expand chevron.
- Expanded state: nested list of assigned leads, each with priority indicator (small filled dot: high=`--overlap-red`, medium=`--gap-amber`, low=`--slate-200`) and visit rank number.
- Table uses **Plex Mono for all numeric columns** (capacity, rank, IDs) and Inter for names — consistent with the "instrument panel" reading.

### 3.5 Gaps & Overlap Panel
- Simple, dense data table: Zone/Pincode | Last Visited | Priority | Nearest Officer.
- Rows sorted by "days since last visit" descending — most urgent gap on top.
- Empty state (all covered): a single centered `--coverage-green` checkmark + "All zones covered for today" — quiet, not celebratory/confetti (keeps the console tone consistent).

### 3.5b Allocation Table — Drag-and-Drop & Approval States
- Dragging a lead row: row lifts with a subtle shadow + 2° rotation (a common, light drag affordance — keep it understated, not playful/bouncy, to stay consistent with the console tone).
- Valid drop target (another officer's card): card border highlights in `--signal-blue`.
- After drop: the moved lead shows a small `--gap-amber` "Adjusted" pill next to its rank number — a quiet, permanent visual marker that a human overrode the algorithm here.
- **Approve Bar:** sticky, full-width, `--ink-900` background (same as top bar, so it reads as a system-level action, not a page element) — left side shows adjustment count in Plex Mono, right side the primary "Approve Today's Allocation" button. Disabled/greyed state before any allocation has been generated.

### 3.5c Sales Officer "My Day" View (Mobile-Width Web)
Deliberately **simpler and calmer** than the manager dashboard — this is a field tool used standing up, glanced at between visits, not analyzed at a desk.
- Single-column card list, generous tap targets (min 44px height), `--canvas` background.
- Each task card: left edge colored bar matching the officer's zone color (visual continuity with the manager's map), customer name, address snippet, small priority dot, status badge (empty/grey until logged).
- Expanded card: two large, clearly labeled buttons — **"Start Navigation"** (`--signal-blue`, filled) and a 3-way status segmented control below it (`--coverage-green` / `--slate-700` / `--gap-amber` for Converted / Not Interested / No Answer respectively).
- Progress header: "4 of 9 visits complete" in Plex Mono, with a thin progress bar in `--coverage-green` — the one piece of gamification-adjacent feedback we allow, since it's functional (orientation) rather than decorative (points/badges), which we've explicitly excluded per PRD non-goals.
- Empty state (no approved allocation yet): centered icon + calm copy, per App Flow §3 — no spinner-forever, no error styling.

### 3.6 Regional Rollup View
- Grouped bar chart (Recharts): coverage % per branch, before vs. after bars side-by-side in `--overlap-red`/`--coverage-green`.
- One large hero stat, centered, Plex Sans Bold at 40px: e.g. **"+38% effective coverage · 0 new hires"** — this is the single frame a judge should screenshot.

---

## 4. Responsive Behavior

- **Desktop (primary, ≥1280px):** full 12-column layout as described.
- **Tablet (768–1279px):** right rail collapses below map (stacked), metrics panel becomes a horizontal scroll row of cards.
- **Mobile (<768px):** not a build priority for the hackathon (this is a manager/ops tool, demoed on a laptop screen recording), but ensure the map + metrics don't visually break if judges open the link on a phone — stack everything vertically, hide the allocation table behind a "View Allocations" sheet toggle.

---

## 5. Accessibility & Polish Checklist (signals "engineered," not vibe-coded)

- [ ] All interactive elements have visible keyboard focus rings (`--signal-blue`, 2px offset).
- [ ] Color is never the *only* signal — coverage tiers also use text labels ("Low/Medium/High"), not just red/amber/green dots, for colorblind accessibility.
- [ ] Contrast ratio ≥ 4.5:1 for all body text against backgrounds.
- [ ] Loading states for every async action (never a frozen button or blank panel).
- [ ] Empty states have explicit, calm copy — never a raw blank div.
- [ ] Numbers are never crammed — use `Intl.NumberFormat`-style formatting (e.g., "2,500 officers," not "2500officers").

---

## 6. Copy & Microcopy Guidelines

- Buttons describe the action, not the mechanism: **"Regenerate Allocation"**, not "Run Algorithm" or "Submit."
- Toasts confirm outcome plainly: *"Allocation generated — 0 overlaps, 96% coverage."*
- Errors/edge cases speak in the system's voice, factually: *"No active leads for this branch today"* — not an apology, not a vague "Something went wrong."
- Avoid overselling: if 2 zones remain uncovered after optimization, say so plainly ("2 low-priority zones queued for next cycle") rather than inflating to a false 100%. This restraint is itself a credibility signal to judges and to the Round 3 interview panel.
