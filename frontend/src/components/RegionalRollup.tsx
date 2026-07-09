"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine,
  LineChart, Line,
} from "recharts";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RegionSummary } from "@/lib/api";
import { tierColor } from "@/lib/colors";
import { useAuth } from "@/lib/auth";

const chipClass =
  "inline-block rounded px-1.5 py-0.5 font-mono text-[11px] font-medium";

export default function RegionalRollup({ data }: { data: RegionSummary }) {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const chartData = data.branches.map((b) => ({
    name: b.city,
    "Before": Number(b.coverage_before_pct.toFixed(1)),
    "After": Number(b.coverage_after_pct.toFixed(1)),
  }));

  const utilData = data.branches.map((b) => ({
    name: b.city,
    "Before σ": Number(b.utilization_std_before.toFixed(1)),
    "After σ": Number(b.utilization_std_after.toFixed(1)),
  }));

  const avgBefore = data.avg_coverage_before_pct;
  const avgAfter = data.avg_coverage_after_pct;

  return (
    <main className="min-h-screen bg-canvas">
      <header className="bg-ink-900 px-8 py-5 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-baseline gap-3">
            <Link href="/" className="font-display text-xl font-semibold tracking-tight hover:text-blue-200">
              CoverIQ
            </Link>
            <span className="text-sm text-slate-200">Regional Rollup</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-200">{user?.name ?? "Guest"}</span>
            <button
              onClick={() => { signOut(); router.push("/signin"); }}
              className="rounded border border-white/20 px-2.5 py-1 text-xs font-medium text-slate-200 transition-fast hover:bg-white/10"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-8 py-10">
        {/* Hero stat */}
        <div className="mb-10 rounded border border-slate-200 bg-surface p-8 text-center shadow-card">
          <div className="font-mono text-hero font-semibold text-coverage">
            +{data.coverage_uplift_pct.toFixed(1)}% coverage
          </div>
          <div className="mt-1 font-mono text-[15px] text-slate-700">
            0 new hires — {data.total_officers} officers, {data.total_leads.toLocaleString()} leads
          </div>
          <div className="mt-3 flex items-center justify-center gap-4 text-sm text-slate-700">
            <span>
              Before avg: <span className="font-mono font-semibold text-overlap">{avgBefore.toFixed(1)}%</span>
            </span>
            <span className="text-slate-300">→</span>
            <span>
              After avg: <span className="font-mono font-semibold text-coverage">{avgAfter.toFixed(1)}%</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          {/* Coverage grouped bar chart */}
          <div className="rounded border border-slate-200 bg-surface p-5 shadow-card">
            <h2 className="font-display text-base font-semibold text-ink-900">
              Coverage % by Branch
            </h2>
            <p className="mt-0.5 text-xs text-slate-700">Before vs After allocation</p>
            <div className="mt-4">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#334155" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#334155" }} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, border: "1px solid #E2E8F0" }}
                    formatter={(value: number) => [`${value.toFixed(1)}%`, undefined]}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine y={avgBefore} stroke="#DC2626" strokeDasharray="4 4" label={{ value: "Avg before", fontSize: 10, fill: "#DC2626", position: "right" }} />
                  <ReferenceLine y={avgAfter} stroke="#0F9D6C" strokeDasharray="4 4" label={{ value: "Avg after", fontSize: 10, fill: "#0F9D6C", position: "right" }} />
                  <Bar dataKey="Before" fill="#DC2626" radius={[3, 3, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="After" fill="#0F9D6C" radius={[3, 3, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Utilization variance line chart */}
          <div className="rounded border border-slate-200 bg-surface p-5 shadow-card">
            <h2 className="font-display text-base font-semibold text-ink-900">
              Officer Utilization Variance
            </h2>
            <p className="mt-0.5 text-xs text-slate-700">Lower σ = more balanced workloads</p>
            <div className="mt-4">
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={utilData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#334155" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#334155" }} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 6, border: "1px solid #E2E8F0" }}
                    formatter={(value: number) => [value.toFixed(1), undefined]}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="Before σ" stroke="#DC2626" strokeWidth={2} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="After σ" stroke="#0F9D6C" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Per-branch summary table */}
        <div className="mt-8 rounded border border-slate-200 bg-surface p-5 shadow-card">
          <h2 className="font-display text-base font-semibold text-ink-900">
            Branch Breakdown
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 font-mono text-[11px] font-medium uppercase tracking-wide text-slate-700">
                  <th className="pb-2 pr-4">Branch</th>
                  <th className="pb-2 pr-4">City</th>
                  <th className="pb-2 pr-4 text-right">Before</th>
                  <th className="pb-2 pr-4 text-right">After</th>
                  <th className="pb-2 pr-4 text-right">Delta</th>
                  <th className="pb-2 pr-4 text-right">Overlap (B→A)</th>
                  <th className="pb-2 pr-4 text-right">Util σ (B→A)</th>
                </tr>
              </thead>
              <tbody>
                {data.branches.map((b) => {
                  const delta = b.coverage_after_pct - b.coverage_before_pct;
                  const deltaColor = delta >= 0 ? "text-coverage" : "text-overlap";
                  return (
                    <tr key={b.branch_id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-4 font-display font-medium text-ink-900">
                        {b.branch_id}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-700">{b.city}</td>
                      <td className="py-2.5 pr-4 text-right font-mono">
                        <span
                          className={chipClass}
                          style={{
                            background: `${tierColor(b.coverage_before_pct < 70 ? "low" : b.coverage_before_pct <= 85 ? "medium" : "high")}1A`,
                            color: tierColor(b.coverage_before_pct < 70 ? "low" : b.coverage_before_pct <= 85 ? "medium" : "high"),
                          }}
                        >
                          {b.coverage_before_pct.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono">
                        <span
                          className={chipClass}
                          style={{
                            background: `${tierColor(b.coverage_after_pct < 70 ? "low" : b.coverage_after_pct <= 85 ? "medium" : "high")}1A`,
                            color: tierColor(b.coverage_after_pct < 70 ? "low" : b.coverage_after_pct <= 85 ? "medium" : "high"),
                          }}
                        >
                          {b.coverage_after_pct.toFixed(1)}%
                        </span>
                      </td>
                      <td className={`py-2.5 pr-4 text-right font-mono font-semibold ${deltaColor}`}>
                        {delta >= 0 ? "+" : ""}{delta.toFixed(1)}pp
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-slate-700">
                        {b.overlap_before} → {b.overlap_after}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-slate-700">
                        {b.utilization_std_before.toFixed(1)} → {b.utilization_std_after.toFixed(1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Back link */}
        <div className="mt-8 text-center">
          <Link href="/" className="text-sm font-medium text-signal hover:underline">
            ← Back to Branch Overview
          </Link>
        </div>
      </div>
    </main>
  );
}
