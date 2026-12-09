"use client";

import React, { useState } from "react";
import { Download } from "lucide-react";

export type ExportFormat = "pdf" | "xlsx" | "csv";

export interface ReportDatasetOption {
  value: string;
  label: string;
}

interface ReportExportBarProps {
  datasets: ReportDatasetOption[];
  isExporting?: boolean;
  exportProgress?: number;
  onExport: (dataset: string, format: ExportFormat) => void;
}

export function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function getPresetDateRange(preset: "today" | "24h" | "7d"): {
  from: string;
  to: string;
} {
  const now = new Date();
  if (preset === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 0, 0);
    return {
      from: toLocalDateTimeInput(start),
      to: toLocalDateTimeInput(end),
    };
  }
  if (preset === "24h") {
    const start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    return {
      from: toLocalDateTimeInput(start),
      to: toLocalDateTimeInput(now),
    };
  }
  const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  start.setHours(0, 0, 0, 0);
  const end = new Date(now);
  end.setHours(23, 59, 0, 0);
  return {
    from: toLocalDateTimeInput(start),
    to: toLocalDateTimeInput(end),
  };
}

export function ReportExportBar({
  datasets,
  isExporting = false,
  exportProgress = 0,
  onExport,
}: ReportExportBarProps) {
  const [selectedDataset, setSelectedDataset] = useState<string>(
    datasets[0]?.value || ""
  );
  const [format, setFormat] = useState<ExportFormat>("pdf");

  const activeDataset =
    datasets.find((d) => d.value === selectedDataset) || datasets[0];

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
      <div className="flex flex-1 flex-col gap-2 sm:flex-initial sm:flex-row sm:items-center">
        <select
          aria-label="Select report dataset"
          value={activeDataset?.value || ""}
          onChange={(e) => setSelectedDataset(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#1A9DF8] focus:bg-white sm:w-44"
        >
          {datasets.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Select export format"
          value={format}
          onChange={(e) => setFormat(e.target.value as ExportFormat)}
          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#1A9DF8] focus:bg-white sm:w-36"
        >
          <option value="pdf">PDF</option>
          <option value="xlsx">Excel (.xlsx)</option>
          <option value="csv">CSV (.csv)</option>
        </select>
      </div>

      <button
        type="button"
        disabled={isExporting || !activeDataset}
        title={`Download ${activeDataset?.label} as ${format.toUpperCase()} for the selected date range`}
        onClick={() => activeDataset && onExport(activeDataset.value, format)}
        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2A5C] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#163a7d] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download className="h-3.5 w-3.5 text-[#1A9DF8]" />
        {isExporting
          ? exportProgress > 0
            ? `Exporting (${exportProgress})...`
            : "Exporting..."
          : "Export"}
      </button>
    </div>
  );
}
