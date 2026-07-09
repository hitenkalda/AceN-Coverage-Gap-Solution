"use client";
import { useEffect, useRef, useState } from "react";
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

/** Animated counter — counts from 0 to `value` over ~800ms (UI/UX §2.4). */
function useCountUp(value: number, decimals = 1, duration = 800): string {
  const [display, setDisplay] = useState("0");
  const prev = useRef(0);

  useEffect(() => {
    // respect reduced-motion
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(value.toFixed(decimals));
      prev.current = value;
      return;
    }

    const from = prev.current;
    const to = value;
    prev.current = value;
    let start: number | null = null;
    let raf: number;

    function tick(ts: number) {
      if (start === null) start = ts;
      const elapsed = ts - start;
      const t = Math.min(elapsed / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const cur = from + (to - from) * eased;
      setDisplay(cur.toFixed(decimals));
      if (t < 1) raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, decimals, duration]);

  return display;
}

function DeltaArrow({
  before,
  after,
  invert = false,
  suffix = "",
}: {
  before: number;
  after: number;
  invert?: boolean; // true → decrease is good (overlap, gaps)
  suffix?: string;
}) {
  const diff = after - before;
  if (diff === 0) return <span className="text-slate-700">—</span>;
  const good = invert ? diff < 0 : diff > 0;
  const arrow = diff > 0 ? "↑" : "↓";
  return (
    <span style={{ color: good ? "#0F9D6C" : "#DC2626" }}>
      {arrow} {Math.abs(diff).toFixed(suffix ? 1 : 0)}
      {suffix}
    </span>
  );
}

export default function MetricsPanel({
  before,
  after,
  view,
}: {
  before: NormMetrics | null;
  after: NormMetrics | null;
  view: "before" | "after";
}) {
  const cur = view === "before" ? before : after;
  const covDisplay = useCountUp(cur?.coverage_pct ?? 0);
  const overlapDisplay = useCountUp(cur?.overlap_incidents ?? 0, 0);
  const gapDisplay = useCountUp(cur?.gap_zones ?? 0, 0);
  const avgDisplay = useCountUp(cur?.avg_visits_per_officer ?? 0);

  if (!cur) return null;

  const covColor = tierColor(tierForPct(cur.coverage_pct));

  return (
    <div className="grid grid-cols-2 gap-2">
      {/* Coverage % */}
      <MetricCard
        label="Coverage"
        labelRight={tierForPct(cur.coverage_pct) === "high" ? "High" : tierForPct(cur.coverage_pct) === "medium" ? "Medium" : "Low"}
        value={`${covDisplay}%`}
        valueColor={covColor}
        delta={
          before && after ? (
            <DeltaArrow before={before.coverage_pct} after={after.coverage_pct} suffix="%" />
          ) : null
        }
        subtext={
          before && after
            ? `${before.coverage_pct.toFixed(0)}% → ${after.coverage_pct.toFixed(0)}%`
            : undefined
        }
      />

      {/* Overlap Incidents */}
      <MetricCard
        label="Overlap Incidents"
        value={overlapDisplay}
        valueColor={cur.overlap_incidents === 0 ? "#0F9D6C" : "#DC2626"}
        delta={
          before && after ? (
            <DeltaArrow before={before.overlap_incidents} after={after.overlap_incidents} invert />
          ) : null
        }
        subtext={
          before && after
            ? `${before.overlap_incidents} → ${after.overlap_incidents}`
            : undefined
        }
      />

      {/* Gap Zones */}
      <MetricCard
        label="Gap Zones"
        value={gapDisplay}
        valueColor={cur.gap_zones === 0 ? "#0F9D6C" : "#D97706"}
        delta={
          before && after ? (
            <DeltaArrow before={before.gap_zones} after={after.gap_zones} invert />
          ) : null
        }
        subtext={
          before && after
            ? `${before.gap_zones} → ${after.gap_zones}`
            : undefined
        }
      />

      {/* Avg Visits/Officer */}
      <MetricCard
        label="Avg Visits / Officer"
        value={avgDisplay}
        valueColor="#0F1A2B"
        delta={
          before && after ? (
            <span className="text-slate-700">
              σ {before.utilization_std.toFixed(1)} → {after.utilization_std.toFixed(1)}
            </span>
          ) : null
        }
      />
    </div>
  );
}

function MetricCard({
  label,
  labelRight,
  value,
  valueColor,
  delta,
  subtext,
}: {
  label: string;
  labelRight?: string;
  value: string;
  valueColor: string;
  delta: React.ReactNode;
  subtext?: string;
}) {
  return (
    <div className="rounded border border-slate-200 bg-surface p-3 shadow-card">
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-medium uppercase tracking-wide text-slate-700">
          {label}
        </div>
        {labelRight && (
          <span
            className="rounded px-1.5 py-0.5 text-[10px] font-medium"
            style={{ background: `${valueColor}1A`, color: valueColor }}
          >
            {labelRight}
          </span>
        )}
      </div>
      <div
        className="mt-1 font-mono text-metric font-semibold leading-none"
        style={{ color: valueColor }}
      >
        {value}
      </div>
      <div className="mt-1.5 flex items-center gap-2 font-mono text-[11px]">
        {delta}
      </div>
      {subtext && (
        <div className="mt-0.5 font-mono text-[10px] text-slate-700">{subtext}</div>
      )}
    </div>
  );
}
