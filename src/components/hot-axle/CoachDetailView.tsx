"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  TrainFront,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AxleReading,
  HotAxleCoach,
  HotAxleHistoryMeta,
  HotAxlePeriodKey,
  HotAxleStatus,
} from "@/types/hotAxle";
import { AXLE_META, fetchHistory } from "@/lib/hotAxleApi";
import { exportHotAxleCsv, exportHotAxlePdf } from "@/lib/hotAxleExport";
import { AxleDetailModal } from "./AxleDetailModal";

interface CoachDetailViewProps {
  coach: HotAxleCoach;
  onBack: () => void;
}

const AXLE_COLORS = [
  "#0F2A5C",
  "#1A9DF8",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
];

const BANNER_STYLES: Record<HotAxleStatus, string> = {
  Good: "border-[#A5D6A7] bg-[#E8F5E9] text-[#2E7D32]",
  Warning: "border-[#FFE082] bg-[#FFF8E1] text-[#BE8B22]",
  Critical: "border-[#EF9A9A] bg-[#FFEBEE] text-[#D32F2F]",
};

export function CoachDetailView({ coach, onBack }: CoachDetailViewProps) {
  const [period, setPeriod] = useState<HotAxlePeriodKey>("7D");
  const [customStart, setCustomStart] = useState(() =>
    new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [customEnd, setCustomEnd] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [selectedAxleFilter, setSelectedAxleFilter] = useState<number | "ALL">("ALL");
  const [page, setPage] = useState(1);

  const [historyRows, setHistoryRows] = useState<HotAxleCoach[]>([]);
  const [meta, setMeta] = useState<HotAxleHistoryMeta>({
    totalRecords: 0,
    currentPage: 1,
    totalPages: 1,
    limit: 15,
  });
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [modalAxle, setModalAxle] = useState<AxleReading | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingHistory(true);

    const now = new Date();
    let startDate: string;
    let endDate = now.toISOString();

    if (period === "CUSTOM") {
      startDate = new Date(customStart).toISOString();
      endDate = new Date(`${customEnd}T23:59:59`).toISOString();
    } else {
      const days = period === "30D" ? 30 : period === "15D" ? 15 : 7;
      startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
    }

    fetchHistory({
      deviceId: coach.device_id,
      axleNumber: selectedAxleFilter === "ALL" ? undefined : selectedAxleFilter,
      startDate,
      endDate,
      page,
      limit: 15,
    })
      .then((res) => {
        if (!active) return;
        setHistoryRows(res.data);
        setMeta(res.meta);
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    return () => {
      active = false;
    };
  }, [coach.device_id, period, customStart, customEnd, selectedAxleFilter, page]);

  const chartData = useMemo(() => {
    return [...historyRows].reverse().map((r) => ({
      time: new Date(r.timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      A11: r.a11_temp,
      A12: r.a12_temp,
      A21: r.a21_temp,
      A22: r.a22_temp,
      A31: r.a31_temp,
      A32: r.a32_temp,
      A41: r.a41_temp,
      A42: r.a42_temp,
    }));
  }, [historyRows]);

  const visibleAxles =
    selectedAxleFilter === "ALL"
      ? AXLE_META
      : AXLE_META.filter((a) => a.index === selectedAxleFilter);

  return (
    <div className="space-y-5">
      {/* Back button */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Monitor
      </button>

      {/* Train Info Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">Train No</span>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <TrainFront className="h-4 w-4 text-[#0F2A5C]" />
              {coach.train_no}
            </p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">Coach No</span>
            <p className="mt-0.5 text-sm font-bold text-slate-900">{coach.coach_number}</p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">
              Device / Master ID
            </span>
            <p className="mt-0.5 font-mono text-xs font-semibold text-slate-700">
              {coach.device_id}
            </p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">Coach Type</span>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">{coach.coach_type}</p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">
              Owning Railway
            </span>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">{coach.owning_rly}</p>
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">
              Last Updated
            </span>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              {new Date(coach.timestamp).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Coach Summary Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 ${BANNER_STYLES[coach.alert_status]}`}
      >
        <div className="flex items-center gap-2.5">
          {coach.alert_status === "Good" ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <AlertTriangle className="h-5 w-5" />
          )}
          <span className="text-sm font-bold">
            Overall Status: {coach.alert_status} (Max {coach.maxTemp.toFixed(1)}°C)
          </span>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span>8 Axles Monitored</span>
          <span>•</span>
          <span>
            {coach.axlesIssue} {coach.axlesIssue === 1 ? "Axle" : "Axles"} with Issue
          </span>
        </div>
      </div>

      {/* Live Axles List (8 cards) */}
      <div>
        <h3 className="mb-3 text-sm font-bold text-slate-800">
          Live Axles (Click any axle for single-axle trend)
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {coach.axles.map((axle) => (
            <button
              key={axle.label}
              type="button"
              onClick={() => setModalAxle(axle)}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition hover:border-[#1A9DF8] hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">
                  Axle #{axle.axleNumber} ({axle.label})
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    axle.status === "Critical"
                      ? "bg-[#FFEBEE] text-[#D32F2F]"
                      : axle.status === "Warning"
                        ? "bg-[#FFF8E1] text-[#BE8B22]"
                        : "bg-[#E8F5E9] text-[#2E7D32]"
                  }`}
                >
                  {axle.status}
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {axle.temp.toFixed(1)}°C
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
                <BatteryCharging className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  Battery: {coach.battery_status} ({coach.battery_voltage.toFixed(2)}V)
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* History & Charts Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Temperature History &amp; Trend (15-Min Buckets)
            </h3>
            <p className="text-xs text-slate-500">
              Thresholds: Warning &gt; 60°C | Critical &gt; 80°C
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["7D", "15D", "30D", "CUSTOM"] as HotAxlePeriodKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setPeriod(key);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  period === key
                    ? "bg-[#0F2A5C] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {key === "7D"
                  ? "7 Days"
                  : key === "15D"
                    ? "15 Days"
                    : key === "30D"
                      ? "30 Days"
                      : "Custom"}
              </button>
            ))}

            <select
              value={selectedAxleFilter}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedAxleFilter(v === "ALL" ? "ALL" : Number(v));
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">All 8 Axles</option>
              {AXLE_META.map((a) => (
                <option key={a.index} value={a.index}>
                  Axle {a.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => exportHotAxleCsv(historyRows, `coach-${coach.coach_number}-history`)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() =>
                exportHotAxlePdf(historyRows, `Coach ${coach.coach_number} Hot Axle History`)
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5" />
              PDF
            </button>
          </div>
        </div>

        {period === "CUSTOM" && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3 text-xs">
            <Calendar className="h-4 w-4 text-slate-500" />
            <label className="flex items-center gap-1.5 font-medium text-slate-600">
              From:
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded border border-slate-200 bg-white px-2 py-1"
              />
            </label>
            <label className="flex items-center gap-1.5 font-medium text-slate-600">
              To:
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded border border-slate-200 bg-white px-2 py-1"
              />
            </label>
          </div>
        )}

        {/* Recharts Multi-Line Chart */}
        <div className="mt-4 h-72 w-full">
          {loadingHistory ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              Loading 15-minute bucketed telemetry...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis domain={[0, 110]} tick={{ fontSize: 11, fill: "#64748B" }} unit="°C" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={60} stroke="#FF9800" strokeDasharray="4 4" />
                <ReferenceLine y={80} stroke="#E53935" strokeDasharray="4 4" />
                {visibleAxles.map((a, idx) => (
                  <Line
                    key={a.label}
                    type="monotone"
                    dataKey={a.label}
                    stroke={AXLE_COLORS[idx % AXLE_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Paginated History Table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <th className="px-3 py-2.5 font-semibold">Timestamp</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">Max °C</th>
                {AXLE_META.map((a) => (
                  <th key={a.label} className="px-2 py-2.5 font-semibold">
                    {a.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {historyRows.map((row, idx) => (
                <tr key={`${row.timestamp}-${idx}`} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2 whitespace-nowrap text-slate-700">
                    {new Date(row.timestamp).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        row.alert_status === "Critical"
                          ? "bg-[#FFEBEE] text-[#D32F2F]"
                          : row.alert_status === "Warning"
                            ? "bg-[#FFF8E1] text-[#BE8B22]"
                            : "bg-[#E8F5E9] text-[#2E7D32]"
                      }`}
                    >
                      {row.alert_status}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-bold text-slate-900">
                    {row.maxTemp.toFixed(1)}°
                  </td>
                  {row.axles.map((a) => (
                    <td
                      key={a.label}
                      className={`px-2 py-2 font-medium ${
                        a.status === "Critical"
                          ? "font-bold text-[#D32F2F]"
                          : a.status === "Warning"
                            ? "font-bold text-[#BE8B22]"
                            : "text-slate-600"
                      }`}
                    >
                      {a.temp.toFixed(1)}°
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {meta.currentPage} of {meta.totalPages} ({meta.totalRecords} buckets)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1 font-semibold text-slate-700 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1 font-semibold text-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {modalAxle && (
        <AxleDetailModal
          coach={coach}
          axle={modalAxle}
          onClose={() => setModalAxle(null)}
        />
      )}
    </div>
  );
}
