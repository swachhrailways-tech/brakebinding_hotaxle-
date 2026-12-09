import {
  AxleReading,
  BatteryStatus,
  HotAxleAlert,
  HotAxleCoach,
  HotAxleFilterOptions,
  HotAxleHistoryMeta,
  HotAxleStatus,
} from "@/types/hotAxle";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  TELEMETRY_TABLE,
} from "./supabaseClient";

export const AXLE_META: Array<{
  index: number;
  field: AxleReading["field"];
  label: AxleReading["label"];
}> = [
  { index: 1, field: "a11_temp", label: "A11" },
  { index: 2, field: "a12_temp", label: "A12" },
  { index: 3, field: "a21_temp", label: "A21" },
  { index: 4, field: "a22_temp", label: "A22" },
  { index: 5, field: "a31_temp", label: "A31" },
  { index: 6, field: "a32_temp", label: "A32" },
  { index: 7, field: "a41_temp", label: "A41" },
  { index: 8, field: "a42_temp", label: "A42" },
];

export function classifyTemp(temp: number): HotAxleStatus {
  if (temp > 80) return "Critical";
  if (temp > 60) return "Warning";
  return "Good";
}

export function clampTemp(val: number | null | undefined): number {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Number(num.toFixed(1));
}

export function deriveBatteryInfo(pctInput: number): {
  battery_percentage: number;
  battery_status: BatteryStatus;
  battery_voltage: number;
} {
  const pct = Math.max(0, Math.min(100, Math.round(Number(pctInput ?? 50))));
  const battery_status: BatteryStatus =
    pct <= 20 ? "Low" : pct >= 80 ? "High" : "Moderate";
  const battery_voltage = Number((3.0 + (pct / 100) * 1.2).toFixed(2));
  return { battery_percentage: pct, battery_status, battery_voltage };
}

export function getHotAxleApiUrl(): string {
  return (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
}

export function isHotAxleApiConfigured(): boolean {
  return isSupabaseConfigured();
}

type TelemetryRow = Record<string, unknown>;

function mapRowToHotAxleCoach(row: TelemetryRow): HotAxleCoach {
  const axles: AxleReading[] = AXLE_META.map(({ index, field, label }) => {
    const temp = clampTemp(row[field] as number | null | undefined);
    return {
      axleNumber: index,
      field,
      label,
      temp,
      status: classifyTemp(temp),
    };
  });

  const maxTemp = axles.reduce((max, a) => Math.max(max, a.temp), 0);
  const axlesIssue = axles.filter((a) => a.status !== "Good").length;
  const rawStatus = String(row.status || "");
  const alertStatus: HotAxleStatus =
    rawStatus === "Critical" || rawStatus === "Warning" || rawStatus === "Good"
      ? rawStatus
      : classifyTemp(maxTemp);

  const battery = deriveBatteryInfo(100);

  return {
    id: row.id as number | string,
    device_id: String(row.device_id || "RAIL-MONITOR-001"),
    coach_number: String(row.coach_id || "COACH-01"),
    tech_coach_no: "TEST-001",
    technical_id: "TEST-001",
    coach_type: "LHB",
    owning_rly: "WR",
    train_no: "TEST-TRAIN-01",
    division: "Ahmedabad",
    a11_temp: axles[0].temp,
    a12_temp: axles[1].temp,
    a21_temp: axles[2].temp,
    a22_temp: axles[3].temp,
    a31_temp: axles[4].temp,
    a32_temp: axles[5].temp,
    a41_temp: axles[6].temp,
    a42_temp: axles[7].temp,
    ...battery,
    signal_strength: 100,
    alert_status: alertStatus,
    maxTemp,
    axlesIssue,
    axles,
    timestamp: String(row.created_at || new Date().toISOString()),
  };
}

function mapRowToAlert(row: TelemetryRow): HotAxleAlert {
  const coach = mapRowToHotAxleCoach(row);
  const hottest = coach.axles.reduce(
    (best, cur) => (cur.temp > best.temp ? cur : best),
    coach.axles[0]
  );
  const severity: "Warning" | "Critical" =
    coach.alert_status === "Critical" ? "Critical" : "Warning";

  return {
    id: row.id as number | string,
    device_id: coach.device_id,
    coach_number: coach.coach_number,
    train_no: coach.train_no,
    axle_label: hottest.label,
    max_temp: hottest.temp,
    severity,
    title: `${severity} Hot Axle on ${coach.coach_number} (${hottest.label})`,
    message: `Axle ${hottest.label} reached ${hottest.temp.toFixed(1)}°C`,
    acknowledged: Boolean(row.acknowledged),
    acknowledged_by: null,
    acknowledged_at: null,
    created_at: coach.timestamp,
  };
}

export async function fetchDashboardStatus(params?: {
  trainNo?: string;
  deviceId?: string;
  coachType?: string;
  owningRly?: string;
  coachNumber?: string;
}): Promise<{ data: HotAxleCoach[] }> {
  const supabase = getSupabaseClient();
  let query = supabase
    .from(TELEMETRY_TABLE)
    .select("*")
    .eq("topic_type", "hot_axle")
    .order("created_at", { ascending: false })
    .limit(50);

  if (params?.deviceId) {
    query = query.eq("device_id", params.deviceId);
  }
  if (params?.coachNumber) {
    query = query.eq("coach_id", params.coachNumber);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const latestByDevice = new Map<string, HotAxleCoach>();
  for (const row of (data || []) as TelemetryRow[]) {
    const devId = String(row.device_id || "");
    if (!devId || latestByDevice.has(devId)) continue;
    latestByDevice.set(devId, mapRowToHotAxleCoach(row));
  }

  return { data: Array.from(latestByDevice.values()) };
}

export async function fetchFilters(): Promise<HotAxleFilterOptions> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TELEMETRY_TABLE)
    .select("device_id, coach_id")
    .eq("topic_type", "hot_axle")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(error.message);
  }

  const deviceIds = new Set<string>();
  const coachNumbers = new Set<string>();
  for (const row of data || []) {
    if (row.device_id) deviceIds.add(String(row.device_id));
    if (row.coach_id) coachNumbers.add(String(row.coach_id));
  }

  if (deviceIds.size === 0) deviceIds.add("RAIL-MONITOR-001");
  if (coachNumbers.size === 0) coachNumbers.add("COACH-01");

  return {
    deviceIds: Array.from(deviceIds),
    coachTypes: ["LHB"],
    owningRlys: ["WR"],
    trainNos: ["TEST-TRAIN-01"],
    coachNumbers: Array.from(coachNumbers),
  };
}

export async function fetchHistory(params: {
  deviceId?: string;
  axleNumber?: number;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: HotAxleCoach[]; meta: HotAxleHistoryMeta }> {
  const supabase = getSupabaseClient();
  const page = Math.max(1, params.page || 1);
  const limit = Math.max(1, params.limit || 20);
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let query = supabase
    .from(TELEMETRY_TABLE)
    .select("*", { count: "exact" })
    .eq("topic_type", "hot_axle")
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.deviceId) {
    query = query.eq("device_id", params.deviceId);
  }
  if (params.startDate) {
    query = query.gte("created_at", params.startDate);
  }
  if (params.endDate) {
    query = query.lte("created_at", params.endDate);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  const totalRecords = count || 0;
  return {
    data: ((data || []) as TelemetryRow[]).map(mapRowToHotAxleCoach),
    meta: {
      totalRecords,
      currentPage: page,
      totalPages: Math.max(1, Math.ceil(totalRecords / limit)),
      limit,
    },
  };
}

/**
 * Fetches every matching Hot Axle row for the given filters by paging
 * through Supabase in batches, so a large date range returns all records
 * instead of being silently truncated at a single-query cap.
 */
export async function fetchHistoryAll(
  params: {
    deviceId?: string;
    startDate?: string;
    endDate?: string;
  },
  onProgress?: (fetched: number) => void
): Promise<HotAxleCoach[]> {
  const supabase = getSupabaseClient();
  const BATCH_SIZE = 1000;
  const SAFETY_MAX_ROWS = 200000;
  const all: HotAxleCoach[] = [];
  let from = 0;

  for (;;) {
    let query = supabase
      .from(TELEMETRY_TABLE)
      .select("*")
      .eq("topic_type", "hot_axle")
      .order("created_at", { ascending: false })
      .range(from, from + BATCH_SIZE - 1);

    if (params.deviceId) {
      query = query.eq("device_id", params.deviceId);
    }
    if (params.startDate) {
      query = query.gte("created_at", params.startDate);
    }
    if (params.endDate) {
      query = query.lte("created_at", params.endDate);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    const batch = ((data || []) as TelemetryRow[]).map(mapRowToHotAxleCoach);
    all.push(...batch);
    onProgress?.(all.length);

    if (batch.length < BATCH_SIZE || all.length >= SAFETY_MAX_ROWS) {
      break;
    }
    from += BATCH_SIZE;
  }

  return all;
}

export async function fetchAlerts(): Promise<HotAxleAlert[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TELEMETRY_TABLE)
    .select("*")
    .eq("topic_type", "hot_axle")
    .in("status", ["Warning", "Critical"])
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(error.message);
  }

  return ((data || []) as TelemetryRow[]).map(mapRowToAlert);
}

export async function acknowledgeAlert(
  id: number | string
): Promise<HotAxleAlert> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(TELEMETRY_TABLE)
    .update({ acknowledged: true })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapRowToAlert(data as TelemetryRow);
}
