"use client";

import React from "react";
import { RefreshCw, TrainFront } from "lucide-react";
import { MobileSidebarButton } from "@/components/AppShell";
import { NotificationBell } from "@/components/NotificationBell";

interface HeaderBarProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
  autoRefresh?: boolean;
  onToggleAutoRefresh?: () => void;
}

export function HeaderBar({
  onRefresh,
  isRefreshing = false,
  autoRefresh = true,
  onToggleAutoRefresh,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand & Title */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <MobileSidebarButton />
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2A5C] text-white shadow-sm lg:hidden">
            <TrainFront className="h-4 w-4 text-[#1A9DF8]" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-[family-name:var(--font-poppins)] text-sm font-bold tracking-tight text-[#0F2A5C] sm:text-base lg:text-lg">
              PNEUMATIC MONITOR — INDIAN RAILWAYS
            </h1>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {onToggleAutoRefresh && (
            <button
              type="button"
              onClick={onToggleAutoRefresh}
              title="Toggle live Realtime sync & 60s fallback polling"
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                autoRefresh
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  autoRefresh ? "animate-pulse bg-emerald-500" : "bg-slate-400"
                }`}
              />
              <span className="hidden sm:inline">
                Live Sync: {autoRefresh ? "ON" : "OFF"}
              </span>
              <span className="sm:hidden">
                Live: {autoRefresh ? "ON" : "OFF"}
              </span>
            </button>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#1A9DF8] ${
                  isRefreshing ? "animate-spin" : ""
                }`}
              />
              Refresh
            </button>
          )}

          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
