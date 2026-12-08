"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BarChart3,
  FileSpreadsheet,
  RefreshCw,
  TrainFront,
  X,
} from "lucide-react";
import {
  acknowledgeAlert,
  fetchAlerts,
  fetchDashboardStatus,
  fetchFilters,
  fetchHistoryAll,
  isHotAxleApiConfigured,
} from "@/lib/hotAxleApi";
import { exportHotAxleCsv, exportHotAxleExcel } from "@/lib/hotAxleExport";
import {
  HotAxleAlert,
  HotAxleCoach,
  HotAxleFilterOptions,
  HotAxleStatus,
  HotAxleViewTab,
} from "@/types/hotAxle";
import { CornerModuleMenu } from "@/components/CornerModuleMenu";
import { CoachCard } from "@/components/hot-axle/CoachCard";
import { CoachDetailView } from "@/components/hot-axle/CoachDetailView";
import { HotAxleChartView } from "@/components/hot-axle/HotAxleChartView";
import { HotAxleAlertView } from "@/components/hot-axle/HotAxleAlertView";

export default function HotAxleMonitoringPage() {
  const [activeTab, setActiveTab] = useState<HotAxleViewTab>("monitor");
  const [coaches, setCoaches] = useState<HotAxleCoach[]>([]);
  const [alerts, setAlerts] = useState<HotAxleAlert[]>([]);
  const [filters, setFilters] = useState<HotAxleFilterOptions>({
    deviceIds: [],
    coachTypes: [],
    owningRlys: [],
    trainNos: [],
    coachNumbers: [],
  });

  // Cascading filter state
  const [trainFilter, setTrainFilter] = useState<string>("");
  const [coachTypeFilter, setCoachTypeFilter] = useState<string>("");
  const [coachNoFilter, setCoachNoFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"All" | HotAxleStatus>("All");

  const [selectedCoach, setSelectedCoach] = useState<HotAxleCoach | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>("--:--:--");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const apiReady = isHotAxleApiConfigured();

  // Custom date-range export
  const [rangeFrom, setRangeFrom] = useState<string>("");
  const [rangeTo, setRangeTo] = useState<string>("");
  const [isRangeExporting, setIsRangeExporting] = useState<string | null>(null);
  const [rangeExportProgress, setRangeExportProgress] = useState<number>(0);

  const loadAll = useCallback(async () => {
    if (!isHotAxleApiConfigured()) {
      setCoaches([]);
      setAlerts([]);
      setErrorBanner(
        "AWS Lambda API URL is not configured yet. Set NEXT_PUBLIC_HOT_AXLE_API_URL (or NEXT_PUBLIC_API_BASE_URL) to stream live Hot Axle data."
      );
      return;
    }

    setIsRefreshing(true);
    setErrorBanner(null);
    try {
      const [statusRes, filterRes, alertRes] = await Promise.all([
        fetchDashboardStatus(),
        fetchFilters(),
        fetchAlerts(),
      ]);
      setCoaches(statusRes.data);
      setFilters(filterRes);
      setAlerts(alertRes);
      setLastUpdated(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to load Hot Axle telemetry."
      );
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 15000);
    return () => clearInterval(timer);
  }, [loadAll]);

  // Cascading options
  const availableCoachTypes = useMemo(() => {
    const subset = trainFilter
      ? coaches.filter((c) => c.train_no === trainFilter)
      : coaches;
    return Array.from(new Set(subset.map((c) => c.coach_type))).sort();
  }, [coaches, trainFilter]);

  const availableCoachNumbers = useMemo(() => {
    let subset = coaches;
    if (trainFilter) subset = subset.filter((c) => c.train_no === trainFilter);
    if (coachTypeFilter) subset = subset.filter((c) => c.coach_type === coachTypeFilter);
    return Array.from(new Set(subset.map((c) => c.coach_number))).sort();
  }, [coaches, trainFilter, coachTypeFilter]);

  const filteredCoaches = useMemo(() => {
    return coaches.filter((c) => {
      if (trainFilter && c.train_no !== trainFilter) return false;
      if (coachTypeFilter && c.coach_type !== coachTypeFilter) return false;
      if (coachNoFilter && c.coach_number !== coachNoFilter) return false;
      if (statusFilter !== "All" && c.alert_status !== statusFilter) return false;
      return true;
    });
  }, [coaches, trainFilter, coachTypeFilter, coachNoFilter, statusFilter]);

  const activeAlertCount = useMemo(
    () => alerts.filter((a) => !a.acknowledged).length,
    [alerts]
  );

  function clearFilters() {
    setTrainFilter("");
    setCoachTypeFilter("");
    setCoachNoFilter("");
    setStatusFilter("All");
  }

  async function handleAcknowledge(id: number | string) {
    const updated = await acknowledgeAlert(id);
    setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
  }

  async function handleRangeExport(format: "xlsx" | "csv") {
    setIsRangeExporting(format);
    setRangeExportProgress(0);
    setErrorBanner(null);
    try {
      const data = await fetchHistoryAll(
        {
          deviceId: coachNoFilter
            ? filteredCoaches.find((c) => c.coach_number === coachNoFilter)
                ?.device_id
            : undefined,
          startDate: rangeFrom ? new Date(rangeFrom).toISOString() : undefined,
          endDate: rangeTo ? new Date(rangeTo).toISOString() : undefined,
        },
        setRangeExportProgress
      );
      if (data.length === 0) {
        setErrorBanner("No Hot Axle records found for the selected date range.");
        return;
      }
      if (format === "csv") {
        exportHotAxleCsv(data, "hot-axle-range-report");
      } else {
        exportHotAxleExcel(data, "hot-axle-range-report");
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to export the date range."
      );
    } finally {
      setIsRangeExporting(null);
      setRangeExportProgress(0);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-slate-900">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2A5C] text-white shadow-sm">
              <TrainFront className="h-5 w-5 text-[#1A9DF8]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-[#0F2A5C] sm:text-lg">
                  Hot Axle Monitoring
                </h1>
              </div>
              <p className="text-xs text-slate-500">
                Indian Railways Smart Coach — 8-Axle Temperature &amp; Alerting System
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadAll}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#1A9DF8] ${isRefreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => exportHotAxleExcel(filteredCoaches)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#4CAF50]" />
              Export Excel
            </button>

            <button
              type="button"
              onClick={() => exportHotAxleCsv(filteredCoaches)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#4CAF50]" />
              Export CSV
            </button>

            <CornerModuleMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {errorBanner && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{errorBanner}</span>
          </div>
        )}

        {/* View Switcher Tabs */}
        {!selectedCoach && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setActiveTab("monitor")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  activeTab === "monitor"
                    ? "bg-[#0F2A5C] text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                Monitor
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("chart")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  activeTab === "chart"
                    ? "bg-[#0F2A5C] text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Chart
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("alert")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  activeTab === "alert"
                    ? "bg-[#0F2A5C] text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Alert
                {activeAlertCount > 0 && (
                  <span className="ml-1 rounded-full bg-[#E53935] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {activeAlertCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Cascading Filter Bar */}
        {!selectedCoach && activeTab !== "alert" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={trainFilter}
                onChange={(e) => {
                  setTrainFilter(e.target.value);
                  setCoachTypeFilter("");
                  setCoachNoFilter("");
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="">All Trains</option>
                {filters.trainNos.map((t) => (
                  <option key={t} value={t}>
                    Train {t}
                  </option>
                ))}
              </select>

              <select
                value={coachTypeFilter}
                onChange={(e) => {
                  setCoachTypeFilter(e.target.value);
                  setCoachNoFilter("");
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="">All Types</option>
                {availableCoachTypes.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                value={coachNoFilter}
                onChange={(e) => setCoachNoFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="">All Coach Numbers</option>
                {availableCoachNumbers.map((n) => (
                  <option key={n} value={n}>
                    Coach {n}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["All", "Good", "Warning", "Critical"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    statusFilter === st
                      ? "border-[#0F2A5C] bg-[#0F2A5C] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {st}
                </button>
              ))}

              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              >
                <X className="h-3.5 w-3.5" />
                Clear Filters
              </button>
            </div>
          </div>
        )}

        {/* Custom Date Range Export */}
        {!selectedCoach && activeTab !== "alert" && (
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
                From Date
              </label>
              <input
                type="datetime-local"
                value={rangeFrom}
                onChange={(e) => setRangeFrom(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
                To Date
              </label>
              <input
                type="datetime-local"
                value={rangeTo}
                onChange={(e) => setRangeTo(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
              />
            </div>
            <button
              type="button"
              onClick={() => handleRangeExport("xlsx")}
              disabled={isRangeExporting !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-60"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#4CAF50]" />
              {isRangeExporting === "xlsx" ? "Exporting..." : "Export Range Excel"}
            </button>
            <button
              type="button"
              onClick={() => handleRangeExport("csv")}
              disabled={isRangeExporting !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-60"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#4CAF50]" />
              {isRangeExporting === "csv" ? "Exporting..." : "Export Range CSV"}
            </button>
            {isRangeExporting ? (
              <p className="pb-1.5 text-[11px] font-semibold text-[#0F2A5C]">
                Fetching full range... {rangeExportProgress.toLocaleString()} rows so far
              </p>
            ) : (
              <p className="pb-1.5 text-[11px] text-slate-400">
                Leave dates empty to export all available history. All matching
                records are fetched, however large.
              </p>
            )}
          </div>
        )}

        {/* Active Content */}
        {selectedCoach ? (
          <CoachDetailView
            coach={selectedCoach}
            onBack={() => setSelectedCoach(null)}
          />
        ) : activeTab === "monitor" ? (
          filteredCoaches.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              {apiReady
                ? "No coaches match the selected filters."
                : "No live devices loaded yet. Configure your AWS Lambda API URL to display Hot Axle telemetry."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCoaches.map((coach, idx) => (
                <CoachCard
                  key={coach.device_id}
                  coach={coach}
                  sequenceNumber={idx + 1}
                  onSelect={(c) => setSelectedCoach(c)}
                />
              ))}
            </div>
          )
        ) : activeTab === "chart" ? (
          <HotAxleChartView
            coaches={filteredCoaches}
            onSelectCoach={(c) => setSelectedCoach(c)}
          />
        ) : (
          <HotAxleAlertView alerts={alerts} onAcknowledge={handleAcknowledge} />
        )}
      </main>
    </div>
  );
}
