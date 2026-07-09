"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, type Officer } from "@/lib/api";
import { ToastProvider } from "@/components/Toast";
import { useAuth } from "@/lib/auth";
import MyDayView from "@/components/MyDayView";

export default function OfficerPage() {
  const params = useParams();
  const officerId = params.officerId as string;
  const { signOut } = useAuth();
  const router = useRouter();
  const [officers, setOfficers] = useState<Officer[] | null>(null);
  const [selected, setSelected] = useState<string>(officerId);
  const [loadingOfficers, setLoadingOfficers] = useState(false);

  // If officerId is "pick", show a picker; otherwise render directly
  const needsPicker = officerId === "pick";

  useEffect(() => {
    if (!needsPicker) return;
    setLoadingOfficers(true);
    // Fetch all branches then all officers — demo shortcut
    api.branches().then(async (branches) => {
      const all: Officer[] = [];
      for (const b of branches) {
        const offs = await api.officers(b.branch_id);
        all.push(...offs);
      }
      setOfficers(all);
      if (all.length > 0) setSelected(all[0].officer_id);
      setLoadingOfficers(false);
    }).catch(() => setLoadingOfficers(false));
  }, [needsPicker]);

  if (needsPicker) {
    if (loadingOfficers) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas">
          <div className="flex items-center gap-2 text-sm text-slate-700">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-signal" />
            Loading officers…
          </div>
        </div>
      );
    }

    return (
      <ToastProvider>
        <div className="min-h-screen bg-canvas">
          {/* officer picker header */}
          <header className="flex items-center justify-between bg-ink-900 px-4 py-3 text-white">
            <div>
              <div className="font-display text-lg font-semibold tracking-tight">CoverIQ</div>
              <div className="text-xs text-slate-200">Select Officer</div>
            </div>
            <div className="flex items-center gap-3">
              <a href="/" className="text-xs text-slate-200 hover:text-white hover:underline">
                ← Back
              </a>
              <button
                onClick={() => { signOut(); router.push("/signin"); }}
                className="rounded border border-white/20 px-2.5 py-1 text-xs font-medium text-slate-200 transition-fast hover:bg-white/10"
              >
                Sign Out
              </button>
            </div>
          </header>
          <div className="mx-auto max-w-md px-4 py-6">
            <label className="block text-sm font-medium text-ink-900">
              Officer
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
                className="mt-1 block w-full rounded border border-slate-200 bg-surface px-3 py-2.5 font-mono text-sm text-ink-900 shadow-card focus:border-signal focus:outline-none focus:ring-1 focus:ring-signal"
              >
                {officers?.map((o) => (
                  <option key={o.officer_id} value={o.officer_id}>
                    {o.name} ({o.officer_id}) — {o.status}
                  </option>
                ))}
              </select>
            </label>
            <a
              href={`/officer/${selected}`}
              className="mt-4 flex w-full items-center justify-center rounded bg-signal px-4 py-2.5 text-sm font-medium text-white transition-fast hover:brightness-110"
            >
              Open My Day →
            </a>
          </div>
        </div>
      </ToastProvider>
    );
  }

  return (
    <ToastProvider>
      <MyDayView officerId={officerId} />
    </ToastProvider>
  );
}
