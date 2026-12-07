/**
 * AWS Lambda: railway-iot-ingest
 * Runtime: Node.js 20.x / 22.x (zero dependencies, uses built-in fetch)
 *
 * Triggered by AWS IoT Core Rule:
 *   SELECT *, topic() AS mqtt_topic FROM 'railway/#'
 *
 * Required Lambda Environment Variables:
 *   SUPABASE_URL               = https://<your-project-ref>.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY  = <your-supabase-service-role-key>
 */

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

function toNum(val) {
  const n = Number(val);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : null;
}

function sanitizeTemp(val) {
  const n = Number(val);
  // Ignore DS18B20 disconnected value (-127.0) or invalid numbers
  if (!Number.isFinite(n) || n <= -100 || n > 200) return null;
  return Number(n.toFixed(2));
}

function classifyHotAxleStatus(temps, rawStatus) {
  const valid = temps.filter((t) => t !== null);
  const maxTemp = valid.length > 0 ? Math.max(...valid) : 0;
  if (rawStatus === "HOT_AXLE_ALARM" || maxTemp > 80) return "Critical";
  if (maxTemp > 60) return "Warning";
  return "Good";
}

function buildRow(event) {
  const topic = String(event.mqtt_topic || "");
  const deviceId = event.device_id;
  if (!deviceId) {
    throw new Error("Missing device_id in payload");
  }

  // 1. Hot Axle Telemetry
  if (topic.endsWith("/hot-axle/telemetry") || event.sensor_type === "hot_axle") {
    const temps = [
      sanitizeTemp(event.H1),
      sanitizeTemp(event.H2),
      sanitizeTemp(event.H3),
      sanitizeTemp(event.H4),
      sanitizeTemp(event.H5),
      sanitizeTemp(event.H6),
      sanitizeTemp(event.H7),
      sanitizeTemp(event.H8),
    ];

    return {
      device_id: deviceId,
      coach_id: event.coach_id || "COACH-01",
      topic_type: "hot_axle",
      status: classifyHotAxleStatus(temps, event.status),
      a11_temp: temps[0],
      a12_temp: temps[1],
      a21_temp: temps[2],
      a22_temp: temps[3],
      a31_temp: temps[4],
      a32_temp: temps[5],
      a41_temp: temps[6],
      a42_temp: temps[7],
      espnow_h1_h4_live: Boolean(event.espnow_h1_h4_live),
      espnow_h5_h8_live: Boolean(event.espnow_h5_h8_live),
    };
  }

  // 2. Brake Binding Telemetry
  if (topic.endsWith("/brake-binding/telemetry") || event.sensor_type === "brake_binding") {
    return {
      device_id: deviceId,
      coach_id: event.coach_id || "COACH-01",
      topic_type: "brake_binding",
      status: event.status || "NORMAL",
      bp: toNum(event.P1),
      fp: toNum(event.P2),
      bc: toNum(event.P3),
      cr: toNum(event.P4),
      simulation: Boolean(event.simulation),
    };
  }

  // 3. Device Status
  if (topic.endsWith("/status") || event.state !== undefined) {
    return {
      device_id: deviceId,
      coach_id: event.coach_id || "COACH-01",
      topic_type: "status",
      status: event.state || "online",
      espnow_h1_h4_live: Boolean(event.espnow_h1_h4_live),
      espnow_h5_h8_live: Boolean(event.espnow_h5_h8_live),
      espnow_brake_live: Boolean(event.espnow_brake_live),
    };
  }

  throw new Error(`Unrecognized topic/payload: ${topic}`);
}

export const handler = async (event) => {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars are required");
  }

  const row = buildRow(event);

  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    "Content-Type": "application/json",
    Prefer: "return=minimal",
  };
  // Legacy service_role JWTs (eyJ...) also use Authorization: Bearer;
  // new sb_secret_... keys must only be sent in the apikey header.
  if (SUPABASE_SERVICE_ROLE_KEY.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`;
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/rail_test_telemetry`, {
    method: "POST",
    headers,
    body: JSON.stringify(row),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase insert failed (${res.status}): ${errText}`);
  }

  console.log("Inserted row:", row.device_id, row.topic_type, row.status);
  return { statusCode: 200, ok: true, topic_type: row.topic_type };
};
