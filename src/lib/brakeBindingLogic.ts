import { DiagnosticFlags, PneumaticReading } from "@/types/pneumatic";

export interface BrakeBindingEvaluation {
  state: string;
  flags: DiagnosticFlags;
  bpDropRate: number;
  isOffline: boolean;
  filtered: {
    bp: number;
    fp: number;
    bc: number;
    cr: number;
  } | null;
}

/**
 * If a value jumps by more than 7000 units from the previous reading,
 * treat it as a sensor glitch and reuse the previous value.
 */
export function checkSpike(current: number, previous?: number): number {
  if (previous === undefined || Number.isNaN(previous)) return current;
  if (Math.abs(current - previous) > 7000) {
    return previous;
  }
  return current;
}

/**
 * Takes the most frequent value among the last 7 readings per sensor.
 * If the newest reading disagrees with that mode AND the mode occurred >= 2 times,
 * the mode is used instead of the raw latest value.
 */
export function getStableValue(valuesNewestFirst: number[]): number {
  if (valuesNewestFirst.length === 0) return 0;
  const window = valuesNewestFirst.slice(0, 7);
  const newest = window[0];

  const counts = new Map<number, number>();
  let mode = newest;
  let maxCount = 0;

  for (const val of window) {
    const c = (counts.get(val) ?? 0) + 1;
    counts.set(val, c);
    if (c > maxCount) {
      maxCount = c;
      mode = val;
    }
  }

  if (newest !== mode && maxCount >= 2) {
    return mode;
  }
  return newest;
}

/**
 * Evaluates the 5 brake-binding alert flags and resolves the single displayed
 * "state" label at the UI level using the exact live logic.
 */
export function evaluateBrakeBindingCondition(
  readings: PneumaticReading[],
  nowMs: number = Date.now()
): BrakeBindingEvaluation {
  const emptyFlags: DiagnosticFlags = {
    brakeBinding: false,
    severeBrakeBinding: false,
    crOvercharging: false,
    emergencyBrake: false,
    dvBcDefect: false,
  };

  if (!readings || readings.length === 0) {
    return {
      state: "Sensor Offline",
      flags: emptyFlags,
      bpDropRate: 0,
      isOffline: true,
      filtered: null,
    };
  }

  const sorted = [...readings].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const latest = sorted[0];
  const previous = sorted[1];

  const latestTimeMs = new Date(latest.timestamp).getTime();
  const isOffline =
    Number.isNaN(latestTimeMs) || nowMs - latestTimeMs > 5 * 60 * 1000;

  // Apply spike check on latest vs previous, then getStableValue over last 7
  const bpSeries = sorted.slice(0, 7).map((r, idx) =>
    idx === 0 && previous ? checkSpike(r.bp, previous.bp) : r.bp
  );
  const fpSeries = sorted.slice(0, 7).map((r, idx) =>
    idx === 0 && previous ? checkSpike(r.fp, previous.fp) : r.fp
  );
  const bcSeries = sorted.slice(0, 7).map((r, idx) =>
    idx === 0 && previous ? checkSpike(r.bc, previous.bc) : r.bc
  );
  const crSeries = sorted.slice(0, 7).map((r, idx) =>
    idx === 0 && previous ? checkSpike(r.cr, previous.cr) : r.cr
  );

  const bp = getStableValue(bpSeries);
  const fp = getStableValue(fpSeries);
  const bc = getStableValue(bcSeries);
  const cr = getStableValue(crSeries);

  let bpDropRate = 0;
  if (previous) {
    const prevTimeMs = new Date(previous.timestamp).getTime();
    const secondsBetweenReadings = (latestTimeMs - prevTimeMs) / 1000;
    if (secondsBetweenReadings > 0) {
      bpDropRate = (previous.bp - bp) / secondsBetweenReadings;
    }
  }

  // Exact 5 Alert Flags
  const brakeBinding = bc > 0.1 && bp >= 4.8;
  const severeBrakeBinding = bc >= 3.1;
  const crOvercharging = cr >= 5.2;
  const emergencyBrake = bpDropRate >= 0.6;
  const dvBcDefect = bpDropRate >= 0.6 && bc <= 1.2;

  const flags: DiagnosticFlags = {
    brakeBinding,
    severeBrakeBinding,
    crOvercharging,
    emergencyBrake,
    dvBcDefect,
  };

  // Resolve single displayed state label
  let state = latest.status || "Normal";
  if (isOffline) {
    state = "Sensor Offline";
  } else {
    const normalizedCurrent = state.trim().toUpperCase();
    if (normalizedCurrent === "NORMAL" || normalizedCurrent === "IDLE" || !normalizedCurrent) {
      if (brakeBinding || severeBrakeBinding) {
        state = "Brake Binding";
      } else if (emergencyBrake) {
        state = "Emergency Brake";
      } else if (dvBcDefect) {
        state = "DV Defect";
      } else if (crOvercharging) {
        state = "Overcharge";
      }
    }
  }

  return {
    state,
    flags,
    bpDropRate,
    isOffline,
    filtered: { bp, fp, bc, cr },
  };
}
