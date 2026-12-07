"use client";

import React from "react";
import { BatteryCharging, Clock, TrainFront } from "lucide-react";
import { HotAxleCoach, HotAxleStatus } from "@/types/hotAxle";
import { RadialTempGauge } from "./RadialTempGauge";

interface CoachCardProps {
  coach: HotAxleCoach;
  sequenceNumber: number;
  onSelect: (coach: HotAxleCoach) => void;
}

const BADGE_STYLES: Record<HotAxleStatus, string> = {
  Good: "bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7]",
  Warning: "bg-[#FFF8E1] text-[#BE8B22] border-[#FFE082]",
  Critical: "bg-[#FFEBEE] text-[#D32F2F] border-[#EF9A9A]",
};

const DOT_STYLES: Record<HotAxleStatus, string> = {
  Good: "bg-[#4CAF50]",
  Warning: "bg-[#FF9800]",
  Critical: "bg-[#E53935] animate-pulse",
};

export function CoachCard({ coach, sequenceNumber, onSelect }: CoachCardProps) {
  const formattedTime = new Date(coach.timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const batteryColor =
    coach.battery_status === "Low"
      ? "text-[#D32F2F]"
      : coach.battery_status === "High"
        ? "text-[#4CAF50]"
        : "text-[#BE8B22]";

  return (
    <button
      type="button"
      onClick={() => onSelect(coach)}
      className="group flex w-full flex-col rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#1A9DF8]/60 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#1A9DF8]/40"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-700">
              #{sequenceNumber}
            </span>
            <TrainFront className="h-3.5 w-3.5 text-[#0F2A5C]" />
            <span className="font-semibold text-slate-700">Train {coach.train_no}</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-slate-900 group-hover:text-[#0F2A5C]">
              {coach.coach_number}
            </span>
            <span className="truncate text-xs font-medium text-slate-500">
              {coach.coach_type}
            </span>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${BADGE_STYLES[coach.alert_status]}`}
        >
          {coach.alert_status}
        </span>
      </div>

      {/* Battery & Last Seen */}
      <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <BatteryCharging className={`h-4 w-4 ${batteryColor}`} />
          <span className="font-semibold text-slate-700">
            {coach.battery_percentage}%
          </span>
          <span className="text-slate-400">({coach.battery_voltage.toFixed(2)}V)</span>
        </div>
        <div className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          <span>{formattedTime}</span>
        </div>
      </div>

      {/* Radial Gauge */}
      <div className="my-3 flex items-center justify-center">
        <RadialTempGauge value={coach.maxTemp} status={coach.alert_status} />
      </div>

      {/* 8-Axle Mini Grid */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#F5F7FA] p-2.5">
        {coach.axles.map((axle) => (
          <div
            key={axle.label}
            className="flex flex-col items-center rounded-lg bg-white px-1.5 py-1.5 shadow-2xs"
          >
            <div className="flex items-center gap-1">
              <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[axle.status]}`} />
              <span className="text-[10px] font-semibold text-slate-500">
                {axle.label}
              </span>
            </div>
            <span
              className={`mt-0.5 text-xs font-bold ${
                axle.status === "Critical"
                  ? "text-[#D32F2F]"
                  : axle.status === "Warning"
                    ? "text-[#BE8B22]"
                    : "text-slate-800"
              }`}
            >
              {axle.temp.toFixed(1)}°
            </span>
          </div>
        ))}
      </div>
    </button>
  );
}
