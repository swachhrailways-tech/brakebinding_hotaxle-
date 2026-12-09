"use client";

import React, { createContext, useContext, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { AppSidebar } from "@/components/AppSidebar";

interface SidebarContextValue {
  openMobileSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextValue>({
  openMobileSidebar: () => {},
});

export function useSidebar() {
  return useContext(SidebarContext);
}

export function MobileSidebarButton() {
  const { openMobileSidebar } = useSidebar();
  return (
    <button
      type="button"
      onClick={openMobileSidebar}
      aria-label="Open navigation menu"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-2xs transition hover:bg-slate-50 lg:hidden"
    >
      <Menu className="h-4 w-4" />
    </button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLogin = pathname?.startsWith("/login");
  if (isLogin) {
    return <>{children}</>;
  }

  return (
    <SidebarContext.Provider
      value={{ openMobileSidebar: () => setMobileOpen(true) }}
    >
      <div className="flex min-h-screen bg-[#F9FAFC]">
        <AppSidebar
          pinned={pinned}
          hovered={hovered}
          onTogglePin={() => setPinned((p) => !p)}
          onHoverChange={setHovered}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </SidebarContext.Provider>
  );
}
