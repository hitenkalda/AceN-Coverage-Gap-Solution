"use client";
import Link from "next/link";

interface Props {
  branchName: string;
  date: string;
  officerCount: number;
  loading: boolean;
  onRegenerate: () => void;
}

export default function TopBar({ branchName, date, officerCount, loading, onRegenerate }: Props) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between bg-ink-900 px-6 text-white">
      <div className="flex items-baseline gap-3">
        <Link href="/" className="font-display text-xl font-semibold tracking-tight hover:opacity-80">
          CoverIQ
        </Link>
        <span className="text-sm text-slate-200">{branchName}</span>
      </div>

      <div className="flex items-center gap-4">
        <Link href="/regions" className="hidden text-xs font-medium text-slate-200 transition-fast hover:text-white sm:inline">
          Regional Rollup
        </Link>
        <span className="hidden font-mono text-xs text-slate-200 sm:inline">{date}</span>
        <span className="rounded bg-white/10 px-2 py-1 font-mono text-xs text-slate-200">
          {officerCount} officers
        </span>
        <button
          onClick={onRegenerate}
          disabled={loading}
          className="flex items-center gap-2 rounded bg-signal px-4 py-2 text-sm font-medium text-white transition-fast hover:brightness-110 disabled:opacity-60"
        >
          {loading && (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          )}
          {loading ? "Optimizing…" : "Regenerate Allocation"}
        </button>
      </div>
    </header>
  );
}
