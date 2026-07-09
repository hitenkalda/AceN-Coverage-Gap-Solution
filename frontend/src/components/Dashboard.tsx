"use client";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import dynamic from "next/dynamic";
import {
  api, type AssignedLead, type OfficerAllocation, type BranchSummary,
} from "@/lib/api";
import { useToast } from "@/components/Toast";
import TopBar from "@/components/TopBar";
import AllocationTable from "@/components/AllocationTable";
import ApproveBar from "@/components/ApproveBar";
import MetricsPanel, { type NormMetrics } from "@/components/MetricsPanel";
import GapsPanel from "@/components/GapsPanel";
import type { MapZone } from "@/components/CoverageMap";

// Leaflet touches window → client-only, no SSR.
const CoverageMap = dynamic(() => import("@/components/CoverageMap"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-slate-700">Loading map…</div>,
});

export default function Dashboard({ branch }: { branch: BranchSummary }) {
  const toast = useToast();
  const [officers, setOfficers] = useState<OfficerAllocation[]>([]);
  const [heat, setHeat] = useState<[number, number, number][]>([]);
  const [beforeMetrics, setBeforeMetrics] = useState<NormMetrics | null>(null);
  const [afterMetrics, setAfterMetrics] = useState<NormMetrics | null>(null);
  const [view, setView] = useState<"before" | "after">("before");
  const [date, setDate] = useState("2026-07-08");
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [approved, setApproved] = useState(false);
  const [revealKey, setRevealKey] = useState(0);
  const [showGaps, setShowGaps] = useState(false);
  // visit counts per officer, refreshed via polling
  const [visitCounts, setVisitCounts] = useState<Record<string, { completed: number; total: number }>>({});

  // initial load — before heat + both metric sides + current allocation
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const ba = await api.beforeAfter(branch.branch_id); // auto-generates if needed
        if (!alive) return;
        setHeat(ba.before.heat);
        setDate(ba.date);
        setBeforeMetrics(normalize(ba.before.metrics));
        setAfterMetrics(normalize(ba.after.metrics));
        const today = await api.today(branch.branch_id);
        if (!alive) return;
        setOfficers(today.officers);
        setApproved(today.status === "approved");
      } catch {
        toast(`Failed to load branch data`, "error");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [branch.branch_id, toast]);

  // Polling: fetch officer task progress every 8 seconds when allocation is approved
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!approved || officers.length === 0) return;

    const fetchVisitCounts = async () => {
      const counts: Record<string, { completed: number; total: number }> = {};
      for (const o of officers) {
        try {
          const data = await api.tasks(o.officer_id);
          counts[o.officer_id] = { completed: data.completed, total: data.total };
        } catch {
          // skip failures silently — polling is best-effort
        }
      }
      setVisitCounts(counts);
    };

    fetchVisitCounts(); // immediate fetch
    pollingRef.current = setInterval(fetchVisitCounts, 8_000);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [approved, officers]);

  const zones: MapZone[] = useMemo(
    () =>
      officers
        .filter((o) => o.assigned_leads.length > 0)
        .map((o) => ({
          officer_id: o.officer_id,
          name: o.name,
          color_idx: o.color_idx,
          points: o.assigned_leads.map((l) => [l.lat, l.lng] as [number, number]),
        })),
    [officers],
  );

  const adjustments = useMemo(
    () => officers.reduce((n, o) => n + o.assigned_leads.filter((l) => l.adjusted).length, 0),
    [officers],
  );
  const hasAllocation = officers.some((o) => o.assigned_leads.length > 0);

  const regenerate = useCallback(async () => {
    setLoading(true);
    try {
      const gen = await api.generate(branch.branch_id);
      setOfficers(gen.officers);
      setAfterMetrics(normalize(gen.metrics));
      setApproved(gen.status === "approved");
      setView("after");
      setRevealKey((k) => k + 1);
      toast(
        `Allocation generated — ${gen.metrics.overlap_incidents} overlaps, ${gen.metrics.coverage_pct.toFixed(0)}% coverage`,
      );
    } catch {
      toast("Regeneration failed", "error");
    } finally {
      setLoading(false);
    }
  }, [branch.branch_id, toast]);

  // optimistic drag-drop reassign
  const onReassign = useCallback(
    (lead: AssignedLead, from: string, to: string) => {
      const prev = officers;
      setOfficers((cur) => {
        const next = cur.map((o) => ({ ...o, assigned_leads: [...o.assigned_leads] }));
        const src = next.find((o) => o.officer_id === from);
        const dst = next.find((o) => o.officer_id === to);
        if (!src || !dst) return cur;
        src.assigned_leads = src.assigned_leads.filter((l) => l.lead_id !== lead.lead_id);
        const maxRank = dst.assigned_leads.reduce((m, l) => Math.max(m, l.rank), 0);
        dst.assigned_leads.push({ ...lead, adjusted: true, rank: maxRank + 1 });
        return next;
      });
      if (!lead.allocation_id) return;
      api
        .reassign(branch.branch_id, lead.allocation_id, lead.lead_id, to)
        .then(() => toast(`${lead.lead_id} reassigned`, "info"))
        .catch(() => {
          setOfficers(prev); // revert
          toast("Reassign failed — reverted", "error");
        });
    },
    [officers, branch.branch_id, toast],
  );

  const approve = useCallback(async () => {
    setApproving(true);
    try {
      const r = await api.approve(branch.branch_id, date);
      setApproved(true);
      toast(`Approved — visible to all ${r.officers} officers now`);
    } catch {
      toast("Approval failed", "error");
    } finally {
      setApproving(false);
    }
  }, [branch.branch_id, date, toast]);

  return (
    <div className="flex h-screen flex-col">
      <TopBar
        branchName={branch.name}
        date={date}
        officerCount={branch.active_officer_count}
        loading={loading}
        onRegenerate={regenerate}
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        {/* Map (hero) */}
        <div className="relative min-h-0 lg:col-span-8">
          <div className="absolute left-3 top-3 z-[500] flex overflow-hidden rounded border border-slate-200 bg-surface shadow-card">
            {(["before", "after"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1.5 text-xs font-medium transition-fast ${
                  view === v ? "bg-signal text-white" : "bg-surface text-slate-700 hover:bg-canvas"
                }`}
              >
                {v === "before" ? "Manual (Before)" : "CoverIQ (After)"}
              </button>
            ))}
          </div>
          <CoverageMap
            center={[branch.lat, branch.lng]}
            view={view}
            heat={heat}
            zones={zones}
            revealKey={revealKey}
          />
        </div>

        {/* Right rail */}
        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto border-l border-slate-200 bg-canvas p-3 lg:col-span-4">
          <MetricsPanel before={beforeMetrics} after={afterMetrics} view={view} />

          {/* Tab toggle: Allocation / Gaps */}
          <div className="flex overflow-hidden rounded border border-slate-200 bg-surface shadow-card">
            <button
              onClick={() => setShowGaps(false)}
              className={`flex-1 px-3 py-2 text-xs font-medium transition-fast ${
                !showGaps ? "bg-signal text-white" : "bg-surface text-slate-700 hover:bg-canvas"
              }`}
            >
              Allocation
            </button>
            <button
              onClick={() => setShowGaps(true)}
              className={`flex-1 px-3 py-2 text-xs font-medium transition-fast ${
                showGaps ? "bg-signal text-white" : "bg-surface text-slate-700 hover:bg-canvas"
              }`}
            >
              Gaps & Overlap
            </button>
          </div>

          {showGaps ? (
            <GapsPanel branchId={branch.branch_id} view={view} />
          ) : (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-ink-900">Allocation</h2>
                <span className="font-mono text-[11px] text-slate-700">{officers.length} officers</span>
              </div>
              {officers.length === 0 && !loading ? (
                <div className="rounded border border-slate-200 bg-surface p-4 text-center text-xs text-slate-700">
                  No allocation yet — click <span className="font-medium">Regenerate Allocation</span>.
                </div>
              ) : (
                <AllocationTable
                  officers={officers}
                  onReassign={onReassign}
                  visitCounts={visitCounts}
                />
              )}
            </div>
          )}
        </aside>
      </div>

      <ApproveBar
        adjustments={adjustments}
        hasAllocation={hasAllocation}
        approved={approved}
        loading={approving}
        onApprove={approve}
      />
    </div>
  );
}

// Backend uses gap_zones (before-after) vs gap_zones_remaining (generate) — unify.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalize(m: any): NormMetrics {
  return {
    coverage_pct: m.coverage_pct,
    overlap_incidents: m.overlap_incidents,
    gap_zones: m.gap_zones ?? m.gap_zones_remaining ?? 0,
    avg_visits_per_officer: m.avg_visits_per_officer,
    utilization_std: m.utilization_std,
  };
}
