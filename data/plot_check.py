"""
Throwaway sanity plot (Phase 1) — confirm clusters, gaps, and overlap are visible
in the raw synthetic data BEFORE building the real Leaflet map.

Renders one scatter panel per branch:
  - leads colored by locality role (gap=red, overlap=orange, normal=steel blue),
    marker size ~ priority_score,
  - historical visit_log points overlaid as small black dots.

A "dead zone" reads as a colored lead cluster with NO black dots on it.
An "overlap hotspot" reads as a dense pile of black dots on one cluster.

Output: data/plot_check.png   (open / Read to inspect)
Run:    python data/plot_check.py
"""
import os
import sqlite3

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
DB = os.path.join(HERE, "coveriq.db")
OUT = os.path.join(HERE, "plot_check.png")

ROLE_COLOR = {"gap": "#DC2626", "overlap": "#F59E0B", "normal": "#3B82F6"}

con = sqlite3.connect(DB)
branches = con.execute("SELECT branch_id, city FROM branches ORDER BY branch_id").fetchall()

# Infer each pincode's role from how we built the data:
#   gap    = has leads but no visit_logs
#   overlap= any pincode-day with >1 distinct officer
#   normal = otherwise
def pincode_roles(bid):
    visited = {r[0] for r in con.execute(
        "SELECT DISTINCT vl.pincode FROM visit_logs vl JOIN officers o ON o.officer_id=vl.officer_id WHERE o.branch_id=?",
        (bid,))}
    overlap = {r[0] for r in con.execute("""
        SELECT pincode FROM visit_logs vl JOIN officers o ON o.officer_id=vl.officer_id
        WHERE o.branch_id=? GROUP BY pincode, date HAVING COUNT(DISTINCT vl.officer_id) > 1
    """, (bid,))}
    all_px = {r[0] for r in con.execute("SELECT DISTINCT pincode FROM leads WHERE branch_id=?", (bid,))}
    roles = {}
    for px in all_px:
        if px not in visited:
            roles[px] = "gap"
        elif px in overlap:
            roles[px] = "overlap"
        else:
            roles[px] = "normal"
    return roles

fig, axes = plt.subplots(2, 3, figsize=(18, 11))
axes = axes.ravel()

for ax, (bid, city) in zip(axes, branches):
    roles = pincode_roles(bid)
    leads = con.execute("SELECT lat, lng, priority_score, pincode FROM leads WHERE branch_id=?", (bid,)).fetchall()
    for role in ("normal", "overlap", "gap"):
        xs = [l[1] for l in leads if roles.get(l[3]) == role]
        ys = [l[0] for l in leads if roles.get(l[3]) == role]
        ss = [12 + 90 * l[2] for l in leads if roles.get(l[3]) == role]
        ax.scatter(xs, ys, s=ss, c=ROLE_COLOR[role], alpha=0.55,
                   edgecolors="none", label=f"{role} leads")
    vlogs = con.execute(
        "SELECT vl.lat, vl.lng FROM visit_logs vl JOIN officers o ON o.officer_id=vl.officer_id WHERE o.branch_id=?",
        (bid,)).fetchall()
    ax.scatter([v[1] for v in vlogs], [v[0] for v in vlogs], s=8, c="black",
               alpha=0.7, marker="x", label="historical visits")
    n_gap = sum(1 for v in roles.values() if v == "gap")
    n_ovl = sum(1 for v in roles.values() if v == "overlap")
    ax.set_title(f"{city} ({bid}) — {len(leads)} leads · {n_ovl} overlap px · {n_gap} gap px",
                 fontsize=11)
    ax.set_xlabel("lng"); ax.set_ylabel("lat")
    ax.legend(fontsize=7, loc="upper right")

# hide the unused 6th panel
for ax in axes[len(branches):]:
    ax.axis("off")

fig.suptitle("CoverIQ 'Before' state — red clusters w/ no black x = dead zones; "
             "dense black x piles = overlap hotspots", fontsize=13)
fig.tight_layout(rect=[0, 0, 1, 0.97])
fig.savefig(OUT, dpi=90)
con.close()
print("Wrote", OUT)
