"use client";

import React, { useState } from "react";
import { Download } from "lucide-react";

export type ExportFormat = "pdf" | "xlsx" | "csv";

export interface ReportDatasetOption {
  value: string;
  label: string;
  count: number;
  /** True when Excel/CSV opens a date-range modal (works even if current table has 0 rows). */
  supportsDateRangeForSpreadsheet?: boolean;
}

interface ReportExportBarProps {
  datasets: ReportDatasetOption[];
  isExporting?: boolean;
  onExport: (dataset: string, format: ExportFormat) => void;
}

export function ReportExportBar({
  datasets,
  isExporting = false,
  onExport,
}: ReportExportBarProps) {
  const [selectedDataset, setSelectedDataset] = useState<string>(
    datasets[0]?.value || ""
  );
  const [format, setFormat] = useState<ExportFormat>("pdf");

  const activeDataset =
    datasets.find((d) => d.value === selectedDataset) || datasets[0];

  const isDisabled =
    isExporting ||
    !activeDataset ||
    (activeDataset.count === 0 &&
      (format === "pdf" || !activeDataset.supportsDateRangeForSpreadsheet));

  const disabledReason =
    activeDataset && activeDataset.count === 0
      ? `No ${activeDataset.label.toLowerCase()} records in current filter`
      : undefined;

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
      <div className="flex flex-1 flex-col gap-2 sm:flex-initial sm:flex-row sm:items-center">
        <select
          aria-label="Select report dataset"
          value={activeDataset?.value || ""}
          onChange={(e) => setSelectedDataset(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#1A9DF8] focus:bg-white sm:w-48"
        >
          {datasets.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label} ({d.count})
            </option>
          ))}
        </select>

        <select
          aria-label="Select export format"
          value={format}
          onChange={(e) => setFormat(e.target.value as ExportFormat)}
          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#1A9DF8] focus:bg-white sm:w-40"
        >
          <option value="pdf">PDF (Current View)</option>
          <option value="xlsx">Excel (.xlsx)</option>
          <option value="csv">CSV (.csv)</option>
        </select>
      </div>

      <button
        type="button"
        disabled={isDisabled}
        title={isDisabled ? disabledReason : `Export ${activeDataset?.label} as ${format.toUpperCase()}`}
        onClick={() => activeDataset && onExport(activeDataset.value, format)}
        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F2A5C] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#163a7d] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Download className="h-3.5 w-3.5 text-[#1A9DF8]" />
        {isExporting ? "Exporting..." : "Export"}
      </button>
    </div>
  );
}
