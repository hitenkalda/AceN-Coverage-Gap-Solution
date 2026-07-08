import Link from "next/link";
import { api } from "@/lib/api";
import { tierColor, tierLabel } from "@/lib/colors";

export const dynamic = "force-dynamic"; // always fetch fresh (demo)

export default async function Landing() {
  let branches;
  try {
    branches = await api.branches();
  } catch {
    return <ApiDown />;
  }

  return (
    <main className="min-h-screen bg-canvas">
      <header className="bg-ink-900 px-8 py-5 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-baseline gap-3">
            <span className="font-display text-xl font-semibold tracking-tight">CoverIQ</span>
            <span className="text-sm text-slate-200">Field Coverage Intelligence</span>
          </div>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/regions" className="font-medium text-slate-200 transition-fast hover:text-white">
              Regional Rollup
            </Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-8 py-10">
        <h1 className="font-display text-[28px] font-semibold text-ink-900">
          Branch Overview
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-700">
          A multi-branch view of field coverage. Managers can see at a glance which
          branches are struggling with coverage before customers complain.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {branches.map((b) => (
            <Link
              key={b.branch_id}
              href={`/branch/${b.branch_id}`}
              className="group block rounded border border-slate-200 bg-surface p-5 shadow-card transition-fast hover:border-signal"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-display text-lg font-semibold text-ink-900">
                    {b.name}
                  </div>
                  <div className="text-sm text-slate-700">
                    {b.city}, {b.state}
                  </div>
                </div>
                <span
                  className="rounded px-2 py-0.5 font-mono text-xs font-medium"
                  style={{ background: `${tierColor(b.coverage_tier)}1A`, color: tierColor(b.coverage_tier) }}
                >
                  {tierLabel(b.coverage_tier)}
                </span>
              </div>

              <div className="mt-4 flex items-end justify-between">
                <div>
                  <div
                    className="font-mono text-metric font-semibold"
                    style={{ color: tierColor(b.coverage_tier) }}
                  >
                    {b.coverage_pct.toFixed(1)}%
                  </div>
                  <div className="text-xs text-slate-700">coverage (before)</div>
                </div>
                <div className="text-right font-mono text-xs text-slate-700">
                  <div>{b.active_officer_count}/{b.officer_count} officers</div>
                  <div>{b.lead_count.toLocaleString()} leads</div>
                </div>
              </div>

              <div className="mt-4 h-1.5 w-full rounded-full bg-slate-200">
                <div
                  className="h-1.5 rounded-full transition-fast"
                  style={{ width: `${b.coverage_pct}%`, background: tierColor(b.coverage_tier) }}
                />
              </div>

              <div className="mt-4 text-sm font-medium text-signal group-hover:underline">
                View Dashboard →
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}

function ApiDown() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-8">
      <div className="max-w-md rounded border border-slate-200 bg-surface p-6 text-center shadow-card">
        <div className="font-display text-lg font-semibold text-ink-900">
          Backend not reachable
        </div>
        <p className="mt-2 text-sm text-slate-700">
          Start the API first:
          <code className="mt-2 block rounded bg-canvas p-2 font-mono text-xs">
            uvicorn backend.main:app --port 8000
          </code>
        </p>
      </div>
    </main>
  );
}
