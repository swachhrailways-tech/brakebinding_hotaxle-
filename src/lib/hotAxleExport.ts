import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { HotAxleCoach } from "@/types/hotAxle";

export function exportHotAxleExcel(coaches: HotAxleCoach[], filenamePrefix = "hot-axle-report") {
  const rows = coaches.map((c, idx) => ({
    "#": idx + 1,
    "Train No": c.train_no,
    "Coach No": c.coach_number,
    "Device ID": c.device_id,
    "Coach Type": c.coach_type,
    "Owning Rly": c.owning_rly,
    Status: c.alert_status,
    "Max Temp (°C)": c.maxTemp,
    "Issue Axles": c.axlesIssue,
    "A11 (°C)": c.a11_temp,
    "A12 (°C)": c.a12_temp,
    "A21 (°C)": c.a21_temp,
    "A22 (°C)": c.a22_temp,
    "A31 (°C)": c.a31_temp,
    "A32 (°C)": c.a32_temp,
    "A41 (°C)": c.a41_temp,
    "A42 (°C)": c.a42_temp,
    "Battery (%)": c.battery_percentage,
    "Voltage (V)": c.battery_voltage,
    "Battery Status": c.battery_status,
    "Last Updated": new Date(c.timestamp).toLocaleString(),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Hot Axle Telemetry");

  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  XLSX.writeFile(workbook, `${filenamePrefix}-${stamp}.xlsx`);
}

export function exportHotAxleCsv(coaches: HotAxleCoach[], filenamePrefix = "hot-axle-history") {
  const rows = coaches.map((c, idx) => ({
    "#": idx + 1,
    Timestamp: new Date(c.timestamp).toLocaleString(),
    "Train No": c.train_no,
    "Coach No": c.coach_number,
    "Device ID": c.device_id,
    Status: c.alert_status,
    "Max Temp (°C)": c.maxTemp,
    A11: c.a11_temp,
    A12: c.a12_temp,
    A21: c.a21_temp,
    A22: c.a22_temp,
    A31: c.a31_temp,
    A32: c.a32_temp,
    A41: c.a41_temp,
    A42: c.a42_temp,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportHotAxlePdf(coaches: HotAxleCoach[], title = "Hot Axle Monitoring Summary") {
  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFontSize(16);
  doc.setTextColor(15, 42, 92);
  doc.text(title, 14, 16);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${new Date().toLocaleString()} | Total Records: ${coaches.length}`, 14, 23);

  const good = coaches.filter((c) => c.alert_status === "Good").length;
  const warning = coaches.filter((c) => c.alert_status === "Warning").length;
  const critical = coaches.filter((c) => c.alert_status === "Critical").length;

  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(`Summary — Good: ${good}   |   Warning (>60°C): ${warning}   |   Critical (>80°C): ${critical}`, 14, 30);

  autoTable(doc, {
    startY: 35,
    head: [
      [
        "Train",
        "Coach",
        "Type",
        "Status",
        "Max °C",
        "Issues",
        "A11",
        "A12",
        "A21",
        "A22",
        "A31",
        "A32",
        "A41",
        "A42",
        "Battery",
      ],
    ],
    body: coaches.map((c) => [
      c.train_no,
      c.coach_number,
      c.coach_type,
      c.alert_status,
      `${c.maxTemp}°C`,
      c.axlesIssue,
      c.a11_temp,
      c.a12_temp,
      c.a21_temp,
      c.a22_temp,
      c.a31_temp,
      c.a32_temp,
      c.a41_temp,
      c.a42_temp,
      `${c.battery_percentage}% (${c.battery_voltage}V)`,
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 42, 92] },
  });

  doc.save(`hot-axle-summary-${new Date().toISOString().slice(0, 10)}.pdf`);
}
