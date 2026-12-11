export interface UserProfile {
  id?: string | number;
  name?: string;
  email?: string;
  mobile?: string;
  division_name?: string;
  role_id?: string | number;
  role_name?: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface CoachDevice {
  deviceId: string;
  coachNo: string;
  trainNo: string;
  location: string;
  divisionName?: string;
  coachType?: string;
}

export type PneumaticStatusType =
  | "NORMAL"
  | "BRAKE APPLIED PROGRESS"
  | "BRAKE RELEASED PROGRESS"
  | "SERVICE"
  | "FULL SERVICE"
  | "LEAKAGE"
  | "EMERGENCY"
  | "EMERGENCY BRAKE"
  | "BB SUSPECTED"
  | "SEVERE BB WARNING"
  | "SYSTEM ISOLATED"
  | "SENSOR OFFLINE"
  | string;

export interface DiagnosticFlags {
  brakeBinding: boolean;
  severeBrakeBinding: boolean;
  crOvercharging: boolean;
  emergencyBrake: boolean;
  dvBcDefect: boolean;
}

export interface PneumaticReading {
  id?: string | number;
  deviceId: string;
  trainNo: string;
  coachNo: string;
  coachType?: string;
  location: string;
  timestamp: string; // ISO string (replay timestamp in replay mode)
  originalTimestamp?: string; // Preserved original measurement timestamp
  bp: number;
  fp: number;
  bc: number;
  cr: number;
  status: PneumaticStatusType;
  appliedTime?: string | null;
  releasedTime?: string | null;
  duration?: string | null;
  brakeFault?: string | null;
  flags: DiagnosticFlags;
}

export type DataSourceMode = "ACTUAL" | "REPLAY" | "SIMULATION";

export type CoachOperationalStatus =
  | "In operation"
  | "Disconnected"
  | "Under maintenance"
  | "Out of service"
  | "Unknown";

export interface OperationalStatusRecord {
  status: CoachOperationalStatus;
  source: string;
  recordedAt: string | null;
}

export interface SevenDayBucket {
  dayIndex: number;
  dateLabel: string;
  intervalLabel: string;
  startIso: string;
  endIso: string;
  readingCount: number;
  hasData: boolean;
}

export interface HistoricalSummary {
  totalReadings: number;
  brakeBindingFlagged: number;
  dvBcDefectFlagged: number;
  emergencyBrakeFlagged: number;
  maxBp: number | null;
  maxFp: number | null;
  maxCr: number | null;
  maxBc: number | null;
}

export interface ActiveFault {
  id: string;
  timestamp: string;
  deviceId: string;
  coachNo: string;
  trainNo?: string;
  location?: string;
  faultName: string;
  message: string;
  severity?: "ALARM" | "WARNING" | "DETECTED";
}

export type TimeframeKey = "7D" | "24H" | "1H" | "15M" | "1M" | "CUSTOM";
