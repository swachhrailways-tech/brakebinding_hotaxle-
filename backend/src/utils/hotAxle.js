const AXLE_KEYS = [
  { index: 1, field: "a11_temp", label: "A11" },
  { index: 2, field: "a12_temp", label: "A12" },
  { index: 3, field: "a21_temp", label: "A21" },
  { index: 4, field: "a22_temp", label: "A22" },
  { index: 5, field: "a31_temp", label: "A31" },
  { index: 6, field: "a32_temp", label: "A32" },
  { index: 7, field: "a41_temp", label: "A41" },
  { index: 8, field: "a42_temp", label: "A42" },
];

function sanitizeTemp(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Number(num.toFixed(1));
}

function classifyTemperature(temp) {
  if (temp > 80) return "Critical";
  if (temp > 60) return "Warning";
  return "Good";
}

function extractAxles(row) {
  return AXLE_KEYS.map(({ index, field, label }) => {
    const raw = Number(row[field] ?? 0);
    const temp = sanitizeTemp(raw);
    return {
      axleNumber: index,
      field,
      label,
      temp,
      rawTemp: Number.isFinite(raw) ? raw : 0,
      status: classifyTemperature(temp),
    };
  });
}

function deriveBattery(batteryPercentage) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(batteryPercentage ?? 50))));
  const battery_status = pct <= 20 ? "Low" : pct >= 80 ? "High" : "Moderate";
  const battery_voltage = Number((3.0 + (pct / 100) * 1.2).toFixed(2));
  return { battery_percentage: pct, battery_status, battery_voltage };
}

function enrichLogRow(row) {
  const axles = extractAxles(row);
  const validTemps = axles.map((a) => a.temp);
  const maxTemp = validTemps.length > 0 ? Math.max(...validTemps) : 0;
  const axlesIssue = axles.filter((a) => a.temp > 60).length;
  const battery = deriveBattery(row.battery_percentage);

  return {
    ...row,
    ...battery,
    maxTemp: Number(maxTemp.toFixed(1)),
    axlesIssue,
    axles,
  };
}

/**
 * Group readings into 15-minute buckets (Math.floor(minutes / 15) * 15, zeroing seconds/ms),
 * keep the latest reading per bucket, and sort descending by timestamp.
 */
function bucketReadingsBy15Min(rows) {
  const buckets = new Map();

  for (const row of rows) {
    const d = new Date(row.timestamp || row.created_at);
    if (Number.isNaN(d.getTime())) continue;

    const bucketDate = new Date(d);
    const mins = Math.floor(bucketDate.getUTCMinutes() / 15) * 15;
    bucketDate.setUTCMinutes(mins, 0, 0);
    const key = bucketDate.toISOString();

    const existing = buckets.get(key);
    if (!existing || new Date(row.timestamp) > new Date(existing.timestamp)) {
      buckets.set(key, {
        ...row,
        bucketTimestamp: key,
      });
    }
  }

  return Array.from(buckets.values()).sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

module.exports = {
  AXLE_KEYS,
  sanitizeTemp,
  classifyTemperature,
  extractAxles,
  deriveBattery,
  enrichLogRow,
  bucketReadingsBy15Min,
};
