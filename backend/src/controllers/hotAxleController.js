const db = require("../db");
const {
  AXLE_KEYS,
  bucketReadingsBy15Min,
  classifyTemperature,
  enrichLogRow,
} = require("../utils/hotAxle");
const { evaluateAndTriggerAlert } = require("../services/alertEngine");

async function receiveData(req, res) {
  try {
    const body = req.body || {};

    // AWS SNS confirmationToken handshake support
    if (body.Type === "SubscriptionConfirmation" && body.SubscribeURL) {
      try {
        await fetch(body.SubscribeURL);
      } catch (snsErr) {
        console.error("AWS SNS SubscribeURL confirmation failed:", snsErr.message);
      }
      return res.status(200).json({
        success: true,
        message: "AWS SNS subscription confirmation processed.",
        confirmationToken: body.Token || body.confirmationToken || null,
      });
    }

    if (body.confirmationToken) {
      return res.status(200).json({
        success: true,
        confirmationToken: body.confirmationToken,
      });
    }

    const payload = typeof body.Message === "string" ? JSON.parse(body.Message) : body;

    const deviceId = payload.device_id;
    if (!deviceId) {
      return res.status(400).json({ success: false, message: "device_id is required." });
    }

    const coachNumber = payload.coach_no || payload.coach_number || null;
    const techCoachNo = payload.tech_coach_no || payload.technical_id || null;
    const coachType = payload.coach_type || null;
    const owningRly = payload.owning_rly || null;
    const trainNo = payload.train_no || null;

    const temps = AXLE_KEYS.map(({ field }) => {
      const n = Number(payload[field] ?? 0);
      return Number.isFinite(n) ? n : 0;
    });

    const validForStatus = temps.filter((t) => t >= 0 && t <= 150);
    const maxValid = validForStatus.length > 0 ? Math.max(...validForStatus) : 0;
    const calculatedStatus = classifyTemperature(maxValid);

    const batteryPct = Math.max(0, Math.min(100, Math.round(Number(payload.battery_percentage ?? 50))));
    const signalStrength = Math.round(Number(payload.signal_strength ?? 0));
    const ts = payload.timestamp ? new Date(payload.timestamp) : new Date();

    const insertRes = await db.query(
      `INSERT INTO hot_axle_logs (
        device_id, coach_number, tech_coach_no, coach_type, owning_rly, train_no,
        a11_temp, a12_temp, a21_temp, a22_temp, a31_temp, a32_temp, a41_temp, a42_temp,
        battery_percentage, signal_strength, alert_status, timestamp
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12, $13, $14,
        $15, $16, $17, $18
      ) RETURNING *`,
      [
        deviceId,
        coachNumber,
        techCoachNo,
        coachType,
        owningRly,
        trainNo,
        ...temps,
        batteryPct,
        signalStrength,
        calculatedStatus,
        Number.isNaN(ts.getTime()) ? new Date().toISOString() : ts.toISOString(),
      ]
    );

    const inserted = insertRes.rows[0];
    const io = req.app.get("io");
    const alertResult = await evaluateAndTriggerAlert(inserted, io);

    if (io) {
      io.emit("hot-axle:reading", enrichLogRow(inserted));
    }

    return res.status(201).json({
      success: true,
      id: inserted.id,
      calculated_status: calculatedStatus,
      alert_triggered: Boolean(alertResult.alertCreated),
    });
  } catch (err) {
    console.error("receiveData error:", err);
    return res.status(500).json({ success: false, message: "Failed to ingest telemetry." });
  }
}

async function getDashboardStatus(req, res) {
  try {
    const { trainNo, deviceId, coachType, owningRly, coachNumber } = req.query;
    const user = req.user;

    const conditions = [];
    const params = [];

    if (user && user.role !== "admin" && user.division_name && user.division_name !== "ALL") {
      params.push(user.division_name);
      conditions.push(`c.division = $${params.length}`);
    }
    if (trainNo) {
      params.push(trainNo);
      conditions.push(`l.train_no = $${params.length}`);
    }
    if (deviceId) {
      params.push(deviceId);
      conditions.push(`l.device_id = $${params.length}`);
    }
    if (coachType) {
      params.push(coachType);
      conditions.push(`l.coach_type = $${params.length}`);
    }
    if (owningRly) {
      params.push(owningRly);
      conditions.push(`l.owning_rly = $${params.length}`);
    }
    if (coachNumber) {
      params.push(coachNumber);
      conditions.push(`l.coach_number = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const sql = `
      SELECT l.*, c.division, c.technical_id
      FROM get_latest_per_device() l
      LEFT JOIN coaches c ON c.device_id = l.device_id
      ${whereClause}
      ORDER BY l.train_no ASC, l.coach_number ASC
    `;

    const result = await db.query(sql, params);
    const data = result.rows.map(enrichLogRow);

    return res.json({
      success: true,
      totalCoaches: data.length,
      data,
    });
  } catch (err) {
    console.error("getDashboardStatus error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch dashboard status." });
  }
}

async function getHistory(req, res) {
  try {
    const {
      deviceId,
      coachNumber,
      axleNumber,
      startDate,
      endDate,
      page = "1",
      limit = "50",
    } = req.query;

    const conditions = [];
    const params = [];
    const user = req.user;

    if (user && user.role !== "admin" && user.division_name && user.division_name !== "ALL") {
      params.push(user.division_name);
      conditions.push(
        `l.device_id IN (SELECT device_id FROM coaches WHERE division = $${params.length})`
      );
    }
    if (deviceId) {
      params.push(deviceId);
      conditions.push(`l.device_id = $${params.length}`);
    }
    if (coachNumber) {
      params.push(coachNumber);
      conditions.push(`l.coach_number = $${params.length}`);
    }
    if (startDate) {
      params.push(new Date(startDate).toISOString());
      conditions.push(`l.timestamp >= $${params.length}`);
    }
    if (endDate) {
      params.push(new Date(endDate).toISOString());
      conditions.push(`l.timestamp <= $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await db.query(
      `SELECT l.* FROM hot_axle_logs l ${whereClause} ORDER BY l.timestamp DESC LIMIT 5000`,
      params
    );

    const bucketed = bucketReadingsBy15Min(result.rows).map(enrichLogRow);

    const axleIdx = axleNumber ? Number(axleNumber) : null;
    const axleMeta = axleIdx ? AXLE_KEYS.find((a) => a.index === axleIdx) : null;

    const formatted = bucketed.map((row) => {
      if (!axleMeta) return row;
      const isolatedTemp = row[axleMeta.field] < 0 ? 0 : row[axleMeta.field];
      return {
        ...row,
        isolatedAxle: {
          axleNumber: axleMeta.index,
          label: axleMeta.label,
          temp: isolatedTemp,
          status: classifyTemperature(isolatedTemp),
        },
      };
    });

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(500, parseInt(limit, 10) || 50));
    const totalRecords = formatted.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / limitNum));
    const startIdx = (pageNum - 1) * limitNum;
    const pagedData = formatted.slice(startIdx, startIdx + limitNum);

    return res.json({
      success: true,
      meta: {
        totalRecords,
        currentPage: pageNum,
        totalPages,
        limit: limitNum,
      },
      data: pagedData,
    });
  } catch (err) {
    console.error("getHistory error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch history." });
  }
}

async function getFilters(req, res) {
  try {
    const user = req.user;
    const params = [];
    let where = "";

    if (user && user.role !== "admin" && user.division_name && user.division_name !== "ALL") {
      params.push(user.division_name);
      where = `WHERE division = $1`;
    }

    const result = await db.query(
      `SELECT device_id, coach_type, owning_rly, train_no, coach_number FROM coaches ${where}`,
      params
    );

    const uniqSort = (arr) => Array.from(new Set(arr.filter(Boolean))).sort();

    return res.json({
      success: true,
      deviceIds: uniqSort(result.rows.map((r) => r.device_id)),
      coachTypes: uniqSort(result.rows.map((r) => r.coach_type)),
      owningRlys: uniqSort(result.rows.map((r) => r.owning_rly)),
      trainNos: uniqSort(result.rows.map((r) => r.train_no)),
      coachNumbers: uniqSort(result.rows.map((r) => r.coach_number)),
    });
  } catch (err) {
    console.error("getFilters error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch filters." });
  }
}

async function getRawData(req, res) {
  try {
    const { deviceId, limit = "50" } = req.query;
    const limitNum = Math.max(1, Math.min(500, parseInt(limit, 10) || 50));
    const params = [];
    let where = "";

    if (deviceId) {
      params.push(deviceId);
      where = "WHERE device_id = $1";
    }
    params.push(limitNum);

    const result = await db.query(
      `SELECT * FROM hot_axle_logs ${where} ORDER BY id DESC LIMIT $${params.length}`,
      params
    );

    return res.json({
      success: true,
      data: result.rows.map(enrichLogRow),
    });
  } catch (err) {
    console.error("getRawData error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch raw logs." });
  }
}

async function getAlerts(req, res) {
  try {
    const { acknowledged } = req.query;
    const user = req.user;
    const conditions = [];
    const params = [];

    if (user && user.role !== "admin" && user.division_name && user.division_name !== "ALL") {
      params.push(user.division_name);
      conditions.push(
        `a.device_id IN (SELECT device_id FROM coaches WHERE division = $${params.length})`
      );
    }

    if (acknowledged === "true" || acknowledged === "false") {
      params.push(acknowledged === "true");
      conditions.push(`a.acknowledged = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await db.query(
      `SELECT a.* FROM hot_axle_alerts a ${where} ORDER BY a.acknowledged ASC, a.created_at DESC LIMIT 200`,
      params
    );

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    console.error("getAlerts error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch alerts." });
  }
}

async function acknowledgeAlert(req, res) {
  try {
    const { id } = req.params;
    const actor = req.user?.email || req.user?.name || "operator";

    const result = await db.query(
      `UPDATE hot_axle_alerts
       SET acknowledged = TRUE, acknowledged_by = $1, acknowledged_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [actor, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Alert not found." });
    }

    const io = req.app.get("io");
    if (io) {
      io.emit("hot-axle:alert-acknowledged", result.rows[0]);
    }

    return res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("acknowledgeAlert error:", err);
    return res.status(500).json({ success: false, message: "Failed to acknowledge alert." });
  }
}

module.exports = {
  receiveData,
  getDashboardStatus,
  getHistory,
  getFilters,
  getRawData,
  getAlerts,
  acknowledgeAlert,
};
