import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ActiveFault, PneumaticReading } from "@/types/pneumatic";
import { formatIST } from "./constants";

export function exportLogHistoryExcel(
  rows: PneumaticReading[],
  format: "xlsx" | "csv" = "xlsx"
): void {
  const data = rows.map((r, idx) => ({
    SR: idx + 1,
    TIMESTAMP: formatIST(r.timestamp),
    "DEVICE ID": r.deviceId,
    TRAIN: r.trainNo,
    LOCATION: r.location,
    BP: r.bp.toFixed(2),
    FP: r.fp.toFixed(2),
    CR: r.cr.toFixed(2),
    BC: r.bc.toFixed(2),
    STATUS: r.status,
    APPLIED: r.appliedTime ? formatIST(r.appliedTime) : "—",
    RELEASED: r.releasedTime ? formatIST(r.releasedTime) : "—",
    DURATION: r.duration || "—",
    "BRAKE FAULT": r.brakeFault || "NONE",
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Log History");
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    workbook,
    `pneumatic-log-history-${dateTag}.${format}`,
    { bookType: format }
  );
}

export function exportActiveFaultsExcel(
  rows: ActiveFault[],
  format: "xlsx" | "csv" = "xlsx"
): void {
  const data = rows.map((r, idx) => ({
    SR: idx + 1,
    TIMESTAMP: formatIST(r.timestamp),
    "DEVICE ID": r.deviceId,
    "COACH NO": r.coachNo,
    "FAULT NAME": r.faultName,
    "EVENT MESSAGE": r.message,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Active Faults");
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    workbook,
    `pneumatic-active-faults-${dateTag}.${format}`,
    { bookType: format }
  );
}

export function exportLogHistoryPdf(rows: PneumaticReading[]): void {
  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFontSize(16);
  doc.setTextColor(15, 42, 92);
  doc.text("Pneumatic Log History", 14, 16);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated: ${new Date().toLocaleString()} | Total Records: ${rows.length}`,
    14,
    23
  );

  autoTable(doc, {
    startY: 28,
    head: [
      [
        "Timestamp (IST)",
        "Device ID",
        "Train",
        "Location",
        "BP",
        "FP",
        "CR",
        "BC",
        "Status",
        "Brake Fault",
      ],
    ],
    body: rows.map((r) => [
      formatIST(r.timestamp),
      r.deviceId,
      r.trainNo,
      r.location,
      r.bp.toFixed(2),
      r.fp.toFixed(2),
      r.cr.toFixed(2),
      r.bc.toFixed(2),
      r.status,
      r.brakeFault || "NONE",
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 42, 92] },
  });

  doc.save(`pneumatic-log-history-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportActiveFaultsPdf(rows: ActiveFault[]): void {
  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFontSize(16);
  doc.setTextColor(185, 28, 28);
  doc.text("Active Faults Report", 14, 16);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated: ${new Date().toLocaleString()} | Total Records: ${rows.length}`,
    14,
    23
  );

  autoTable(doc, {
    startY: 28,
    head: [
      ["Timestamp (IST)", "Device ID", "Coach No", "Fault Name", "Event Message"],
    ],
    body: rows.map((r) => [
      formatIST(r.timestamp),
      r.deviceId,
      r.coachNo,
      r.faultName,
      r.message,
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [185, 28, 28] },
  });

  doc.save(`pneumatic-active-faults-${new Date().toISOString().slice(0, 10)}.pdf`);
}
