"use client";
import { useEffect, useState } from "react";
import { api, type GapItem } from "@/lib/api";

interface Props {
  branchId: string;
  view: "before" | "after";
}

export default function GapsPanel({ branchId, view }: Props) {
  const [gaps, setGaps] = useState<GapItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api.gaps(branchId, view).then((g) => {
      if (alive) {
        setGaps(g);
        setLoading(false);
      }
    }).catch(() => {
      if (alive) setLoading(false);
    });
    return () => { alive = false; };
  }, [branchId, view]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6 text-xs text-slate-700">
        <span className="mr-2 h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-200 border-t-signal" />
        Loading gaps…
      </div>
    );
  }

  // empty state: all covered
  if (gaps.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded border border-slate-200 bg-surface py-8 text-center shadow-card">
        <span className="text-2xl" style={{ color: "#0F9D6C" }}>✓</span>
        <div className="text-sm font-medium text-ink-900">All zones covered for today</div>
        <div className="text-xs text-slate-700">No gap zones detected in the current allocation.</div>
      </div>
    );
  }

  return (
    <div className="rounded border border-slate-200 bg-surface shadow-card">
      {/* header */}
      <div className="border-b border-slate-200 px-3 py-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-ink-900">
            {view === "before" ? "Gap Zones (Before)" : "Remaining Gaps (After)"}
          </h3>
          <span className="rounded px-1.5 py-0.5 font-mono text-[11px] font-medium"
            style={{
              background: gaps.length > 0 ? "#D977061A" : "#0F9D6C1A",
              color: gaps.length > 0 ? "#D97706" : "#0F9D6C",
            }}
          >
            {gaps.length} zone{gaps.length !== 1 ? "s" : ""}
          </span>
        </div>
        {view === "after" && gaps.length > 0 && (
          <p className="mt-1 text-[11px] text-slate-700">
            {gaps.length} low-priority zone{gaps.length !== 1 ? "s" : ""} queued for next cycle
            — coverage is near-complete, remaining gaps are deliberate triage.
          </p>
        )}
      </div>

      {/* table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-canvas text-left">
              <th className="px-3 py-2 font-medium text-slate-700">Pincode</th>
              <th className="px-3 py-2 font-medium text-slate-700">Locality</th>
              <th className="px-3 py-2 font-medium text-slate-700 text-right">Leads</th>
              <th className="px-3 py-2 font-medium text-slate-700">Last Visited</th>
              <th className="px-3 py-2 font-medium text-slate-700 text-right">Priority</th>
            </tr>
          </thead>
          <tbody>
            {gaps
              .sort((a, b) => (b.days_since_visit ?? 999) - (a.days_since_visit ?? 999))
              .map((g) => (
                <tr key={g.pincode} className="border-b border-slate-200 last:border-0 hover:bg-canvas transition-fast">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-700">{g.pincode}</td>
                  <td className="px-3 py-2 text-ink-900">{g.locality || "—"}</td>
                  <td className="px-3 py-2 text-right font-mono text-slate-700">
                    {g.lead_count.toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {g.last_visited ? (
                      <span className="text-slate-700">
                        {g.last_visited}
                        {g.days_since_visit !== null && (
                          <span
                            className="ml-1 rounded px-1 py-0.5 text-[10px] font-medium"
                            style={{
                              background: g.days_since_visit > 7 ? "#DC26261A" : "#D977061A",
                              color: g.days_since_visit > 7 ? "#DC2626" : "#D97706",
                            }}
                          >
                            {g.days_since_visit}d ago
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="rounded px-1.5 py-0.5 text-[10px] font-medium" style={{ background: "#DC26261A", color: "#DC2626" }}>
                        Never
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <PriorityDot value={g.max_priority} />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PriorityDot({ value }: { value: number }) {
  const color = value >= 0.66 ? "#DC2626" : value >= 0.33 ? "#D97706" : "#94A3B8";
  const label = value >= 0.66 ? "High" : value >= 0.33 ? "Medium" : "Low";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
      <span className="font-mono text-slate-700">{label}</span>
    </span>
  );
}
