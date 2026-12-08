"use client";

import React, { useState } from "react";
import { X } from "lucide-react";

interface ExportDateRangeModalProps {
  title: string;
  isExporting: boolean;
  progress: number;
  onClose: () => void;
  onExport: (fromDate: string, toDate: string) => void;
}

export function ExportDateRangeModal({
  title,
  isExporting,
  progress,
  onClose,
  onExport,
}: ExportDateRangeModalProps) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0F2A5C]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="text-slate-400 transition hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Choose a date range, or leave both empty to export all available
          history.
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500 uppercase">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#1A9DF8] focus:bg-white"
            />
          </div>
        </div>

        {isExporting && (
          <p className="mt-3 text-xs font-semibold text-[#0F2A5C]">
            Fetching full range... {progress.toLocaleString()} rows so far
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onExport(fromDate, toDate)}
            disabled={isExporting}
            className="rounded-lg bg-[#0F2A5C] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#163a7d] disabled:opacity-60"
          >
            {isExporting ? "Exporting..." : "Export"}
          </button>
        </div>
      </div>
    </div>
  );
}
