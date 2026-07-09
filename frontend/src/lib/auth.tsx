"use client";
import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

export interface AuthUser {
  email: string;
  role: "manager" | "officer" | "regional";
  name: string;
  branch_id?: string;
  officer_id?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  signIn: (email: string, password: string) => boolean;
  signOut: () => void;
}

const HARDCODED_USERS: Record<string, { password: string; user: AuthUser }> = {
  "branch.manager@coveriq.com": {
    password: "password",
    user: { email: "branch.manager@coveriq.com", role: "manager", name: "Branch Manager", branch_id: "BR-001" },
  },
  "sales.officer@coveriq.com": {
    password: "password",
    user: { email: "sales.officer@coveriq.com", role: "officer", name: "Pooja Joshi", officer_id: "001-OF-001" },
  },
  "regional@coveriq.com": {
    password: "password",
    user: { email: "regional@coveriq.com", role: "regional", name: "Regional Manager" },
  },
};

const STORAGE_KEY = "coveriq_user";

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children, userOverride }: { children: ReactNode; userOverride?: AuthUser | null }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (userOverride) {
      setUser(userOverride);
      setReady(true);
      return;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setUser(JSON.parse(raw));
    } catch { /* ignore corrupt storage */ }
    setReady(true);
  }, [userOverride]);

  const signIn = useCallback((email: string, password: string): boolean => {
    const entry = HARDCODED_USERS[email];
    if (!entry || entry.password !== password) return false;
    const u = entry.user;
    setUser(u);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(u)); } catch { /* ignore */ }
    return true;
  }, []);

  const signOut = useCallback(() => {
    setUser(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }, []);

  if (!ready) return null;

  return (
    <AuthContext.Provider value={{ user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
