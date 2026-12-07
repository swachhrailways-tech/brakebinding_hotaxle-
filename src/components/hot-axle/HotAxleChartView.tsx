"use client";

import React, { useState } from "react";
import { Activity, AlertOctagon, AlertTriangle, CheckCircle2 } from "lucide-react";
import { HotAxleCoach } from "@/types/hotAxle";

interface HotAxleChartViewProps {
  coaches: HotAxleCoach[];
  onSelectCoach: (coach: HotAxleCoach) => void;
}

export function HotAxleChartView({ coaches, onSelectCoach }: HotAxleChartViewProps) {
  const [trendDays, setTrendDays] = useState<7 | 15 | 30>(7);

  const total = coaches.length;
  const goodCount = coaches.filter((c) => c.alert_status === "Good").length;
  const warningCount = coaches.filter((c) => c.alert_status === "Warning").length;
  const criticalCount = coaches.filter((c) => c.alert_status === "Critical").length;

  return (
    <div className="space-y-6">
      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Coaches</span>
            <Activity className="h-4 w-4 text-[#0F2A5C]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{total}</p>
        </div>

        <div className="rounded-2xl border border-[#A5D6A7] bg-[#E8F5E9]/60 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#2E7D32]">
            <span>Good</span>
            <CheckCircle2 className="h-4 w-4 text-[#4CAF50]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#2E7D32]">{goodCount}</p>
        </div>

        <div className="rounded-2xl border border-[#FFE082] bg-[#FFF8E1]/70 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#BE8B22]">
            <span>Warning (&gt;60°C)</span>
            <AlertTriangle className="h-4 w-4 text-[#FF9800]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#BE8B22]">{warningCount}</p>
        </div>

        <div className="rounded-2xl border border-[#EF9A9A] bg-[#FFEBEE]/70 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#D32F2F]">
            <span>Critical (&gt;80°C)</span>
            <AlertOctagon className="h-4 w-4 text-[#E53935]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#D32F2F]">{criticalCount}</p>
        </div>
      </div>

      {/* Temperature Trends Horizontal Progress Bars */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Temperature Trends</h3>
            <p className="text-xs text-slate-500">
              Peak axle temperature per coach (scale: maxTemp / 100°C)
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {([7, 15, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setTrendDays(d)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  trendDays === d
                    ? "bg-[#0F2A5C] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {d} Days
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {coaches.map((c) => {
            const pct = Math.min(100, Math.max(0, c.maxTemp));
            const barColor =
              c.alert_status === "Critical"
                ? "bg-[#E53935]"
                : c.alert_status === "Warning"
                  ? "bg-[#FF9800]"
                  : "bg-[#4CAF50]";

            return (
              <div key={c.device_id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => onSelectCoach(c)}
                    className="font-semibold text-slate-800 hover:text-[#0F2A5C] hover:underline"
                  >
                    Train {c.train_no} • Coach {c.coach_number} ({c.coach_type})
                  </button>
                  <span className="font-bold text-slate-900">{c.maxTemp.toFixed(1)}°C / 100°C</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Full Coach Summary Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-3 text-base font-bold text-slate-900">Coach Summary Table</h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <th className="px-3 py-2.5 font-semibold">Coach No</th>
                <th className="px-3 py-2.5 font-semibold">Train No</th>
                <th className="px-3 py-2.5 font-semibold">Max Temp</th>
                <th className="px-3 py-2.5 font-semibold">Issue Axles</th>
                <th className="px-3 py-2.5 font-semibold">Battery</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {coaches.map((c) => (
                <tr
                  key={c.device_id}
                  onClick={() => onSelectCoach(c)}
                  className="cursor-pointer hover:bg-slate-50"
                >
                  <td className="px-3 py-2.5 font-bold text-[#0F2A5C]">{c.coach_number}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-700">{c.train_no}</td>
                  <td className="px-3 py-2.5 font-bold text-slate-900">
                    {c.maxTemp.toFixed(1)}°C
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{c.axlesIssue} / 8</td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {c.battery_percentage}% ({c.battery_voltage.toFixed(2)}V)
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        c.alert_status === "Critical"
                          ? "bg-[#FFEBEE] text-[#D32F2F]"
                          : c.alert_status === "Warning"
                            ? "bg-[#FFF8E1] text-[#BE8B22]"
                            : "bg-[#E8F5E9] text-[#2E7D32]"
                      }`}
                    >
                      {c.alert_status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-500">
                    {new Date(c.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
