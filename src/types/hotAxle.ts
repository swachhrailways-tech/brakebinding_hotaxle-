export type HotAxleStatus = "Good" | "Warning" | "Critical";

export type BatteryStatus = "Low" | "Moderate" | "High";

export type HotAxleViewTab = "monitor" | "chart" | "alert";

export type HotAxlePeriodKey = "7D" | "15D" | "30D" | "CUSTOM";

export interface AxleReading {
  axleNumber: number; // 1..8
  field:
    | "a11_temp"
    | "a12_temp"
    | "a21_temp"
    | "a22_temp"
    | "a31_temp"
    | "a32_temp"
    | "a41_temp"
    | "a42_temp";
  label: "A11" | "A12" | "A21" | "A22" | "A31" | "A32" | "A41" | "A42";
  temp: number;
  status: HotAxleStatus;
}

export interface HotAxleCoach {
  id: number | string;
  device_id: string;
  coach_number: string;
  tech_coach_no?: string | null;
  technical_id?: string | null;
  coach_type: string;
  owning_rly: string;
  train_no: string;
  division?: string;
  a11_temp: number;
  a12_temp: number;
  a21_temp: number;
  a22_temp: number;
  a31_temp: number;
  a32_temp: number;
  a41_temp: number;
  a42_temp: number;
  battery_percentage: number;
  battery_status: BatteryStatus;
  battery_voltage: number;
  signal_strength: number;
  alert_status: HotAxleStatus;
  maxTemp: number;
  axlesIssue: number;
  axles: AxleReading[];
  timestamp: string;
  bucketTimestamp?: string;
  isolatedAxle?: {
    axleNumber: number;
    label: string;
    temp: number;
    status: HotAxleStatus;
  };
}

export interface HotAxleHistoryMeta {
  totalRecords: number;
  currentPage: number;
  totalPages: number;
  limit: number;
}

export interface HotAxleFilterOptions {
  deviceIds: string[];
  coachTypes: string[];
  owningRlys: string[];
  trainNos: string[];
  coachNumbers: string[];
}

export interface HotAxleAlert {
  id: number | string;
  device_id: string;
  coach_number: string;
  train_no: string;
  axle_label: string;
  max_temp: number;
  severity: "Warning" | "Critical";
  title: string;
  message: string;
  acknowledged: boolean;
  acknowledged_by?: string | null;
  acknowledged_at?: string | null;
  created_at: string;
}

export interface HotAxleUser {
  id: number | string;
  name: string;
  email: string;
  role: "admin" | "operator" | "viewer";
  division_name?: string;
}
