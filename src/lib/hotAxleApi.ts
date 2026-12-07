import {
  AxleReading,
  BatteryStatus,
  HotAxleAlert,
  HotAxleCoach,
  HotAxleFilterOptions,
  HotAxleHistoryMeta,
  HotAxleStatus,
} from "@/types/hotAxle";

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
  return (
    process.env.NEXT_PUBLIC_HOT_AXLE_API_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    ""
  ).replace(/\/$/, "");
}

export function isHotAxleApiConfigured(): boolean {
  return Boolean(getHotAxleApiUrl());
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = getHotAxleApiUrl();
  if (!baseUrl) {
    throw new Error(
      "AWS Lambda API URL is not configured yet. Set NEXT_PUBLIC_HOT_AXLE_API_URL to connect live data."
    );
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers as Record<string, string>),
    },
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json as T;
}

export async function fetchDashboardStatus(params?: {
  trainNo?: string;
  deviceId?: string;
  coachType?: string;
  owningRly?: string;
  coachNumber?: string;
}): Promise<{ data: HotAxleCoach[] }> {
  const qs = new URLSearchParams();
  if (params?.trainNo) qs.set("trainNo", params.trainNo);
  if (params?.deviceId) qs.set("deviceId", params.deviceId);
  if (params?.coachType) qs.set("coachType", params.coachType);
  if (params?.owningRly) qs.set("owningRly", params.owningRly);
  if (params?.coachNumber) qs.set("coachNumber", params.coachNumber);

  const res = await apiFetch<{ success: boolean; data: HotAxleCoach[] }>(
    `/api/hot-axle/dashboard-status${qs.toString() ? `?${qs.toString()}` : ""}`
  );
  return { data: res.data || [] };
}

export async function fetchFilters(): Promise<HotAxleFilterOptions> {
  return apiFetch<HotAxleFilterOptions>("/api/hot-axle/filters");
}

export async function fetchHistory(params: {
  deviceId: string;
  axleNumber?: number;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}): Promise<{ data: HotAxleCoach[]; meta: HotAxleHistoryMeta }> {
  const qs = new URLSearchParams();
  qs.set("deviceId", params.deviceId);
  if (params.axleNumber) qs.set("axleNumber", String(params.axleNumber));
  if (params.startDate) qs.set("startDate", params.startDate);
  if (params.endDate) qs.set("endDate", params.endDate);
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));

  return apiFetch<{
    success: boolean;
    data: HotAxleCoach[];
    meta: HotAxleHistoryMeta;
  }>(`/api/hot-axle/history?${qs.toString()}`);
}

export async function fetchAlerts(): Promise<HotAxleAlert[]> {
  const res = await apiFetch<{ success: boolean; data: HotAxleAlert[] }>(
    "/api/hot-axle/alerts"
  );
  return res.data || [];
}

export async function acknowledgeAlert(id: number | string): Promise<HotAxleAlert> {
  const res = await apiFetch<{ success: boolean; data: HotAxleAlert }>(
    `/api/hot-axle/alerts/${id}/acknowledge`,
    { method: "PATCH" }
  );
  return res.data;
}
