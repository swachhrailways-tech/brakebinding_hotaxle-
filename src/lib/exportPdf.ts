import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { ActiveFault, PneumaticReading } from "@/types/pneumatic";
import { formatIST } from "./constants";

export interface PdfFilterSummary {
  deviceId?: string;
  fromDate?: string;
  toDate?: string;
}

function buildFilterText(filters?: PdfFilterSummary): string {
  const parts: string[] = [];
  if (filters?.deviceId) parts.push(`Device: ${filters.deviceId}`);
  if (filters?.fromDate) parts.push(`From: ${formatIST(filters.fromDate)}`);
  if (filters?.toDate) parts.push(`To: ${formatIST(filters.toDate)}`);
  return parts.length > 0 ? parts.join(" | ") : "All Devices & Dates";
}

function addReportHeader(
  doc: jsPDF,
  title: string,
  rowCount: number,
  filters?: PdfFilterSummary
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header banner
  doc.setFillColor(15, 42, 92); // #0F2A5C
  doc.rect(0, 0, pageWidth, 24, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("INDIAN RAILWAYS — PNEUMATIC MONITOR", 14, 10.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(title, 14, 17.5);

  // Meta row below banner
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8.5);
  const generatedAt = formatIST(new Date().toISOString());
  doc.text(`Generated: ${generatedAt} IST`, 14, 31);
  doc.text(`Records: ${rowCount}`, pageWidth - 14, 31, { align: "right" });
  doc.text(`Filter: ${buildFilterText(filters)}`, 14, 36);

  return 41;
}

function addPageFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Page ${i} of ${totalPages}`,
      pageWidth - 14,
      pageHeight - 8,
      { align: "right" }
    );
  }
}

export function exportLogHistoryPdf(
  rows: PneumaticReading[],
  filters?: PdfFilterSummary
): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const startY = addReportHeader(
    doc,
    "Pneumatic Log History Report",
    rows.length,
    filters
  );

  const body = rows.map((r, idx) => [
    idx + 1,
    formatIST(r.timestamp),
    r.deviceId,
    r.trainNo,
    r.location,
    r.bp.toFixed(2),
    r.fp.toFixed(2),
    r.cr.toFixed(2),
    r.bc.toFixed(2),
    r.status,
    r.appliedTime ? formatIST(r.appliedTime) : "—",
    r.releasedTime ? formatIST(r.releasedTime) : "—",
    r.duration || "—",
    r.brakeFault || "NONE",
  ]);

  autoTable(doc, {
    startY,
    head: [
      [
        "SR",
        "TIMESTAMP",
        "DEVICE ID",
        "TRAIN",
        "LOCATION",
        "BP",
        "FP",
        "CR",
        "BC",
        "STATUS",
        "APPLIED",
        "RELEASED",
        "DURATION",
        "BRAKE FAULT",
      ],
    ],
    body,
    styles: {
      fontSize: 7,
      cellPadding: 1.8,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 42, 92],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 10, right: 10, bottom: 14 },
  });

  addPageFooters(doc);
  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`pneumatic-log-history-${dateTag}.pdf`);
}

export function exportActiveFaultsPdf(
  rows: ActiveFault[],
  filters?: PdfFilterSummary
): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const startY = addReportHeader(
    doc,
    "Active Faults Report",
    rows.length,
    filters
  );

  const body = rows.map((r, idx) => [
    idx + 1,
    formatIST(r.timestamp),
    r.deviceId || "—",
    r.coachNo || "—",
    r.faultName || "—",
    r.severity || "—",
    r.message || "—",
  ]);

  autoTable(doc, {
    startY,
    head: [
      [
        "SR",
        "TIMESTAMP",
        "DEVICE ID",
        "COACH NO",
        "FAULT NAME",
        "SEVERITY",
        "EVENT MESSAGE",
      ],
    ],
    body,
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [185, 28, 28], // red-700 for active faults
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [254, 242, 242],
    },
    columnStyles: {
      0: { cellWidth: 12 },
      6: { cellWidth: 95 },
    },
    margin: { left: 10, right: 10, bottom: 14 },
  });

  addPageFooters(doc);
  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`pneumatic-active-faults-${dateTag}.pdf`);
}
