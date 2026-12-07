"use client";

import React from "react";
import { AlertOctagon, AlertTriangle, Check, CheckCircle2, Clock } from "lucide-react";
import { HotAxleAlert } from "@/types/hotAxle";

interface HotAxleAlertViewProps {
  alerts: HotAxleAlert[];
  onAcknowledge: (id: number | string) => Promise<void>;
}

export function HotAxleAlertView({ alerts, onAcknowledge }: HotAxleAlertViewProps) {
  const activeCritical = alerts.filter(
    (a) => a.severity === "Critical" && !a.acknowledged
  ).length;
  const activeWarning = alerts.filter(
    (a) => a.severity === "Warning" && !a.acknowledged
  ).length;

  return (
    <div className="space-y-4">
      {/* Header Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <h3 className="text-base font-bold text-slate-900">Active Hot Axle Alerts</h3>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EF9A9A] bg-[#FFEBEE] px-3 py-1 text-xs font-bold text-[#D32F2F]">
            <AlertOctagon className="h-3.5 w-3.5" />
            {activeCritical} Critical
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFE082] bg-[#FFF8E1] px-3 py-1 text-xs font-bold text-[#BE8B22]">
            <AlertTriangle className="h-3.5 w-3.5" />
            {activeWarning} Warning
          </span>
        </div>
      </div>

      {/* Alert Cards */}
      {alerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <CheckCircle2 className="h-10 w-10 text-[#4CAF50]" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            No Hot Axle alerts recorded.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const isCritical = alert.severity === "Critical";
            const cardColors = alert.acknowledged
              ? "border-slate-200 bg-white opacity-75"
              : isCritical
                ? "border-[#EF9A9A] bg-[#FFEBEE]"
                : "border-[#FFE082] bg-[#FFF8E1]";

            return (
              <div
                key={alert.id}
                className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-4 shadow-2xs transition ${cardColors}`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {isCritical ? (
                      <AlertOctagon className="h-4 w-4 text-[#D32F2F]" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-[#BE8B22]" />
                    )}
                    <span
                      className={`text-sm font-bold ${
                        isCritical ? "text-[#D32F2F]" : "text-[#BE8B22]"
                      }`}
                    >
                      {alert.title}
                    </span>
                    <span className="rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      Train {alert.train_no} • Coach {alert.coach_number}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700">{alert.message}</p>

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(alert.created_at).toLocaleString()}
                    </span>
                    <span>
                      Offending Axle: <strong>{alert.axle_label}</strong> (
                      <strong>{Number(alert.max_temp).toFixed(1)}°C</strong>)
                    </span>
                  </div>
                </div>

                <div>
                  {alert.acknowledged ? (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                      <Check className="h-3.5 w-3.5" />
                      Acknowledged
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAcknowledge(alert.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2A5C] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#163a7d]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
