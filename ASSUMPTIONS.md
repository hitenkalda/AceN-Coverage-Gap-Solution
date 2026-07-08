# Assumptions — CoverIQ (AceN-Navadhan Hackathon 2026, Problem 1: The Coverage Gap)

Per hackathon rule (c), we've made the following assumptions where real data/systems weren't available, and are stating them explicitly.

## Data Assumptions
1. **Customer/lead locations** are represented as latitude/longitude coordinates. For the demo, these are synthetically generated using clustered distributions around real Maharashtra localities (e.g., business districts = dense clusters, outskirts = sparse) to realistically mimic urban customer density patterns, since we don't have access to the institution's actual customer database.
2. **Officer rosters and daily capacity** (max visits/day) are synthetically generated per branch, with capacity assumed in the 8–12 visits/day range based on typical field sales workloads.
3. **Historical visit logs** (used to demonstrate the "before" state) are synthetically generated with deliberately injected overlap and coverage gaps, to realistically represent the reported symptoms (officers unknowingly duplicating visits, some areas never covered) described in the problem statement.
4. **Lead priority scores** are synthetic, generated as a skewed distribution (few high-value leads, long tail of routine ones) rather than derived from real loan-value or urgency data.

## Technical/Modeling Assumptions
5. **Travel distance is approximated using straight-line (haversine) distance**, not real road-network travel time. This is a reasonable simplification for a 24-hour build; real road-network routing (e.g., via OSRM or a maps API) is flagged as a Future Scope item.
6. **Reallocation happens once daily**, not in real time intra-day. If an officer's circumstances change mid-day (e.g., unexpected unavailability), that's handled in the next day's regeneration, not live rerouting.
7. **"Coverage"** is defined as the percentage of active leads that have been assigned to an officer (allocated or visited) within a rolling period, relative to total leads in a branch's territory.
8. **Push notifications and real-time sync** between the Sales Officer's app and the Branch Manager's dashboard are simulated via short-interval polling rather than true push/WebSocket infrastructure — acceptable for demo purposes; flagged as Future Scope for production.

## Scope Assumptions
9. **No integration with the institution's actual core banking/CRM systems** — all data is synthetic and self-contained within the demo application.
10. **No real user authentication** — branch and officer selection in the demo UI uses a simple picker rather than a production login system, since auth isn't relevant to solving the stated coverage/allocation problem.
11. **The Sales Officer experience is built as a responsive web view**, not a native mobile app. Functionally equivalent for the demo (task list, navigation deep-link, visit status logging) without the added build overhead of a separate mobile app pipeline.
12. **Branch and geographic scope for the demo** is limited to a representative sample (3–5 branches across Maharashtra) rather than the full 120-branch, 2,500-officer scale described in the problem — the underlying algorithm and workflow are designed to scale, but full-scale synthetic data generation wasn't necessary to demonstrate the solution.

---
*This document should be reviewed and refined as the build progresses — add any new assumption here the moment you make it, rather than reconstructing this list at the end.*
