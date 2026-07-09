"use client";
import { type ReactNode } from "react";
import { AuthProvider as AuthCtxProvider } from "@/lib/auth";

export default function AuthProvider({ children }: { children: ReactNode }) {
  return <AuthCtxProvider>{children}</AuthCtxProvider>;
}
