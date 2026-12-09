"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  AlertCircle,
  AlertOctagon,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  FilterX,
  Flame,
  History,
  Radio,
  Search,
} from "lucide-react";
import {
  ApiError,
  getActiveFaults,
  getActiveFaultsAll,
  getCoachesByLocation,
  getPneumaticStatus,
  getPneumaticStatusAll,
} from "@/lib/api";
import { formatIST, getStatusStyle } from "@/lib/constants";
import {
  exportActiveFaultsExcel,
  exportLogHistoryExcel,
} from "@/lib/exportExcel";
import {
  exportActiveFaultsPdf,
  exportLogHistoryPdf,
} from "@/lib/exportPdf";
import { ActiveFault, CoachDevice, PneumaticReading } from "@/types/pneumatic";
import { HeaderBar } from "@/components/HeaderBar";
import { ExportDateRangeModal } from "@/components/ExportDateRangeModal";
import { HotAxleReportsSection } from "@/components/HotAxleReportsSection";

const PAGE_SIZE = 25;

function dayStartIso(dateOnly: string): string {
  return new Date(`${dateOnly}T00:00:00`).toISOString();
}

function dayEndIso(dateOnly: string): string {
  return new Date(`${dateOnly}T23:59:59.999`).toISOString();
}

function DiagnosticsContent() {
  const searchParams = useSearchParams();
  const initialModule =
    searchParams?.get("module") === "hot-axle" ? "hot-axle" : "brake-binding";
  const initialTab =
    searchParams?.get("tab") === "faults" ? "faults" : "history";

  const [reportModule, setReportModule] = useState<"brake-binding" | "hot-axle">(
    initialModule
  );
  const [hotAxleRefreshTick, setHotAxleRefreshTick] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<"history" | "faults">(initialTab);

  useEffect(() => {
    const mod = searchParams?.get("module");
    if (mod === "hot-axle" || mod === "brake-binding") {
      setReportModule(mod);
    }
    const tab = searchParams?.get("tab");
    if (tab === "faults" || tab === "history") {
      setActiveTab(tab);
    }
  }, [searchParams]);
  const [coaches, setCoaches] = useState<CoachDevice[]>([]);
  const [deviceId, setDeviceId] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [readings, setReadings] = useState<PneumaticReading[]>([]);
  const [faults, setFaults] = useState<ActiveFault[]>([]);
  const [page, setPage] = useState<number>(1);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportModal, setExportModal] = useState<{
    type: "history" | "faults";
    format: "xlsx" | "csv";
  } | null>(null);

  useEffect(() => {
    getCoachesByLocation()
      .then((list) => setCoaches(list))
      .catch(() => {
        // handled in fetchData
      });
  }, []);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setErrorBanner(null);

    const params = {
      deviceId: deviceId || undefined,
      from_date: fromDate ? new Date(fromDate).toISOString() : undefined,
      to_date: toDate ? new Date(toDate).toISOString() : undefined,
      limit: 1000,
    };

    try {
      const [statusRows, faultRows] = await Promise.all([
        getPneumaticStatus(params),
        getActiveFaults(params),
      ]);
      setReadings(
        [...statusRows].sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        )
      );
      setFaults(
        [...faultRows].sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        )
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorBanner(`API Error (${err.status}): ${err.message}`);
      } else {
        setErrorBanner("Failed to load diagnostics data.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [deviceId, fromDate, toDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // 15-second live auto-refresh for Brake Binding Live in Reports
  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      fetchData();
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh, fetchData]);

  const latestLive = readings[0] || null;
  const liveStyle = getStatusStyle(latestLive?.status);

  const filteredReadings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return readings;
    return readings.filter(
      (r) =>
        r.deviceId.toLowerCase().includes(q) ||
        r.trainNo.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q) ||
        (r.brakeFault || "").toLowerCase().includes(q)
    );
  }, [readings, searchQuery]);

  const filteredFaults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return faults;
    return faults.filter(
      (f) =>
        f.deviceId.toLowerCase().includes(q) ||
        f.coachNo.toLowerCase().includes(q) ||
        f.faultName.toLowerCase().includes(q) ||
        f.message.toLowerCase().includes(q)
    );
  }, [faults, searchQuery]);

  const activeRows =
    activeTab === "history" ? filteredReadings : filteredFaults;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedReadings = filteredReadings.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );
  const pagedFaults = filteredFaults.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleClearFilters = () => {
    setDeviceId("");
    setFromDate("");
    setToDate("");
    setSearchQuery("");
    setPage(1);
  };

  const handleExportLogHistory = async (
    format: "xlsx" | "csv",
    rangeFrom: string,
    rangeTo: string
  ) => {
    const key = `history-${format}`;
    setIsExporting(key);
    setExportProgress(0);
    setErrorBanner(null);
    try {
      const all = await getPneumaticStatusAll(
        {
          deviceId: deviceId || undefined,
          from_date: rangeFrom ? dayStartIso(rangeFrom) : undefined,
          to_date: rangeTo ? dayEndIso(rangeTo) : undefined,
        },
        setExportProgress
      );
      const q = searchQuery.trim().toLowerCase();
      const rows = q
        ? all.filter(
            (r) =>
              r.deviceId.toLowerCase().includes(q) ||
              r.trainNo.toLowerCase().includes(q) ||
              r.location.toLowerCase().includes(q) ||
              r.status.toLowerCase().includes(q) ||
              (r.brakeFault || "").toLowerCase().includes(q)
          )
        : all;
      if (rows.length === 0) {
        setErrorBanner("No log history records found for the selected range.");
        return;
      }
      exportLogHistoryExcel(rows, format);
      setExportModal(null);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to export log history."
      );
    } finally {
      setIsExporting(null);
      setExportProgress(0);
    }
  };

  const handleExportActiveFaults = async (
    format: "xlsx" | "csv",
    rangeFrom: string,
    rangeTo: string
  ) => {
    const key = `faults-${format}`;
    setIsExporting(key);
    setExportProgress(0);
    setErrorBanner(null);
    try {
      const all = await getActiveFaultsAll(
        {
          deviceId: deviceId || undefined,
          from_date: rangeFrom ? dayStartIso(rangeFrom) : undefined,
          to_date: rangeTo ? dayEndIso(rangeTo) : undefined,
        },
        setExportProgress
      );
      const q = searchQuery.trim().toLowerCase();
      const rows = q
        ? all.filter(
            (f) =>
              f.deviceId.toLowerCase().includes(q) ||
              f.coachNo.toLowerCase().includes(q) ||
              f.faultName.toLowerCase().includes(q) ||
              f.message.toLowerCase().includes(q)
          )
        : all;
      if (rows.length === 0) {
        setErrorBanner("No active fault records found for the selected range.");
        return;
      }
      exportActiveFaultsExcel(rows, format);
      setExportModal(null);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to export active faults."
      );
    } finally {
      setIsExporting(null);
      setExportProgress(0);
    }
  };

  const handlePdfDownload = async (type: "history" | "faults") => {
    setIsExporting(`pdf-${type}`);
    setErrorBanner(null);
    try {
      const filters = {
        deviceId: deviceId || undefined,
        fromDate: fromDate ? new Date(fromDate).toISOString() : undefined,
        toDate: toDate ? new Date(toDate).toISOString() : undefined,
      };
      if (type === "history") {
        exportLogHistoryPdf(filteredReadings, filters);
      } else {
        exportActiveFaultsPdf(filteredFaults, filters);
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to download PDF report."
      );
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9FAFC]">
      <HeaderBar
        onRefresh={() => {
          if (reportModule === "hot-axle") {
            setHotAxleRefreshTick((t) => t + 1);
          } else {
            fetchData();
          }
        }}
        isRefreshing={isLoading}
        autoRefresh={autoRefresh}
        onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {/* Unified Reports Module Switcher */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setReportModule("brake-binding")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                reportModule === "brake-binding"
                  ? "bg-[#0F2A5C] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Activity className="h-4 w-4 text-[#1A9DF8]" />
              Brake Binding Reports
            </button>

            <button
              type="button"
              onClick={() => setReportModule("hot-axle")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                reportModule === "hot-axle"
                  ? "bg-[#0F2A5C] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Flame className="h-4 w-4 text-[#FF9800]" />
              Hot Axle Reports
            </button>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {reportModule === "brake-binding"
              ? "Showing Brake Binding pneumatic telemetry & fault reports"
              : "Showing Hot Axle 8-axle temperature & alert reports"}
          </span>
        </section>

        {reportModule === "hot-axle" ? (
          <HotAxleReportsSection
            autoRefresh={autoRefresh}
            refreshTrigger={hotAxleRefreshTick}
          />
        ) : (
          <>
        {errorBanner && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorBanner}</span>
          </div>
        )}

        {/* Live Brake Binding Status Strip */}
        <section
          className={`rounded-2xl bg-gradient-to-r ${liveStyle.gradient} p-4 text-white shadow-md sm:p-5`}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-white/85 uppercase">
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                Brake Binding Live Feed
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className="font-[family-name:var(--font-poppins)] text-xl font-bold sm:text-2xl">
                  {latestLive ? latestLive.status.toUpperCase() : "WAITING FOR TELEMETRY"}
                </span>
                {latestLive && (
                  <span className="rounded-lg bg-black/20 px-2.5 py-1 font-mono text-xs font-semibold">
                    {latestLive.deviceId} • Coach {latestLive.coachNo}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-white/85">
                {latestLive
                  ? `Last Updated: ${formatIST(latestLive.timestamp)}`
                  : "Waiting for live readings from AWS Lambda..."}
              </p>
            </div>

            {latestLive && (
              <div className="grid grid-cols-4 gap-2 sm:gap-3">
                <div className="rounded-xl bg-white/15 px-3 py-2 text-center backdrop-blur-xs">
                  <p className="text-[10px] font-semibold text-white/75 uppercase">BP</p>
                  <p className="font-mono text-sm font-bold">{latestLive.bp.toFixed(2)}</p>
                </div>
                <div className="rounded-xl bg-white/15 px-3 py-2 text-center backdrop-blur-xs">
                  <p className="text-[10px] font-semibold text-white/75 uppercase">FP</p>
                  <p className="font-mono text-sm font-bold">{latestLive.fp.toFixed(2)}</p>
                </div>
                <div className="rounded-xl bg-white/15 px-3 py-2 text-center backdrop-blur-xs">
                  <p className="text-[10px] font-semibold text-white/75 uppercase">CR</p>
                  <p className="font-mono text-sm font-bold">{latestLive.cr.toFixed(2)}</p>
                </div>
                <div className="rounded-xl bg-white/15 px-3 py-2 text-center backdrop-blur-xs">
                  <p className="text-[10px] font-semibold text-white/75 uppercase">BC</p>
                  <p className="font-mono text-sm font-bold">{latestLive.bc.toFixed(2)}</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Top Export Actions & Title */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-[family-name:var(--font-poppins)] text-lg font-bold text-[#0F2A5C]">
              Pneumatic Log History &amp; Active Faults Reports
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              PDF exports the current filtered table; Excel &amp; CSV let you pick a custom date range.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1.5">
              <span className="px-2 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                Log History ({filteredReadings.length})
              </span>
              <button
                type="button"
                onClick={() => handlePdfDownload("history")}
                disabled={isExporting === "pdf-history" || filteredReadings.length === 0}
                title={
                  filteredReadings.length === 0
                    ? "No log history records in current filter"
                    : "Download Log History PDF"
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F2A5C] px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#163a7d] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <FileText className="h-3.5 w-3.5 text-[#1A9DF8]" />
                {isExporting === "pdf-history" ? "Exporting..." : "PDF"}
              </button>

              <button
                type="button"
                onClick={() => setExportModal({ type: "history", format: "xlsx" })}
                title="Select date range & export Log History Excel (.xlsx)"
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Excel
              </button>

              <button
                type="button"
                onClick={() => setExportModal({ type: "history", format: "csv" })}
                title="Select date range & export Log History CSV"
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-red-200/80 bg-red-50/50 p-1.5">
              <span className="px-2 text-[11px] font-bold tracking-wide text-red-700 uppercase">
                Active Faults ({filteredFaults.length})
              </span>
              <button
                type="button"
                onClick={() => handlePdfDownload("faults")}
                disabled={isExporting === "pdf-faults" || filteredFaults.length === 0}
                title={
                  filteredFaults.length === 0
                    ? "No active faults in current filter"
                    : "Download Active Faults PDF"
                }
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                {isExporting === "pdf-faults" ? "Exporting..." : "PDF"}
              </button>

              <button
                type="button"
                onClick={() => setExportModal({ type: "faults", format: "xlsx" })}
                title="Select date range & export Active Faults Excel (.xlsx)"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Excel
              </button>

              <button
                type="button"
                onClick={() => setExportModal({ type: "faults", format: "csv" })}
                title="Select date range & export Active Faults CSV"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>
          </div>
        </section>

        {exportModal && (
          <ExportDateRangeModal
            title={
              exportModal.type === "history"
                ? `Export Log History (${exportModal.format.toUpperCase()})`
                : `Export Active Faults (${exportModal.format.toUpperCase()})`
            }
            isExporting={isExporting !== null}
            progress={exportProgress}
            onClose={() => setExportModal(null)}
            onExport={(rangeFrom, rangeTo) =>
              exportModal.type === "history"
                ? handleExportLogHistory(exportModal.format, rangeFrom, rangeTo)
                : handleExportActiveFaults(exportModal.format, rangeFrom, rangeTo)
            }
          />
        )}

        {/* Filter Bar */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
                Device / Coach
              </label>
              <select
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
              >
                <option value="">All Devices</option>
                {coaches.map((c) => (
                  <option key={c.deviceId} value={c.deviceId}>
                    {c.coachNo} ({c.deviceId})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
                From Date (IST)
              </label>
              <input
                type="datetime-local"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
                To Date (IST)
              </label>
              <input
                type="datetime-local"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
                Search
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Device, Train, Status, Fault..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
                />
              </div>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <FilterX className="h-3.5 w-3.5 text-slate-500" />
                Clear Filters
              </button>
            </div>
          </div>
        </section>

        {/* Tabs & Data Table */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 pt-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("history");
                  setPage(1);
                }}
                className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-bold tracking-wide uppercase transition ${
                  activeTab === "history"
                    ? "border-[#0F2A5C] text-[#0F2A5C]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <History className="h-4 w-4" />
                LOG HISTORY ({filteredReadings.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("faults");
                  setPage(1);
                }}
                className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-bold tracking-wide uppercase transition ${
                  activeTab === "faults"
                    ? "border-red-600 text-red-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <AlertOctagon className="h-4 w-4" />
                ACTIVE FAULTS ({filteredFaults.length})
              </button>
            </div>

            <span className="pb-2 text-[11px] font-medium text-slate-500">
              Page {safePage} of {totalPages}
            </span>
          </div>

          <div className="overflow-x-auto p-4">
            {isLoading && activeRows.length === 0 ? (
              <div className="h-64 w-full animate-pulse rounded-xl bg-slate-100" />
            ) : activeTab === "history" ? (
              pagedReadings.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  No pneumatic log records match your filter criteria.
                </div>
              ) : (
                <table className="w-full min-w-[1150px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      <th className="py-2.5 pr-2">SR</th>
                      <th className="py-2.5 px-2">Timestamp (IST)</th>
                      <th className="py-2.5 px-2">Device ID</th>
                      <th className="py-2.5 px-2">Train No</th>
                      <th className="py-2.5 px-2">Location</th>
                      <th className="py-2.5 px-2 text-right">BP</th>
                      <th className="py-2.5 px-2 text-right">FP</th>
                      <th className="py-2.5 px-2 text-right">CR</th>
                      <th className="py-2.5 px-2 text-right">BC</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2">Applied Time</th>
                      <th className="py-2.5 px-2">Released Time</th>
                      <th className="py-2.5 px-2">Duration</th>
                      <th className="py-2.5 pl-2">Brake Fault</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedReadings.map((r, idx) => {
                      const sr = (safePage - 1) * PAGE_SIZE + idx + 1;
                      const st = getStatusStyle(r.status);
                      return (
                        <tr
                          key={`${r.deviceId}-${r.timestamp}-${sr}`}
                          className="hover:bg-slate-50"
                        >
                          <td className="py-2.5 pr-2 font-medium text-slate-500">
                            {sr}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap text-slate-800">
                            {formatIST(r.timestamp)}
                          </td>
                          <td className="py-2.5 px-2 font-mono text-[11px] font-semibold text-slate-700">
                            {r.deviceId}
                          </td>
                          <td className="py-2.5 px-2 text-slate-700">
                            {r.trainNo}
                          </td>
                          <td className="py-2.5 px-2 text-slate-600">
                            {r.location}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono font-semibold text-blue-600">
                            {r.bp.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono font-semibold text-emerald-600">
                            {r.fp.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono font-semibold text-amber-600">
                            {r.cr.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono font-bold text-red-600">
                            {r.bc.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${st.badgeBg} ${st.badgeText}`}
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap text-slate-600">
                            {r.appliedTime ? formatIST(r.appliedTime) : "—"}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap text-slate-600">
                            {r.releasedTime ? formatIST(r.releasedTime) : "—"}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap text-slate-700">
                            {r.duration || "—"}
                          </td>
                          <td className="py-2.5 pl-2 font-medium text-red-600">
                            {r.brakeFault || "NONE"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )
            ) : pagedFaults.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No active fault events match your filter criteria.
              </div>
            ) : (
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">SR</th>
                    <th className="py-2.5 px-3">Timestamp (IST)</th>
                    <th className="py-2.5 px-3">Device ID</th>
                    <th className="py-2.5 px-3">Coach No</th>
                    <th className="py-2.5 px-3">Fault Name</th>
                    <th className="py-2.5 pl-3">Event Message</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedFaults.map((f, idx) => {
                    const sr = (safePage - 1) * PAGE_SIZE + idx + 1;
                    return (
                      <tr key={`${f.id}-${sr}`} className="hover:bg-red-50/30">
                        <td className="py-2.5 pr-3 font-medium text-slate-500">
                          {sr}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-800">
                          {formatIST(f.timestamp)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-slate-700">
                          {f.deviceId}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          {f.coachNo}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-800">
                            {f.faultName}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-slate-700">
                          {f.message}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs">
              <span className="text-slate-500">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, activeRows.length)} of{" "}
                {activeRows.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
          </>
        )}
      </main>
    </div>
  );
}

export default function DiagnosticsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F9FAFC]">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#0F2A5C] border-t-transparent" />
        </div>
      }
    >
      <DiagnosticsContent />
    </Suspense>
  );
}
