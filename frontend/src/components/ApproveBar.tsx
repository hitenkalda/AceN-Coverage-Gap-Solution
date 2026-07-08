"use client";

interface Props {
  adjustments: number;
  hasAllocation: boolean;
  approved: boolean;
  loading: boolean;
  onApprove: () => void;
}

export default function ApproveBar({ adjustments, hasAllocation, approved, loading, onApprove }: Props) {
  return (
    <div className="flex h-14 shrink-0 items-center justify-between bg-ink-900 px-6 text-white">
      <div className="font-mono text-xs text-slate-200">
        {approved ? (
          <span className="text-white">✓ Today&apos;s allocation approved — visible to officers</span>
        ) : (
          <>
            <span className="text-white">{adjustments}</span> lead
            {adjustments === 1 ? "" : "s"} manually reassigned
          </>
        )}
      </div>
      <button
        onClick={onApprove}
        disabled={!hasAllocation || approved || loading}
        className="flex items-center gap-2 rounded bg-signal px-4 py-2 text-sm font-medium text-white transition-fast hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {approved ? "Approved" : "Approve Today's Allocation"}
      </button>
    </div>
  );
}
