import { CoachDevice, PneumaticReading } from "@/types/pneumatic";
import { evaluateBrakeBindingCondition } from "./brakeBindingLogic";

export interface ReplayDataset {
  coaches: CoachDevice[];
  readingsByDevice: Record<string, PneumaticReading[]>;
  scenarioEndMs: number;
  scenarioStartMs: number;
  totalRows: number;
}

/**
 * Parses a CSV string matching RTABMS_seven_day_replay.csv columns.
 * Never mixes measurements from different coaches or fabricates missing intervals.
 */
export function parseReplayCsv(csvText: string): ReplayDataset {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      coaches: [],
      readingsByDevice: {},
      scenarioEndMs: Date.now(),
      scenarioStartMs: Date.now() - 7 * 24 * 60 * 60 * 1000,
      totalRows: 0,
    };
  }

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (names: string[]) =>
    headers.findIndex((h) => names.some((n) => h === n || h.includes(n)));

  const iId = idx(["id", "record_id", "original_id"]);
  const iOrigTs = idx(["original_timestamp", "orig_timestamp", "source_timestamp"]);
  const iReplayTs = idx(["replay_timestamp", "timestamp"]);
  const iTrain = idx(["train_no", "train"]);
  const iCoach = idx(["coach_no", "coach"]);
  const iDevice = idx(["device_id", "device"]);
  const iLocation = idx(["location"]);
  const iBp = idx(["bp", "bp_pressure"]);
  const iFp = idx(["fp", "fp_pressure"]);
  const iCr = idx(["cr", "cr_pressure"]);
  const iBc = idx(["bc", "bc_pressure"]);
  const iStatus = idx(["status", "brake_status"]);
  const iFault = idx(["brake_fault", "fault"]);

  const readingsByDevice: Record<string, PneumaticReading[]> = {};
  const coachMap = new Map<string, CoachDevice>();
  let maxTs = 0;
  let totalRows = 0;

  for (let r = 1; r < lines.length; r++) {
    const cols = lines[r].split(",").map((c) => c.trim());
    if (cols.length < 6) continue;

    const deviceId = (iDevice >= 0 ? cols[iDevice] : "") || (iCoach >= 0 ? cols[iCoach] : "UNKNOWN");
    const coachNo = (iCoach >= 0 ? cols[iCoach] : deviceId) || deviceId;
    const trainNo = (iTrain >= 0 ? cols[iTrain] : "N/A") || "N/A";
    const location = (iLocation >= 0 ? cols[iLocation] : "Replay") || "Replay";

    const replayTsRaw = iReplayTs >= 0 ? cols[iReplayTs] : cols[iOrigTs];
    const origTsRaw = iOrigTs >= 0 ? cols[iOrigTs] : replayTsRaw;
    if (!replayTsRaw) continue;

    const tsMs = new Date(replayTsRaw).getTime();
    if (Number.isNaN(tsMs)) continue;
    if (tsMs > maxTs) maxTs = tsMs;

    const bp = iBp >= 0 ? parseFloat(cols[iBp]) : NaN;
    const fp = iFp >= 0 ? parseFloat(cols[iFp]) : NaN;
    const cr = iCr >= 0 ? parseFloat(cols[iCr]) : NaN;
    const bc = iBc >= 0 ? parseFloat(cols[iBc]) : NaN;
    if ([bp, fp, cr, bc].some((v) => Number.isNaN(v))) continue;

    const status = (iStatus >= 0 ? cols[iStatus] : "Normal") || "Normal";
    const brakeFault = iFault >= 0 ? cols[iFault] || null : null;

    if (!coachMap.has(deviceId)) {
      coachMap.set(deviceId, {
        deviceId,
        coachNo,
        trainNo,
        location,
      });
    }

    if (!readingsByDevice[deviceId]) {
      readingsByDevice[deviceId] = [];
    }

    readingsByDevice[deviceId].push({
      id: iId >= 0 ? cols[iId] : r,
      deviceId,
      trainNo,
      coachNo,
      location,
      timestamp: new Date(tsMs).toISOString(),
      originalTimestamp: origTsRaw ? new Date(origTsRaw).toISOString() : undefined,
      bp,
      fp,
      cr,
      bc,
      status,
      brakeFault,
      flags: {
        brakeBinding: bc > 0.1 && bp >= 4.8,
        severeBrakeBinding: bc >= 3.1,
        crOvercharging: cr >= 5.2,
        emergencyBrake: false,
        dvBcDefect: false,
      },
    });
    totalRows++;
  }

  // Sort each device's readings chronologically
  for (const devId of Object.keys(readingsByDevice)) {
    readingsByDevice[devId].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }

  // Fixed scenario end: 24h after the last recorded replay reading so final 24h has no telemetry
  const scenarioEndMs = maxTs > 0 ? maxTs + 24 * 60 * 60 * 1000 : Date.now();
  const scenarioStartMs = scenarioEndMs - 168 * 60 * 60 * 1000;

  return {
    coaches: Array.from(coachMap.values()),
    readingsByDevice,
    scenarioEndMs,
    scenarioStartMs,
    totalRows,
  };
}

/**
 * Generates an isolated synthetic simulation profile only when SIMULATION mode is selected.
 */
export function generateSimulationReadings(
  device: CoachDevice,
  endMs: number = Date.now()
): PneumaticReading[] {
  const readings: PneumaticReading[] = [];
  // 2 hours of synthetic brake application & release test profile ending 10 mins ago
  const startMs = endMs - 2 * 60 * 60 * 1000;
  for (let t = startMs; t <= endMs - 10 * 60 * 1000; t += 5 * 60 * 1000) {
    const step = Math.floor((t - startMs) / (5 * 60 * 1000));
    const isBindingWindow = step >= 8 && step <= 11;
    const bp = isBindingWindow ? 4.9 : step >= 4 && step <= 6 ? 3.8 : 5.0;
    const bc = isBindingWindow ? 1.4 : step >= 4 && step <= 6 ? 3.2 : 0.0;
    const fp = 6.0;
    const cr = 5.0;

    const reading: PneumaticReading = {
      id: `sim-${step}`,
      deviceId: device.deviceId,
      trainNo: device.trainNo,
      coachNo: device.coachNo,
      location: "Simulation",
      timestamp: new Date(t).toISOString(),
      bp,
      fp,
      cr,
      bc,
      status: "Normal",
      brakeFault: null,
      flags: {
        brakeBinding: false,
        severeBrakeBinding: false,
        crOvercharging: false,
        emergencyBrake: false,
        dvBcDefect: false,
      },
    };
    const evalRes = evaluateBrakeBindingCondition([reading, ...readings.slice(-6)], t);
    reading.flags = evalRes.flags;
    reading.status = evalRes.state;
    readings.push(reading);
  }
  return readings;
}
