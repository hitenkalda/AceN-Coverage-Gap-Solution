"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

const ROLE_ROUTES: Record<string, string> = {
  manager: "/branch/BR-001",
  officer: "/officer/001-OF-001",
  regional: "/regions",
};

export default function SignIn() {
  const { user, signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    const dest = ROLE_ROUTES[user.role] ?? "/";
    router.replace(dest);
  }, [user, router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!signIn(email, password)) {
      setError("Invalid email or password");
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm rounded border border-slate-200 bg-surface p-6 shadow-card">
        <div className="mb-6 text-center">
          <div className="font-display text-xl font-semibold text-ink-900">CoverIQ</div>
          <div className="mt-0.5 text-xs text-slate-700">Sign in to continue</div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-ink-900">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="branch.manager@coveriq.com"
              className="mt-1 block w-full rounded border border-slate-200 bg-surface px-3 py-2.5 text-sm text-ink-900 shadow-card placeholder:text-slate-400 focus:border-signal focus:outline-none focus:ring-1 focus:ring-signal"
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-ink-900">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="password"
              className="mt-1 block w-full rounded border border-slate-200 bg-surface px-3 py-2.5 text-sm text-ink-900 shadow-card placeholder:text-slate-400 focus:border-signal focus:outline-none focus:ring-1 focus:ring-signal"
            />
          </div>

          {error && (
            <div className="rounded bg-overlap/10 px-3 py-2 text-xs font-medium text-overlap">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="flex items-center justify-center rounded bg-signal px-4 py-2.5 text-sm font-medium text-white transition-fast hover:brightness-110"
          >
            Sign In
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <div className="text-[10px] font-medium uppercase tracking-wide text-slate-700">
            Demo accounts
          </div>
          <div className="mt-2 space-y-1.5 text-xs text-slate-700">
            <div>
              <span className="font-medium">Branch Manager:</span>{" "}
              <span className="font-mono">branch.manager@coveriq.com</span>
            </div>
            <div>
              <span className="font-medium">Sales Officer:</span>{" "}
              <span className="font-mono">sales.officer@coveriq.com</span>
            </div>
            <div>
              <span className="font-medium">Regional Manager:</span>{" "}
              <span className="font-mono">regional@coveriq.com</span>
            </div>
            <div className="mt-2 text-[10px] text-slate-400">
              All accounts use same password. Ask the dev.
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
