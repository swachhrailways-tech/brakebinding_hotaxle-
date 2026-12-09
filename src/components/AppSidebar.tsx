"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  FileSpreadsheet,
  Flame,
  LogOut,
  Pin,
  PinOff,
  TrainFront,
  X,
} from "lucide-react";

interface AppSidebarProps {
  pinned: boolean;
  hovered: boolean;
  onTogglePin: () => void;
  onHoverChange: (hovered: boolean) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AppSidebar({
  pinned,
  hovered,
  onTogglePin,
  onHoverChange,
  mobileOpen,
  onCloseMobile,
}: AppSidebarProps) {
  const pathname = usePathname();
  const isHotAxle = pathname?.startsWith("/hot-axle");
  const isReports =
    pathname?.startsWith("/diagnostics") || pathname?.startsWith("/reports");
  const isBrakeBinding = !isHotAxle && !isReports;

  const isExpanded = pinned || hovered;

  function handleLogout() {
    document.cookie = "sc_auth=; path=/; max-age=0";
    window.location.href = "/login";
  }

  const navItems = [
    {
      href: "/",
      label: "Brake Binding — Live",
      sublabel: "Pneumatic gauges & faults",
      active: isBrakeBinding,
      icon: Activity,
      activeIconClass: "text-[#1A9DF8]",
      inactiveIconClass: "text-[#0F2A5C]",
    },
    {
      href: "/hot-axle",
      label: "Hot Axle — Live",
      sublabel: "8-axle temp, charts & alerts",
      active: isHotAxle,
      icon: Flame,
      activeIconClass: "text-[#FF9800]",
      inactiveIconClass: "text-[#E53935]",
    },
    {
      href: "/diagnostics",
      label: "Reports",
      sublabel: "Brake Binding & Hot Axle exports",
      active: isReports,
      icon: FileSpreadsheet,
      activeIconClass: "text-[#1A9DF8]",
      inactiveIconClass: "text-emerald-600",
    },
  ];

  const sidebarContent = (isMobile: boolean) => {
    const showLabels = isMobile || isExpanded;
    return (
      <div className="flex h-full flex-col justify-between bg-white">
        <div>
          {/* Brand Header */}
          <div className="flex h-16 items-center justify-between border-b border-slate-200 px-3.5">
            <Link
              href="/"
              onClick={onCloseMobile}
              className={`flex items-center gap-2.5 overflow-hidden ${
                !showLabels ? "mx-auto" : ""
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2A5C] text-white shadow-sm">
                <TrainFront className="h-5 w-5 text-[#1A9DF8]" />
              </div>
              {showLabels && (
                <div className="min-w-0">
                  <div className="truncate font-[family-name:var(--font-poppins)] text-sm font-bold tracking-tight text-[#0F2A5C]">
                    Smart Coach
                  </div>
                  <div className="truncate text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Indian Railways
                  </div>
                </div>
              )}
            </Link>

            {isMobile ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              showLabels && (
                <button
                  type="button"
                  onClick={onTogglePin}
                  title={pinned ? "Unpin sidebar (collapse on leave)" : "Pin sidebar open"}
                  aria-label={pinned ? "Unpin sidebar" : "Pin sidebar open"}
                  className={`rounded-lg border p-1.5 transition ${
                    pinned
                      ? "border-[#0F2A5C]/20 bg-[#0F2A5C]/10 text-[#0F2A5C]"
                      : "border-slate-200 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  }`}
                >
                  {pinned ? (
                    <PinOff className="h-3.5 w-3.5" />
                  ) : (
                    <Pin className="h-3.5 w-3.5" />
                  )}
                </button>
              )
            )}
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5 p-3">
            {showLabels && (
              <div className="px-2.5 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Navigation
              </div>
            )}

            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onCloseMobile}
                  title={!showLabels ? item.label : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                    item.active
                      ? "bg-[#0F2A5C] text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  } ${!showLabels ? "justify-center px-2" : ""}`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      item.active
                        ? item.activeIconClass
                        : item.inactiveIconClass
                    }`}
                  />
                  {showLabels && (
                    <div className="min-w-0">
                      <div className="truncate">{item.label}</div>
                      <div
                        className={`truncate text-[10px] font-normal ${
                          item.active ? "text-slate-200" : "text-slate-400"
                        }`}
                      >
                        {item.sublabel}
                      </div>
                    </div>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer / Logout */}
        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={handleLogout}
            title={!showLabels ? "Logout" : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 ${
              !showLabels ? "justify-center px-2" : ""
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {showLabels && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Layout Spacer (prevents page content jump on hover) */}
      <div
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          pinned ? "lg:w-64" : "lg:w-[72px]"
        }`}
      />

      {/* Desktop Fixed Hover-Expand Sidebar */}
      <aside
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        className={`hidden border-r border-slate-200 bg-white transition-all duration-200 lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block ${
          isExpanded ? "lg:w-64 lg:shadow-xl" : "lg:w-[72px]"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
