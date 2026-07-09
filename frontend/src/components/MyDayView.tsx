"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, type MyDayResponse, type Task } from "@/lib/api";
import { useToast } from "@/components/Toast";
import { zoneColor, priorityColor, priorityLabel } from "@/lib/colors";
import { useAuth } from "@/lib/auth";

interface Props {
  officerId: string;
}

// visit statuses per TRD §3.6
const VISIT_OPTIONS = [
  { value: "visited_converted", label: "Visited (Converted)", color: "#0F9D6C" },
  { value: "visited_not_interested", label: "Visited (Not Interested)", color: "#334155" },
  { value: "attempted_no_answer", label: "Attempted (No Answer)", color: "#D97706" },
] as const;

function visitBadge(status: string | null) {
  if (!status) return null;
  const opt = VISIT_OPTIONS.find((o) => o.value === status);
  return (
    <span
      className="inline-block rounded px-2 py-0.5 text-[10px] font-medium"
      style={{ background: `${opt?.color ?? "#334155"}1A`, color: opt?.color ?? "#334155" }}
    >
      {opt?.label ?? status}
    </span>
  );
}

export default function MyDayView({ officerId }: Props) {
  const toast = useToast();
  const { signOut } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<MyDayResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    try {
      const d = await api.tasks(officerId);
      setData(d);
    } catch {
      // silent — polling can fail occasionally
    } finally {
      setLoading(false);
    }
  }, [officerId]);

  // initial fetch + polling every 10s
  useEffect(() => {
    fetchTasks();
    const iv = setInterval(fetchTasks, 10_000);
    return () => clearInterval(iv);
  }, [fetchTasks]);

  const logVisit = useCallback(async (task: Task, status: string) => {
    setSubmitting(task.allocation_id);
    try {
      await api.logVisit(task.allocation_id, status);
      toast(`${task.lead_id} logged as ${status.replace(/_/g, " ")}`, "success");
      // optimistic update
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          completed: prev.completed + 1,
          tasks: prev.tasks.map((t) =>
            t.allocation_id === task.allocation_id ? { ...t, visit_status: status } : t,
          ),
        };
      });
      setExpanded(null);
    } catch {
      toast("Failed to log visit", "error");
    } finally {
      setSubmitting(null);
    }
  }, [toast]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex items-center gap-2 text-sm text-slate-700">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-signal" />
          Loading your tasks…
        </div>
      </div>
    );
  }

  // empty state: no approved allocation yet
  if (!data || data.total === 0) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <div className="flex items-center justify-between bg-ink-900 px-4 py-3 text-white">
          <div>
            <div className="font-display text-lg font-semibold tracking-tight">My Day</div>
            <div className="text-xs text-slate-200">{data?.officer_name ?? "Officer"}</div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="font-mono text-sm font-medium">0 of 0 complete</div>
              <div className="text-xs text-slate-200">{data?.date ?? ""}</div>
            </div>
            <button
              onClick={() => { signOut(); router.push("/signin"); }}
              className="rounded border border-white/20 px-2.5 py-1 text-xs font-medium text-slate-200 transition-fast hover:bg-white/10"
            >
              Sign Out
            </button>
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="text-3xl text-slate-700">📋</span>
          <div className="font-display text-lg font-semibold text-ink-900">
            No allocation approved yet for today
          </div>
          <div className="max-w-xs text-sm text-slate-700">
            Check back after your Branch Manager approves the plan.
            You&apos;ll see your task list here once it&apos;s ready.
          </div>
        </div>
      </div>
    );
  }

  const pct = data.total > 0 ? (data.completed / data.total) * 100 : 0;

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <div className="flex items-center justify-between bg-ink-900 px-4 py-3 text-white">
        <div>
          <div className="font-display text-lg font-semibold tracking-tight">My Day</div>
          <div className="text-xs text-slate-200">{data.officer_name}</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="font-mono text-sm font-medium">
              {data.completed} of {data.total} complete
            </div>
            <div className="text-xs text-slate-200">{data.date}</div>
          </div>
          <button
            onClick={() => { signOut(); router.push("/signin"); }}
            className="rounded border border-white/20 px-2.5 py-1 text-xs font-medium text-slate-200 transition-fast hover:bg-white/10"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* progress bar */}
      <div className="mx-4 mt-3 mb-1">
        <div className="h-2 w-full rounded-full bg-slate-200">
          <div
            className="h-2 rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, background: "#0F9D6C" }}
          />
        </div>
      </div>

      {/* task list */}
      <div className="flex flex-col gap-2 px-4 py-3">
        {data.tasks.map((task) => {
          const isExpanded = expanded === task.allocation_id;
          const isDone = !!task.visit_status;
          return (
            <div
              key={task.allocation_id}
              className="overflow-hidden rounded border border-slate-200 bg-surface shadow-card"
              style={{ borderLeftWidth: 4, borderLeftColor: zoneColor(0) }}
            >
              {/* collapsed row */}
              <button
                onClick={() => setExpanded(isExpanded ? null : task.allocation_id)}
                className="flex w-full items-center gap-3 px-3 py-3 text-left transition-fast hover:bg-canvas"
                aria-expanded={isExpanded}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-canvas font-mono text-xs font-medium text-slate-700">
                  {task.rank}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-ink-900">
                      Lead {task.lead_id}
                    </span>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: priorityColor(task.priority) }}
                      title={`${priorityLabel(task.priority)} priority`}
                    />
                  </div>
                  <div className="truncate text-xs text-slate-700">
                    {task.locality || task.pincode}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isDone ? visitBadge(task.visit_status) : (
                    <span className="rounded bg-canvas px-2 py-0.5 text-[10px] font-medium text-slate-700">
                      Pending
                    </span>
                  )}
                  <span className={`text-slate-700 transition-fast ${isExpanded ? "rotate-90" : ""}`}>
                    ›
                  </span>
                </div>
              </button>

              {/* expanded detail */}
              {isExpanded && (
                <div className="border-t border-slate-200 px-4 py-3">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-700">Pincode</div>
                      <div className="font-mono text-ink-900">{task.pincode}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-700">Priority</div>
                      <div className="flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full" style={{ background: priorityColor(task.priority) }} />
                        <span className="text-ink-900">{priorityLabel(task.priority)} ({task.priority.toFixed(2)})</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-700">Coordinates</div>
                      <div className="font-mono text-ink-900">{task.lat.toFixed(4)}, {task.lng.toFixed(4)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-700">Locality</div>
                      <div className="text-ink-900">{task.locality || "—"}</div>
                    </div>
                  </div>

                  {task.adjusted && (
                    <div className="mt-2">
                      <span
                        className="inline-block rounded px-1.5 py-0.5 text-[10px] font-medium"
                        style={{ background: "#D977061A", color: "#D97706" }}
                      >
                        Manually reassigned by manager
                      </span>
                    </div>
                  )}

                  {/* navigation button */}
                  <a
                    href={task.maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded bg-signal px-4 py-2.5 text-sm font-medium text-white transition-fast hover:brightness-110"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Start Navigation
                  </a>

                  {/* visit status buttons */}
                  {!isDone && (
                    <div className="mt-3 flex flex-col gap-1.5">
                      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-700">
                        Log Visit Status
                      </div>
                      {VISIT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => logVisit(task, opt.value)}
                          disabled={submitting === task.allocation_id}
                          className="flex items-center justify-center gap-2 rounded border px-3 py-2.5 text-sm font-medium transition-fast hover:brightness-95 disabled:opacity-50"
                          style={{
                            background: `${opt.color}0D`,
                            borderColor: `${opt.color}33`,
                            color: opt.color,
                          }}
                        >
                          {submitting === task.allocation_id && (
                            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                          )}
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* already logged */}
                  {isDone && (
                    <div className="mt-3 flex items-center gap-2 rounded bg-canvas px-3 py-2 text-xs text-slate-700">
                      <span className="text-sm" style={{ color: "#0F9D6C" }}>✓</span>
                      Visit logged: {visitBadge(task.visit_status)}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}


