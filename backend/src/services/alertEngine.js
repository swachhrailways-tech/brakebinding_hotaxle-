const db = require("../db");
const { AXLE_KEYS, classifyTemperature } = require("../utils/hotAxle");

const COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes

// In-memory tracker for consecutive Good readings & last alert timestamps per device+severity
// Also backed by DB queries on hot_axle_alerts so cooldown survives restarts.
const consecutiveGoodCount = new Map();

/**
 * Evaluate incoming telemetry packet against Hot Axle thresholds.
 * - Ignores spikes > 150°C as sensor fault guard.
 * - Classifies Warning (> 60°C && <= 80°C) and Critical (> 80°C).
 * - Enforces 30-minute cooldown per device_id + severity.
 * - Resets cooldown after 3 consecutive 'Good' readings.
 */
async function evaluateAndTriggerAlert(logRecord, io) {
  const validAxles = AXLE_KEYS.map(({ field, label }) => {
    const temp = Number(logRecord[field] ?? 0);
    return { label, temp };
  }).filter((a) => Number.isFinite(a.temp) && a.temp >= 0 && a.temp <= 150);

  if (validAxles.length === 0) {
    return { status: "Good", alertCreated: null };
  }

  let offending = validAxles[0];
  for (const a of validAxles) {
    if (a.temp > offending.temp) offending = a;
  }

  const calculatedStatus = classifyTemperature(offending.temp);

  if (calculatedStatus === "Good") {
    const prev = consecutiveGoodCount.get(logRecord.device_id) || 0;
    consecutiveGoodCount.set(logRecord.device_id, prev + 1);
    return { status: "Good", alertCreated: null };
  }

  // Check if 3 consecutive Good readings occurred since last alert (re-arm)
  const goodStreak = consecutiveGoodCount.get(logRecord.device_id) || 0;
  const rearmed = goodStreak >= 3;
  consecutiveGoodCount.set(logRecord.device_id, 0);

  if (!rearmed) {
    const recentAlertRes = await db.query(
      `SELECT id, created_at FROM hot_axle_alerts
       WHERE device_id = $1 AND severity = $2
       ORDER BY created_at DESC LIMIT 1`,
      [logRecord.device_id, calculatedStatus]
    );

    if (recentAlertRes.rows.length > 0) {
      const lastTime = new Date(recentAlertRes.rows[0].created_at).getTime();
      if (Date.now() - lastTime < COOLDOWN_MS) {
        return { status: calculatedStatus, alertCreated: null, cooldownActive: true };
      }
    }
  }

  const title =
    calculatedStatus === "Critical"
      ? `CRITICAL Hot Axle Detected — Axle ${offending.label}`
      : `Warning: Elevated Axle Temperature — Axle ${offending.label}`;

  const message =
    calculatedStatus === "Critical"
      ? `Coach ${logRecord.coach_number || logRecord.device_id} (Train ${
          logRecord.train_no || "N/A"
        }) Axle ${offending.label} reached ${offending.temp.toFixed(1)}°C (Threshold > 80°C). Immediate inspection required.`
      : `Coach ${logRecord.coach_number || logRecord.device_id} (Train ${
          logRecord.train_no || "N/A"
        }) Axle ${offending.label} reached ${offending.temp.toFixed(1)}°C (Warning > 60°C). Monitor closely.`;

  const insertRes = await db.query(
    `INSERT INTO hot_axle_alerts (
      device_id, coach_number, train_no, axle_label, max_temp, severity, title, message
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *`,
    [
      logRecord.device_id,
      logRecord.coach_number,
      logRecord.train_no,
      offending.label,
      Number(offending.temp.toFixed(1)),
      calculatedStatus,
      title,
      message,
    ]
  );

  const alert = insertRes.rows[0];

  if (io) {
    io.emit("hot-axle:alert", alert);
  }

  // Optional webhook for Critical alerts
  if (calculatedStatus === "Critical" && process.env.CRITICAL_ALERT_WEBHOOK_URL) {
    fetch(process.env.CRITICAL_ALERT_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "HOT_AXLE_CRITICAL", alert }),
    }).catch((err) => {
      console.error("Critical alert webhook failed:", err.message);
    });
  }

  return { status: calculatedStatus, alertCreated: alert };
}

module.exports = {
  evaluateAndTriggerAlert,
};
