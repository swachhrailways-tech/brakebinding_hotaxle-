"use client";

import React from "react";
import { BarChart3 } from "lucide-react";
import { HistoricalSummary } from "@/types/pneumatic";

interface HistoricalSummaryCardProps {
  summary: HistoricalSummary;
}

function fmtPressure(val: number | null): string {
  return val === null ? "Not available" : `${val.toFixed(2)} kg/cm²`;
}

export function HistoricalSummaryCard({ summary }: HistoricalSummaryCardProps) {
  const items = [
    { label: "Total Recorded Readings", value: summary.totalReadings.toLocaleString() },
    { label: "Brake-Binding Flagged", value: summary.brakeBindingFlagged.toLocaleString() },
    { label: "DV / BC Defect Flagged", value: summary.dvBcDefectFlagged.toLocaleString() },
    { label: "Emergency Brake Flagged", value: summary.emergencyBrakeFlagged.toLocaleString() },
    { label: "Max BP", value: fmtPressure(summary.maxBp) },
    { label: "Max FP", value: fmtPressure(summary.maxFp) },
    { label: "Max CR", value: fmtPressure(summary.maxCr) },
    { label: "Max BC", value: fmtPressure(summary.maxBc) },
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-3 flex items-center gap-2">
        <BarChart3 className="h-4 w-4 text-[#0F2A5C]" />
        <h3 className="font-[family-name:var(--font-poppins)] text-sm font-bold tracking-wide text-slate-800 uppercase">
          Seven-Day Historical Analytical Summary
        </h3>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
          >
            <p className="text-[11px] font-medium text-slate-500">{item.label}</p>
            <p className="mt-1 font-[family-name:var(--font-poppins)] text-sm font-bold text-slate-900">
              {item.value}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
