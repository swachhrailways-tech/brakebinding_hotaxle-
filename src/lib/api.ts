import {
  ActiveFault,
  CoachDevice,
  DiagnosticFlags,
  PneumaticReading,
} from "@/types/pneumatic";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  TELEMETRY_TABLE,
} from "./supabaseClient";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function isApiConfigured(): boolean {
  return isSupabaseConfigured();
}

function toNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export async function getCoachesByLocation(): Promise<CoachDevice[]> {
  if (!isApiConfigured()) {
    return [];
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TELEMETRY_TABLE)
    .select("device_id, coach_id")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw new ApiError(error.message, 500);
  }

  const seen = new Map<string, CoachDevice>();
  for (const row of data || []) {
    const devId = String(row.device_id || "");
    if (!devId || seen.has(devId)) continue;
    seen.set(devId, {
      deviceId: devId,
      coachNo: String(row.coach_id || "COACH-01"),
      trainNo: "TEST-TRAIN-01",
      location: "Jaipur",
      divisionName: "Jaipur",
      coachType: "LHB",
    });
  }

  if (seen.size === 0) {
    return [
      {
        deviceId: "RAIL-MONITOR-001",
        coachNo: "COACH-01",
        trainNo: "TEST-TRAIN-01",
        location: "Jaipur",
        divisionName: "Jaipur",
        coachType: "LHB",
      },
    ];
  }

  return Array.from(seen.values());
}

export interface StatusQueryParams {
  deviceId?: string;
  from_date?: string;
  to_date?: string;
  limit?: number;
}

type RawPneumaticRow = {
  id: number | string;
  device_id?: string | null;
  coach_id?: string | null;
  status?: string | null;
  bp?: unknown;
  fp?: unknown;
  bc?: unknown;
  cr?: unknown;
  created_at?: string | null;
};

const RAW_MAX_PRESSURE = 14.06;
const CALIBRATED_MAX_PRESSURE = 6.0;

export function calibratePressure(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  const scaled = (raw / RAW_MAX_PRESSURE) * CALIBRATED_MAX_PRESSURE;
  return Math.round(Math.min(CALIBRATED_MAX_PRESSURE, scaled) * 100) / 100;
}

function mapRowToPneumaticReading(
  r: RawPneumaticRow,
  fallbackDeviceId?: string
): PneumaticReading {
  const bp = calibratePressure(toNum(r.bp));
  const fp = calibratePressure(toNum(r.fp));
  const bc = calibratePressure(toNum(r.bc));
  const cr = calibratePressure(toNum(r.cr));
  const status = String(r.status || "NORMAL");
  const isAlarm =
    status.toUpperCase().includes("ALARM") || status.toUpperCase().includes("BB");
  const isSevere = bp > 7.5 || fp > 7.5 || bc > 7.5 || cr > 7.5;

  const flags: DiagnosticFlags = {
    brakeBinding: isAlarm || isSevere,
    severeBrakeBinding: isSevere,
    crOvercharging: false,
    emergencyBrake: status.toUpperCase().includes("EMERGENCY"),
    dvBcDefect: false,
  };

  return {
    id: r.id,
    deviceId: String(r.device_id ?? fallbackDeviceId ?? "RAIL-MONITOR-001"),
    trainNo: "TEST-TRAIN-01",
    coachNo: String(r.coach_id ?? "COACH-01"),
    coachType: "LHB",
    location: "Jaipur",
    timestamp: String(r.created_at ?? new Date().toISOString()),
    bp,
    fp,
    bc,
    cr,
    status,
    appliedTime: null,
    releasedTime: null,
    duration: null,
    brakeFault: isAlarm ? "Brake Binding Alarm" : null,
    flags,
  };
}

export async function getPneumaticStatus(
  params: StatusQueryParams
): Promise<PneumaticReading[]> {
  if (!isApiConfigured()) {
    return [];
  }

  const supabase = getSupabaseClient();
  let query = supabase
    .from(TELEMETRY_TABLE)
    .select("id, device_id, coach_id, status, bp, fp, bc, cr, simulation, created_at")
    .eq("topic_type", "brake_binding")
    .order("created_at", { ascending: false })
    .limit(params.limit || 200);

  if (params.deviceId) {
    query = query.eq("device_id", params.deviceId);
  }
  if (params.from_date) {
    query = query.gte("created_at", params.from_date);
  }
  if (params.to_date) {
    query = query.lte("created_at", params.to_date);
  }

  const { data, error } = await query;
  if (error) {
    throw new ApiError(error.message, 500);
  }

  return (data || []).map((r) => mapRowToPneumaticReading(r, params.deviceId));
}

/**
 * Fetches every matching row for the given filters by paging through Supabase
 * in batches (PostgREST caps a single response, so a single query would
 * silently truncate on large date ranges). Used for full-range exports.
 */
export async function getPneumaticStatusAll(
  params: StatusQueryParams,
  onProgress?: (fetched: number) => void
): Promise<PneumaticReading[]> {
  if (!isApiConfigured()) {
    return [];
  }

  const supabase = getSupabaseClient();
  const BATCH_SIZE = 1000;
  const SAFETY_MAX_ROWS = 200000;
  const all: PneumaticReading[] = [];
  let from = 0;

  for (;;) {
    let query = supabase
      .from(TELEMETRY_TABLE)
      .select("id, device_id, coach_id, status, bp, fp, bc, cr, simulation, created_at")
      .eq("topic_type", "brake_binding")
      .order("created_at", { ascending: false })
      .range(from, from + BATCH_SIZE - 1);

    if (params.deviceId) {
      query = query.eq("device_id", params.deviceId);
    }
    if (params.from_date) {
      query = query.gte("created_at", params.from_date);
    }
    if (params.to_date) {
      query = query.lte("created_at", params.to_date);
    }

    const { data, error } = await query;
    if (error) {
      throw new ApiError(error.message, 500);
    }

    const batch = (data || []).map((r) =>
      mapRowToPneumaticReading(r, params.deviceId)
    );
    all.push(...batch);
    onProgress?.(all.length);

    if (batch.length < BATCH_SIZE || all.length >= SAFETY_MAX_ROWS) {
      break;
    }
    from += BATCH_SIZE;
  }

  return all;
}

function deriveFaultsFromReadings(readings: PneumaticReading[]): ActiveFault[] {
  const derived: ActiveFault[] = [];
  for (const r of readings) {
    const activeFlags: string[] = [];
    if (r.flags.severeBrakeBinding) activeFlags.push("Severe Brake Binding");
    if (r.flags.brakeBinding && !r.flags.severeBrakeBinding) {
      activeFlags.push("Brake Binding");
    }
    if (r.flags.emergencyBrake) activeFlags.push("Emergency Brake");
    if (r.brakeFault && r.brakeFault !== "NONE" && r.brakeFault !== "OK") {
      activeFlags.push(r.brakeFault);
    }

    if (activeFlags.length > 0) {
      derived.push({
        id: `${r.deviceId}-${r.timestamp}-${derived.length}`,
        timestamp: r.timestamp,
        deviceId: r.deviceId,
        coachNo: r.coachNo,
        trainNo: r.trainNo,
        location: r.location,
        faultName: activeFlags.join(", "),
        message: `Status: ${r.status} | BP: ${r.bp.toFixed(
          2
        )}, FP: ${r.fp.toFixed(2)}, BC: ${r.bc.toFixed(
          2
        )}, CR: ${r.cr.toFixed(2)} bar`,
        severity:
          r.flags.severeBrakeBinding || r.flags.emergencyBrake
            ? "ALARM"
            : "DETECTED",
      });
    }
  }

  return derived;
}

export async function getActiveFaults(
  params: StatusQueryParams
): Promise<ActiveFault[]> {
  if (!isApiConfigured()) {
    return [];
  }

  const readings = await getPneumaticStatus({
    ...params,
    limit: params.limit || 200,
  });

  return deriveFaultsFromReadings(readings);
}

export async function getActiveFaultsAll(
  params: StatusQueryParams,
  onProgress?: (fetched: number) => void
): Promise<ActiveFault[]> {
  if (!isApiConfigured()) {
    return [];
  }

  const readings = await getPneumaticStatusAll(params, onProgress);
  return deriveFaultsFromReadings(readings);
}
