"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  FilterX,
  Flame,
  History,
  Search,
} from "lucide-react";
import {
  fetchAlerts,
  fetchFilters,
  fetchHistory,
  fetchHistoryAll,
} from "@/lib/hotAxleApi";
import { formatIST } from "@/lib/constants";
import {
  exportHotAxleAlertsExcel,
  exportHotAxleCsv,
  exportHotAxleExcel,
} from "@/lib/hotAxleExport";
import {
  exportHotAxleAlertsPdf,
  exportHotAxleHistoryPdf,
} from "@/lib/exportPdf";
import { HotAxleAlert, HotAxleCoach, HotAxleStatus } from "@/types/hotAxle";
import { ExportDateRangeModal } from "@/components/ExportDateRangeModal";

const PAGE_SIZE = 25;

function dayStartIso(dateOnly: string): string {
  return new Date(`${dateOnly}T00:00:00`).toISOString();
}

function dayEndIso(dateOnly: string): string {
  return new Date(`${dateOnly}T23:59:59.999`).toISOString();
}

function statusBadgeClass(status: HotAxleStatus): string {
  if (status === "Critical") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (status === "Warning") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-emerald-200 bg-emerald-50 text-emerald-700";
}

interface HotAxleReportsSectionProps {
  autoRefresh: boolean;
  refreshTrigger: number;
}

export function HotAxleReportsSection({
  autoRefresh,
  refreshTrigger,
}: HotAxleReportsSectionProps) {
  const [activeTab, setActiveTab] = useState<"history" | "alerts">("history");
  const [deviceOptions, setDeviceOptions] = useState<string[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | HotAxleStatus>("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [historyRows, setHistoryRows] = useState<HotAxleCoach[]>([]);
  const [alerts, setAlerts] = useState<HotAxleAlert[]>([]);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [exportModal, setExportModal] = useState<"xlsx" | "csv" | null>(null);

  useEffect(() => {
    fetchFilters()
      .then((opts) => setDeviceOptions(opts.deviceIds))
      .catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorBanner(null);
    try {
      const [histRes, alertRes] = await Promise.all([
        fetchHistory({
          deviceId: deviceId || undefined,
          startDate: fromDate ? new Date(fromDate).toISOString() : undefined,
          endDate: toDate ? new Date(toDate).toISOString() : undefined,
          page: 1,
          limit: 500,
        }),
        fetchAlerts(),
      ]);
      setHistoryRows(histRes.data);
      setAlerts(alertRes);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to load Hot Axle reports."
      );
    } finally {
      setIsLoading(false);
    }
  }, [deviceId, fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTrigger]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      loadData();
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadData]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return historyRows.filter((c) => {
      if (statusFilter !== "ALL" && c.alert_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.device_id.toLowerCase().includes(q) ||
        c.coach_number.toLowerCase().includes(q) ||
        c.train_no.toLowerCase().includes(q) ||
        c.alert_status.toLowerCase().includes(q)
      );
    });
  }, [historyRows, statusFilter, searchQuery]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fromMs = fromDate ? new Date(fromDate).getTime() : null;
    const toMs = toDate ? new Date(toDate).getTime() : null;

    return alerts.filter((a) => {
      if (deviceId && a.device_id !== deviceId) return false;
      if (
        statusFilter !== "ALL" &&
        statusFilter !== "Good" &&
        a.severity !== statusFilter
      ) {
        return false;
      }
      if (statusFilter === "Good") return false;
      const ts = new Date(a.created_at).getTime();
      if (fromMs && ts < fromMs) return false;
      if (toMs && ts > toMs) return false;
      if (!q) return true;
      return (
        a.device_id.toLowerCase().includes(q) ||
        a.coach_number.toLowerCase().includes(q) ||
        a.axle_label.toLowerCase().includes(q) ||
        a.message.toLowerCase().includes(q)
      );
    });
  }, [alerts, deviceId, statusFilter, fromDate, toDate, searchQuery]);

  const activeRows = activeTab === "history" ? filteredHistory : filteredAlerts;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedHistory = filteredHistory.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );
  const pagedAlerts = filteredAlerts.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const summary = useMemo(() => {
    let warningCount = 0;
    let criticalCount = 0;
    let peakTemp = 0;
    for (const c of filteredHistory) {
      if (c.alert_status === "Warning") warningCount += 1;
      if (c.alert_status === "Critical") criticalCount += 1;
      if (c.maxTemp > peakTemp) peakTemp = c.maxTemp;
    }
    return {
      total: filteredHistory.length,
      warningCount,
      criticalCount,
      peakTemp,
    };
  }, [filteredHistory]);

  const handleClearFilters = () => {
    setDeviceId("");
    setStatusFilter("ALL");
    setFromDate("");
    setToDate("");
    setSearchQuery("");
    setPage(1);
  };

  const handlePdfDownload = (type: "history" | "alerts") => {
    setIsExporting(`pdf-${type}`);
    setErrorBanner(null);
    try {
      const filters = {
        deviceId: deviceId || undefined,
        fromDate: fromDate ? new Date(fromDate).toISOString() : undefined,
        toDate: toDate ? new Date(toDate).toISOString() : undefined,
      };
      if (type === "history") {
        exportHotAxleHistoryPdf(filteredHistory, filters);
      } else {
        exportHotAxleAlertsPdf(filteredAlerts, filters);
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to generate Hot Axle PDF."
      );
    } finally {
      setIsExporting(null);
    }
  };

  const handleRangeHistoryExport = async (
    format: "xlsx" | "csv",
    rangeFrom: string,
    rangeTo: string
  ) => {
    setIsExporting(`history-${format}`);
    setExportProgress(0);
    setErrorBanner(null);
    try {
      const all = await fetchHistoryAll(
        {
          deviceId: deviceId || undefined,
          startDate: rangeFrom ? dayStartIso(rangeFrom) : undefined,
          endDate: rangeTo ? dayEndIso(rangeTo) : undefined,
        },
        setExportProgress
      );
      const q = searchQuery.trim().toLowerCase();
      const rows = all.filter((c) => {
        if (statusFilter !== "ALL" && c.alert_status !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          c.device_id.toLowerCase().includes(q) ||
          c.coach_number.toLowerCase().includes(q) ||
          c.train_no.toLowerCase().includes(q) ||
          c.alert_status.toLowerCase().includes(q)
        );
      });
      if (rows.length === 0) {
        setErrorBanner("No Hot Axle records found for the selected range.");
        return;
      }
      if (format === "csv") {
        exportHotAxleCsv(rows, "hot-axle-history");
      } else {
        exportHotAxleExcel(rows, "hot-axle-history");
      }
      setExportModal(null);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to export Hot Axle history."
      );
    } finally {
      setIsExporting(null);
      setExportProgress(0);
    }
  };

  return (
    <div className="space-y-5">
      {errorBanner && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Hot Axle Summary Strip */}
      <section className="rounded-2xl bg-gradient-to-r from-[#0F2A5C] to-[#173B7A] p-4 text-white shadow-md sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-white/80 uppercase">
              <Flame className="h-3.5 w-3.5 text-[#FF9800]" />
              Hot Axle 8-Axle Telemetry Summary
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <span className="font-[family-name:var(--font-poppins)] text-xl font-bold sm:text-2xl">
                {summary.criticalCount > 0
                  ? `${summary.criticalCount} CRITICAL`
                  : summary.warningCount > 0
                  ? `${summary.warningCount} WARNING`
                  : "ALL AXLES NORMAL"}
              </span>
              <span className="rounded-lg bg-black/20 px-2.5 py-1 font-mono text-xs font-semibold">
                Peak Temp: {summary.peakTemp.toFixed(1)}°C
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur-xs">
              <p className="text-[10px] font-semibold text-white/80 uppercase">
                Records
              </p>
              <p className="font-mono text-sm font-bold">{summary.total}</p>
            </div>
            <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur-xs">
              <p className="text-[10px] font-semibold text-white/80 uppercase">
                Warnings
              </p>
              <p className="font-mono text-sm font-bold text-amber-300">
                {summary.warningCount}
              </p>
            </div>
            <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur-xs">
              <p className="text-[10px] font-semibold text-white/80 uppercase">
                Critical
              </p>
              <p className="font-mono text-sm font-bold text-red-300">
                {summary.criticalCount}
              </p>
            </div>
            <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur-xs">
              <p className="text-[10px] font-semibold text-white/80 uppercase">
                Active Alerts
              </p>
              <p className="font-mono text-sm font-bold">{filteredAlerts.length}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Export Actions */}
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-[family-name:var(--font-poppins)] text-lg font-bold text-[#0F2A5C]">
            Hot Axle Temperature &amp; Alert Reports
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Export 8-axle temperature history (custom range for Excel/CSV) or Warning/Critical alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 p-1.5">
            <span className="px-2 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
              History ({filteredHistory.length})
            </span>
            <button
              type="button"
              onClick={() => handlePdfDownload("history")}
              disabled={isExporting === "pdf-history" || filteredHistory.length === 0}
              title={
                filteredHistory.length === 0
                  ? "No Hot Axle history records in current filter"
                  : "Download Hot Axle History PDF"
              }
              className="inline-flex items-center gap-1 rounded-lg bg-[#0F2A5C] px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#163a7d] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FileText className="h-3.5 w-3.5 text-[#1A9DF8]" />
              {isExporting === "pdf-history" ? "Exporting..." : "PDF"}
            </button>

            <button
              type="button"
              onClick={() => setExportModal("xlsx")}
              title="Select date range & export Hot Axle History Excel (.xlsx)"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel
            </button>

            <button
              type="button"
              onClick={() => setExportModal("csv")}
              title="Select date range & export Hot Axle History CSV"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-red-200/80 bg-red-50/50 p-1.5">
            <span className="px-2 text-[11px] font-bold tracking-wide text-red-700 uppercase">
              Alerts ({filteredAlerts.length})
            </span>
            <button
              type="button"
              onClick={() => handlePdfDownload("alerts")}
              disabled={isExporting === "pdf-alerts" || filteredAlerts.length === 0}
              title={
                filteredAlerts.length === 0
                  ? "No Hot Axle alerts in current filter"
                  : "Download Hot Axle Alerts PDF"
              }
              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              {isExporting === "pdf-alerts" ? "Exporting..." : "PDF"}
            </button>

            <button
              type="button"
              onClick={() => exportHotAxleAlertsExcel(filteredAlerts, "xlsx")}
              disabled={filteredAlerts.length === 0}
              title={
                filteredAlerts.length === 0
                  ? "No Hot Axle alerts in current filter"
                  : "Download Hot Axle Alerts Excel (.xlsx)"
              }
              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel
            </button>

            <button
              type="button"
              onClick={() => exportHotAxleAlertsExcel(filteredAlerts, "csv")}
              disabled={filteredAlerts.length === 0}
              title={
                filteredAlerts.length === 0
                  ? "No Hot Axle alerts in current filter"
                  : "Download Hot Axle Alerts CSV"
              }
              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Device
            </label>
            <select
              value={deviceId}
              onChange={(e) => {
                setDeviceId(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
            >
              <option value="">All Devices</option>
              {deviceOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "ALL" | HotAxleStatus);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="Good">Good</option>
              <option value="Warning">Warning</option>
              <option value="Critical">Critical</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              From Date
            </label>
            <input
              type="datetime-local"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              To Date
            </label>
            <input
              type="datetime-local"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Coach, train, axle..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <FilterX className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          </div>
        </div>
      </section>

      {/* Tabs + Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab("history");
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === "history"
                  ? "bg-[#0F2A5C] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Hot Axle History ({filteredHistory.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("alerts");
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === "alerts"
                  ? "bg-red-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Hot Axle Alerts ({filteredAlerts.length})
            </button>
          </div>

          <span className="text-xs text-slate-500">
            Page {safePage} of {totalPages}
          </span>
        </div>

        {activeTab === "history" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-2 py-2.5">SR</th>
                  <th className="px-2 py-2.5">Timestamp (IST)</th>
                  <th className="px-2 py-2.5">Coach</th>
                  <th className="px-2 py-2.5">Train</th>
                  <th className="px-2 py-2.5">Status</th>
                  <th className="px-2 py-2.5 text-right">Max (°C)</th>
                  <th className="px-2 py-2.5 text-right">A11</th>
                  <th className="px-2 py-2.5 text-right">A12</th>
                  <th className="px-2 py-2.5 text-right">A21</th>
                  <th className="px-2 py-2.5 text-right">A22</th>
                  <th className="px-2 py-2.5 text-right">A31</th>
                  <th className="px-2 py-2.5 text-right">A32</th>
                  <th className="px-2 py-2.5 text-right">A41</th>
                  <th className="px-2 py-2.5 text-right">A42</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading && pagedHistory.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-10 text-center text-slate-400">
                      Loading Hot Axle telemetry history...
                    </td>
                  </tr>
                ) : pagedHistory.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-10 text-center text-slate-400">
                      No Hot Axle records match your current filters.
                    </td>
                  </tr>
                ) : (
                  pagedHistory.map((c, idx) => {
                    const sr = (safePage - 1) * PAGE_SIZE + idx + 1;
                    return (
                      <tr key={`${c.id}-${sr}`} className="hover:bg-slate-50/70">
                        <td className="px-2 py-2.5 font-mono text-slate-400">
                          {sr}
                        </td>
                        <td className="px-2 py-2.5 whitespace-nowrap text-slate-700">
                          {formatIST(c.timestamp)}
                        </td>
                        <td className="px-2 py-2.5 font-semibold text-slate-800">
                          {c.coach_number}
                        </td>
                        <td className="px-2 py-2.5 text-slate-700">
                          {c.train_no}
                        </td>
                        <td className="px-2 py-2.5">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${statusBadgeClass(
                              c.alert_status
                            )}`}
                          >
                            {c.alert_status}
                          </span>
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono font-bold text-slate-900">
                          {c.maxTemp.toFixed(1)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-slate-700">
                          {c.a11_temp.toFixed(1)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-slate-700">
                          {c.a12_temp.toFixed(1)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-slate-700">
                          {c.a21_temp.toFixed(1)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-slate-700">
                          {c.a22_temp.toFixed(1)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-slate-700">
                          {c.a31_temp.toFixed(1)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-slate-700">
                          {c.a32_temp.toFixed(1)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-slate-700">
                          {c.a41_temp.toFixed(1)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-slate-700">
                          {c.a42_temp.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-3 py-2.5">SR</th>
                  <th className="px-3 py-2.5">Timestamp (IST)</th>
                  <th className="px-3 py-2.5">Coach</th>
                  <th className="px-3 py-2.5">Axle</th>
                  <th className="px-3 py-2.5 text-right">Max Temp</th>
                  <th className="px-3 py-2.5">Severity</th>
                  <th className="px-3 py-2.5">Event Message</th>
                  <th className="px-3 py-2.5">Ack</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading && pagedAlerts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      Loading Hot Axle alerts...
                    </td>
                  </tr>
                ) : pagedAlerts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No Hot Axle alerts match your current filters.
                    </td>
                  </tr>
                ) : (
                  pagedAlerts.map((a, idx) => {
                    const sr = (safePage - 1) * PAGE_SIZE + idx + 1;
                    return (
                      <tr key={`${a.id}-${sr}`} className="hover:bg-red-50/40">
                        <td className="px-3 py-2.5 font-mono text-slate-400">
                          {sr}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                          {formatIST(a.created_at)}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-800">
                          {a.coach_number}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                          {a.axle_label}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-red-700">
                          {a.max_temp.toFixed(1)}°C
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${statusBadgeClass(
                              a.severity
                            )}`}
                          >
                            {a.severity}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {a.message}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {a.acknowledged ? "Yes" : "No"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-xs text-slate-500">
            Showing {activeRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}{" "}
            to {Math.min(safePage * PAGE_SIZE, activeRows.length)} of{" "}
            {activeRows.length} entries
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {exportModal && (
        <ExportDateRangeModal
          title={`Export Hot Axle History (${exportModal.toUpperCase()})`}
          isExporting={isExporting !== null}
          progress={exportProgress}
          onClose={() => setExportModal(null)}
          onExport={(rangeFrom, rangeTo) =>
            handleRangeHistoryExport(exportModal, rangeFrom, rangeTo)
          }
        />
      )}
    </div>
  );
}
