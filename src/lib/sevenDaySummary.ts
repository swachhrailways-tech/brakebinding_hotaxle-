import {
  HistoricalSummary,
  PneumaticReading,
  SevenDayBucket,
} from "@/types/pneumatic";

const IST_DATE_FMT = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
});

const IST_TIME_FMT = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/**
 * Builds 7 consecutive 24-hour buckets ending at windowEndMs (UTC internally,
 * formatted in Asia/Kolkata for display).
 */
export function buildSevenDayBuckets(
  readings: PneumaticReading[],
  windowEndMs: number
): SevenDayBucket[] {
  const dayMs = 24 * 60 * 60 * 1000;
  const windowStartMs = windowEndMs - 7 * dayMs;
  const buckets: SevenDayBucket[] = [];

  for (let i = 0; i < 7; i++) {
    const startMs = windowStartMs + i * dayMs;
    const endMs = startMs + dayMs;
    const startD = new Date(startMs);
    const endD = new Date(endMs);

    const count = readings.filter((r) => {
      const t = new Date(r.timestamp).getTime();
      return t >= startMs && t < endMs;
    }).length;

    buckets.push({
      dayIndex: i,
      dateLabel: IST_DATE_FMT.format(startD),
      intervalLabel: `${IST_DATE_FMT.format(startD)} ${IST_TIME_FMT.format(
        startD
      )} – ${IST_DATE_FMT.format(endD)} ${IST_TIME_FMT.format(endD)} IST`,
      startIso: startD.toISOString(),
      endIso: endD.toISOString(),
      readingCount: count,
      hasData: count > 0,
    });
  }

  return buckets;
}

/**
 * Calculates the historical analytical summary exclusively from valid observations
 * within the selected seven-day interval. Returns null for metrics that cannot
 * be calculated reliably.
 */
export function computeHistoricalSummary(
  readings: PneumaticReading[]
): HistoricalSummary {
  if (!readings || readings.length === 0) {
    return {
      totalReadings: 0,
      brakeBindingFlagged: 0,
      dvBcDefectFlagged: 0,
      emergencyBrakeFlagged: 0,
      maxBp: null,
      maxFp: null,
      maxCr: null,
      maxBc: null,
    };
  }

  let brakeBindingFlagged = 0;
  let dvBcDefectFlagged = 0;
  let emergencyBrakeFlagged = 0;
  let maxBp = -Infinity;
  let maxFp = -Infinity;
  let maxCr = -Infinity;
  let maxBc = -Infinity;

  for (const r of readings) {
    if (r.flags?.brakeBinding || r.flags?.severeBrakeBinding) {
      brakeBindingFlagged++;
    }
    if (r.flags?.dvBcDefect) {
      dvBcDefectFlagged++;
    }
    if (r.flags?.emergencyBrake) {
      emergencyBrakeFlagged++;
    }
    if (typeof r.bp === "number" && !Number.isNaN(r.bp) && r.bp > maxBp) maxBp = r.bp;
    if (typeof r.fp === "number" && !Number.isNaN(r.fp) && r.fp > maxFp) maxFp = r.fp;
    if (typeof r.cr === "number" && !Number.isNaN(r.cr) && r.cr > maxCr) maxCr = r.cr;
    if (typeof r.bc === "number" && !Number.isNaN(r.bc) && r.bc > maxBc) maxBc = r.bc;
  }

  return {
    totalReadings: readings.length,
    brakeBindingFlagged,
    dvBcDefectFlagged,
    emergencyBrakeFlagged,
    maxBp: maxBp === -Infinity ? null : maxBp,
    maxFp: maxFp === -Infinity ? null : maxFp,
    maxCr: maxCr === -Infinity ? null : maxCr,
    maxBc: maxBc === -Infinity ? null : maxBc,
  };
}
