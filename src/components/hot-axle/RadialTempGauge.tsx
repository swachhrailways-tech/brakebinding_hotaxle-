"use client";

import React from "react";
import { HotAxleStatus } from "@/types/hotAxle";

interface RadialTempGaugeProps {
  value: number;
  status: HotAxleStatus;
  size?: number;
}

const STATUS_STROKE: Record<HotAxleStatus, string> = {
  Good: "#4CAF50",
  Warning: "#FF9800",
  Critical: "#E53935",
};

const STATUS_TRACK: Record<HotAxleStatus, string> = {
  Good: "#E8F5E9",
  Warning: "#FFF8E1",
  Critical: "#FFEBEE",
};

export function RadialTempGauge({
  value,
  status,
  size = 124,
}: RadialTempGaugeProps) {
  const clamped = Math.max(0, Math.min(120, value));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  // 270-degree arc
  const arcLength = circumference * 0.75;
  const filled = (clamped / 120) * arcLength;
  const strokeColor = STATUS_STROKE[status];
  const trackColor = STATUS_TRACK[status];

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 110 110" className="h-full w-full -rotate-[225deg]">
        <circle
          cx="55"
          cy="55"
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth="10"
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="round"
        />
        <circle
          cx="55"
          cy="55"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeDasharray={`${filled} ${circumference}`}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold tracking-tight text-slate-900">
          {value.toFixed(1)}°C
        </span>
        <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
          Max Temp
        </span>
      </div>
    </div>
  );
}
