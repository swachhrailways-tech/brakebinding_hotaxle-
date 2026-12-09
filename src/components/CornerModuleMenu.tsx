"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChevronDown,
  FileSpreadsheet,
  Flame,
  LayoutGrid,
  LogOut,
} from "lucide-react";

export function CornerModuleMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isHotAxle = pathname?.startsWith("/hot-axle");
  const isDiagnostics =
    pathname?.startsWith("/diagnostics") || pathname?.startsWith("/reports");

  function handleLogout() {
    document.cookie = "sc_auth=; path=/; max-age=0";
    window.location.href = "/login";
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F2A5C] shadow-2xs transition hover:bg-slate-50"
      >
        <LayoutGrid className="h-3.5 w-3.5 text-[#1A9DF8]" />
        <span>Reports Menu</span>
        <span className="rounded-md bg-[#0F2A5C]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#0F2A5C]">
          {isHotAxle ? "Hot Axle" : isDiagnostics ? "Reports" : "Brake Binding"}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Monitoring &amp; Reports
          </div>

          <Link
            href="/"
            onClick={() => setOpen(false)}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              !isHotAxle && !isDiagnostics
                ? "bg-[#0F2A5C] text-white"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Activity
              className={`h-4 w-4 ${
                !isHotAxle && !isDiagnostics ? "text-[#1A9DF8]" : "text-[#0F2A5C]"
              }`}
            />
            <div>
              <div>Brake Binding — Live</div>
              <div
                className={`text-[10px] font-normal ${
                  !isHotAxle && !isDiagnostics ? "text-slate-200" : "text-slate-400"
                }`}
              >
                Pneumatic gauges &amp; faults
              </div>
            </div>
          </Link>

          <Link
            href="/diagnostics"
            onClick={() => setOpen(false)}
            className={`mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isDiagnostics
                ? "bg-[#0F2A5C] text-white"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            <FileSpreadsheet
              className={`h-4 w-4 ${
                isDiagnostics ? "text-[#1A9DF8]" : "text-emerald-600"
              }`}
            />
            <div>
              <div>Reports</div>
              <div
                className={`text-[10px] font-normal ${
                  isDiagnostics ? "text-slate-200" : "text-slate-400"
                }`}
              >
                Brake Binding &amp; Hot Axle exports
              </div>
            </div>
          </Link>

          <Link
            href="/hot-axle"
            onClick={() => setOpen(false)}
            className={`mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isHotAxle
                ? "bg-[#0F2A5C] text-white"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Flame
              className={`h-4 w-4 ${
                isHotAxle ? "text-[#FF9800]" : "text-[#E53935]"
              }`}
            />
            <div>
              <div>Hot Axle Monitoring</div>
              <div
                className={`text-[10px] font-normal ${
                  isHotAxle ? "text-slate-200" : "text-slate-400"
                }`}
              >
                8-axle temp, charts &amp; alerts
              </div>
            </div>
          </Link>

          <div className="my-1.5 border-t border-slate-100" />

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      )}
    </div>
  );
}
