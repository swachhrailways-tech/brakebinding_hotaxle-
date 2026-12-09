import * as XLSX from "xlsx";
import { HotAxleAlert, HotAxleCoach } from "@/types/hotAxle";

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

export function exportHotAxleAlertsExcel(
  alerts: HotAxleAlert[],
  format: "xlsx" | "csv" = "xlsx",
  filenamePrefix = "hot-axle-alerts"
): void {
  const rows = alerts.map((a, idx) => ({
    "#": idx + 1,
    Timestamp: new Date(a.created_at).toLocaleString(),
    "Device ID": a.device_id,
    "Train No": a.train_no,
    "Coach No": a.coach_number,
    Axle: a.axle_label,
    "Max Temp (°C)": a.max_temp.toFixed(1),
    Severity: a.severity,
    Title: a.title,
    Message: a.message,
    Acknowledged: a.acknowledged ? "Yes" : "No",
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Hot Axle Alerts");
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filenamePrefix}-${dateTag}.${format}`, {
    bookType: format,
  });
}
