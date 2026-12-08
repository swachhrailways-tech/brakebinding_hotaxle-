"use client";

import React from "react";
import { AlertTriangle, ShieldAlert, X } from "lucide-react";
import { useNotifications } from "@/lib/notifications";

export function ToastStack() {
  const { toasts, dismissToast } = useNotifications();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2.5">
      {toasts.map((t) => {
        const isCritical = t.severity === "critical";
        return (
          <div
            key={t.id}
            className={`animate-[toast-in_0.2s_ease-out] rounded-2xl border p-3.5 shadow-xl backdrop-blur-sm ${
              isCritical
                ? "border-red-300 bg-red-50/95"
                : "border-amber-300 bg-amber-50/95"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  isCritical ? "bg-red-600" : "bg-amber-500"
                }`}
              >
                {isCritical ? (
                  <ShieldAlert className="h-4 w-4 text-white" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-white" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-xs font-bold ${
                      isCritical ? "text-red-800" : "text-amber-900"
                    }`}
                  >
                    {t.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => dismissToast(t.id)}
                    className="shrink-0 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-700">
                  {t.message}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {t.source}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
