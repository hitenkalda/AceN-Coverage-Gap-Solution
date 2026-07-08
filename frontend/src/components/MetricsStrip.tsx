"use client";
import { tierColor } from "@/lib/colors";

export interface NormMetrics {
  coverage_pct: number;
  overlap_incidents: number;
  gap_zones: number;
  avg_visits_per_officer: number;
  utilization_std: number;
}

function tierForPct(p: number): "low" | "medium" | "high" {
  if (p < 70) return "low";
  if (p <= 85) return "medium";
  return "high";
}

// A compact metrics row; the full animated panel is Phase 4.
export default function MetricsStrip({
  before, after, view,
}: { before: NormMetrics | null; after: NormMetrics | null; view: "before" | "after" }) {
  const cur = view === "before" ? before : after;
  const other = view === "before" ? after : before;
  if (!cur) return null;

  const covColor = tierColor(tierForPct(cur.coverage_pct));

  return (
    <div className="grid grid-cols-2 gap-2">
      <Card label="Coverage" value={`${cur.coverage_pct.toFixed(1)}%`} color={covColor}
        delta={other ? `${before!.coverage_pct.toFixed(0)}→${after!.coverage_pct.toFixed(0)}%` : undefined} />
      <Card label="Overlap Incidents" value={String(cur.overlap_incidents)}
        color={cur.overlap_incidents === 0 ? "#0F9D6C" : "#DC2626"}
        delta={other ? `${before!.overlap_incidents}→${after!.overlap_incidents}` : undefined} />
      <Card label="Gap Zones" value={String(cur.gap_zones)}
        color={cur.gap_zones === 0 ? "#0F9D6C" : "#D97706"}
        delta={other ? `${before!.gap_zones}→${after!.gap_zones}` : undefined} />
      <Card label="Avg Visits/Officer" value={cur.avg_visits_per_officer.toFixed(1)} color="#0F1A2B"
        delta={other ? `σ ${before!.utilization_std.toFixed(1)}→${after!.utilization_std.toFixed(1)}` : undefined} />
    </div>
  );
}

function Card({ label, value, color, delta }: { label: string; value: string; color: string; delta?: string }) {
  return (
    <div className="rounded border border-slate-200 bg-surface p-3 shadow-card">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-700">{label}</div>
      <div className="mt-1 font-mono text-metric font-semibold leading-none" style={{ color }}>
        {value}
      </div>
      {delta && <div className="mt-1 font-mono text-[11px] text-slate-700">{delta}</div>}
    </div>
  );
}
