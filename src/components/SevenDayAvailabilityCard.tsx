"use client";

import React from "react";
import { CalendarDays } from "lucide-react";
import { SevenDayBucket } from "@/types/pneumatic";

interface SevenDayAvailabilityCardProps {
  buckets: SevenDayBucket[];
  selectedBucketIndex: number | null;
  onSelectBucket: (bucket: SevenDayBucket) => void;
}

export function SevenDayAvailabilityCard({
  buckets,
  selectedBucketIndex,
  onSelectBucket,
}: SevenDayAvailabilityCardProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[#0F2A5C]" />
          <h3 className="font-[family-name:var(--font-poppins)] text-sm font-bold tracking-wide text-slate-800 uppercase">
            Seven-Day Telemetry Availability
          </h3>
        </div>
        <span className="text-xs text-slate-500">
          Click any 24h interval to inspect recorded pressure history
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {buckets.map((b) => {
          const isSelected = selectedBucketIndex === b.dayIndex;
          return (
            <button
              key={b.dayIndex}
              type="button"
              onClick={() => onSelectBucket(b)}
              className={`flex flex-col items-start justify-between rounded-xl border p-3 text-left transition ${
                isSelected
                  ? "border-[#0F2A5C] ring-2 ring-[#0F2A5C]/20"
                  : b.hasData
                  ? "border-blue-200 bg-blue-50/70 hover:border-blue-300"
                  : "border-slate-200 bg-slate-100/80 hover:border-slate-300"
              }`}
            >
              <div className="w-full">
                <p className="text-xs font-bold text-slate-800">{b.dateLabel}</p>
                <p className="mt-0.5 text-[10px] leading-tight text-slate-500">
                  {b.intervalLabel}
                </p>
              </div>

              <div className="mt-2.5 flex w-full items-center justify-between gap-1">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    b.hasData
                      ? "bg-blue-100 text-blue-800"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {b.hasData ? "Recorded" : "No data"}
                </span>
                <span className="text-[11px] font-semibold text-slate-700">
                  {b.readingCount.toLocaleString()}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
