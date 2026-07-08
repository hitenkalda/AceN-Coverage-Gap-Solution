"use client";
import { createContext, useCallback, useContext, useState } from "react";

type ToastKind = "success" | "info" | "error";
interface ToastMsg { id: number; text: string; kind: ToastKind }

const ToastCtx = createContext<(text: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const push = useCallback((text: string, kind: ToastKind = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-6 left-1/2 z-[1000] flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-fade-in-up rounded border px-4 py-2.5 text-sm font-medium shadow-card"
            style={{
              background: "#0F1A2B",
              color: "#fff",
              borderColor:
                t.kind === "error" ? "#DC2626" : t.kind === "info" ? "#334155" : "#0F9D6C",
              borderLeftWidth: 3,
            }}
            role="status"
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
