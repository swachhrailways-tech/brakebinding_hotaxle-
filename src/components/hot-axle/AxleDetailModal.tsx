"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AxleReading, HotAxleCoach } from "@/types/hotAxle";
import { fetchHistory } from "@/lib/hotAxleApi";

interface AxleDetailModalProps {
  coach: HotAxleCoach;
  axle: AxleReading;
  onClose: () => void;
}

export function AxleDetailModal({ coach, axle, onClose }: AxleDetailModalProps) {
  const [series, setSeries] = useState<Array<{ time: string; temp: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchHistory({
      deviceId: coach.device_id,
      axleNumber: axle.axleNumber,
      limit: 96,
    })
      .then((res) => {
        if (!active) return;
        const points = [...res.data]
          .reverse()
          .map((row) => ({
            time: new Date(row.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            temp: row.isolatedAxle?.temp ?? row[axle.field],
          }));
        setSeries(points);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [coach.device_id, axle.axleNumber, axle.field]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Single Axle Trend (15-Min Buckets)
            </span>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900">
              Coach {coach.coach_number} — Axle {axle.label} (Axle #{axle.axleNumber})
            </h3>
            <p className="text-xs text-slate-500">
              Current Temp:{" "}
              <strong className="text-slate-900">{axle.temp.toFixed(1)}°C</strong> • Status:{" "}
              <strong
                className={
                  axle.status === "Critical"
                    ? "text-[#D32F2F]"
                    : axle.status === "Warning"
                      ? "text-[#BE8B22]"
                      : "text-[#4CAF50]"
                }
              >
                {axle.status}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 h-72 w-full">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              Loading 15-minute axle trend...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#64748B" }} minTickGap={24} />
                <YAxis domain={[0, 110]} tick={{ fontSize: 11, fill: "#64748B" }} unit="°C" />
                <Tooltip
                  formatter={(val: number) => [`${val.toFixed(1)}°C`, `Axle ${axle.label}`]}
                />
                <ReferenceLine
                  y={60}
                  stroke="#FF9800"
                  strokeDasharray="4 4"
                  label={{ value: "Warning 60°C", fill: "#BE8B22", fontSize: 11, position: "insideTopRight" }}
                />
                <ReferenceLine
                  y={80}
                  stroke="#E53935"
                  strokeDasharray="4 4"
                  label={{ value: "Critical 80°C", fill: "#D32F2F", fontSize: 11, position: "insideTopRight" }}
                />
                <Line
                  type="monotone"
                  dataKey="temp"
                  stroke="#0F2A5C"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
