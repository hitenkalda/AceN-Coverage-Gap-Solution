import { api } from "@/lib/api";
import { ToastProvider } from "@/components/Toast";
import Dashboard from "@/components/Dashboard";

export const dynamic = "force-dynamic";

export default async function BranchDashboardPage({
  params,
}: {
  params: { branchId: string };
}) {
  const branches = await api.branches();
  const branch = branches.find((b) => b.branch_id === params.branchId);

  if (!branch) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="rounded border border-slate-200 bg-surface p-6 text-center shadow-card">
          <div className="font-display text-lg font-semibold text-ink-900">Branch not found</div>
          <a href="/" className="mt-2 inline-block text-sm text-signal hover:underline">← Back to overview</a>
        </div>
      </main>
    );
  }

  return (
    <ToastProvider>
      <Dashboard branch={branch} />
    </ToastProvider>
  );
}
