import { api } from "@/lib/api";
import RegionalRollup from "@/components/RegionalRollup";

export const dynamic = "force-dynamic";

export default async function RegionsPage() {
  let data;
  try {
    data = await api.regions();
  } catch {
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

  return <RegionalRollup data={data} />;
}
