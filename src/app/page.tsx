"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import {
  ApiError,
  getActiveFaults,
  getCoachesByLocation,
  getPneumaticStatus,
} from "@/lib/api";
import { DIAGNOSTIC_FLAGS_META, TIMEFRAME_OPTIONS } from "@/lib/constants";
import { evaluateBrakeBindingCondition } from "@/lib/brakeBindingLogic";
import { useNotifications } from "@/lib/notifications";
import {
  ActiveFault,
  CoachDevice,
  CoachOperationalStatus,
  DataSourceMode,
  OperationalStatusRecord,
  PneumaticReading,
  SevenDayBucket,
  TimeframeKey,
} from "@/types/pneumatic";
import {
  buildSevenDayBuckets,
  computeHistoricalSummary,
} from "@/lib/sevenDaySummary";
import {
  generateSimulationReadings,
  parseReplayCsv,
  ReplayDataset,
} from "@/lib/replayData";
import { SevenDayAvailabilityCard } from "@/components/SevenDayAvailabilityCard";
import { HistoricalSummaryCard } from "@/components/HistoricalSummaryCard";
import { HeaderBar } from "@/components/HeaderBar";
import { DeviceSelectorBar } from "@/components/DeviceSelectorBar";
import { HeroStatusBanner } from "@/components/HeroStatusBanner";
import { useTelemetryRealtime } from "@/lib/useTelemetryRealtime";
import { GaugesGrid } from "@/components/GaugesGrid";
import { PressureStatusChart } from "@/components/PressureStatusChart";
import { DiagnosticFlagsGrid } from "@/components/DiagnosticFlagsGrid";
import { ActiveFaultsPreview } from "@/components/ActiveFaultsPreview";
import { BrakingTimelineCard } from "@/components/BrakingTimelineCard";
import { RecentHistoryPreview } from "@/components/RecentHistoryPreview";

function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function PneumaticDashboardPage() {
  const [coaches, setCoaches] = useState<CoachDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [readings, setReadings] = useState<PneumaticReading[]>([]);
  const [faults, setFaults] = useState<ActiveFault[]>([]);

  const [timeframe, setTimeframe] = useState<TimeframeKey>("7D");
  const [dataSource, setDataSource] = useState<DataSourceMode>("ACTUAL");
  const [replayDataset, setReplayDataset] = useState<ReplayDataset | null>(null);
  const [operationalStatus, setOperationalStatus] = useState<OperationalStatusRecord>({
    status: "Disconnected",
    source: "Operator Status Record",
    recordedAt: null,
  });
  const [selectedBucketIndex, setSelectedBucketIndex] = useState<number | null>(null);
  const [fromDate, setFromDate] = useState<string>(() =>
    toLocalInputValue(new Date(Date.now() - 168 * 60 * 60 * 1000))
  );
  const [toDate, setToDate] = useState<string>(() =>
    toLocalInputValue(new Date())
  );

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isLoadingCoaches, setIsLoadingCoaches] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Load coaches on mount
  useEffect(() => {
    let active = true;
    setIsLoadingCoaches(true);
    setErrorBanner(null);

    getCoachesByLocation()
      .then((list) => {
        if (!active) return;
        setCoaches(list);
        if (list.length > 0) {
          setSelectedDeviceId((prev) => prev || list[0].deviceId);
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorBanner(
          err instanceof Error
            ? err.message
            : "Failed to load coaches from AWS Lambda API."
        );
      })
      .finally(() => {
        if (active) setIsLoadingCoaches(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const computeQueryRange = useCallback(() => {
    const tfMeta = TIMEFRAME_OPTIONS.find((t) => t.key === timeframe);
    if (timeframe === "CUSTOM") {
      return {
        from_date: fromDate ? new Date(fromDate).toISOString() : undefined,
        to_date: toDate ? new Date(toDate).toISOString() : undefined,
        limit: tfMeta?.limit || 2000,
      };
    }

    const now = new Date();
    const minutes = tfMeta?.minutes ?? 60;
    const start = new Date(now.getTime() - minutes * 60 * 1000);
    return {
      from_date: start.toISOString(),
      to_date: now.toISOString(),
      limit: tfMeta?.limit || 600,
    };
  }, [timeframe, fromDate, toDate]);

  const fetchTelemetry = useCallback(async () => {
    if (!selectedDeviceId) return;
    setIsLoadingData(true);
    setErrorBanner(null);

    const range = computeQueryRange();
    try {
      const [statusRows, faultRows] = await Promise.all([
        getPneumaticStatus({
          deviceId: selectedDeviceId,
          ...range,
        }),
        getActiveFaults({
          deviceId: selectedDeviceId,
          from_date: range.from_date,
          to_date: range.to_date,
          limit: 50,
        }),
      ]);

      setReadings(statusRows);
      setFaults(faultRows);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorBanner(`API Error (${err.status}): ${err.message}`);
      } else {
        setErrorBanner("Failed to fetch pneumatic telemetry. Check network.");
      }
    } finally {
      setIsLoadingData(false);
    }
  }, [selectedDeviceId, computeQueryRange]);

  useEffect(() => {
    fetchTelemetry();
  }, [fetchTelemetry]);

  // Supabase Realtime (INSERT) + visibility-aware 60s fallback
  useTelemetryRealtime({
    topicType: "brake_binding",
    deviceId: selectedDeviceId || undefined,
    enabled: autoRefresh && Boolean(selectedDeviceId),
    fallbackIntervalMs: 60000,
    onRefresh: fetchTelemetry,
  });

  const windowEndMs = useMemo(() => {
    if (dataSource === "REPLAY" && replayDataset) {
      return replayDataset.scenarioEndMs;
    }
    return Date.now();
  }, [dataSource, replayDataset]);

  const activeReadings = useMemo(() => {
    if (dataSource === "REPLAY") {
      if (!replayDataset || !selectedDeviceId) return [];
      const devReadings = replayDataset.readingsByDevice[selectedDeviceId] || [];
      const tfMeta = TIMEFRAME_OPTIONS.find((t) => t.key === timeframe);
      const startMs =
        timeframe === "CUSTOM" && fromDate
          ? new Date(fromDate).getTime()
          : windowEndMs - (tfMeta?.minutes ?? 7 * 1440) * 60 * 1000;
      const endMs =
        timeframe === "CUSTOM" && toDate
          ? new Date(toDate).getTime()
          : windowEndMs;
      return devReadings.filter((r) => {
        const t = new Date(r.timestamp).getTime();
        return t >= startMs && t <= endMs;
      });
    }
    if (dataSource === "SIMULATION") {
      const dev = coaches.find((c) => c.deviceId === selectedDeviceId) || coaches[0];
      if (!dev) return [];
      return generateSimulationReadings(dev, windowEndMs);
    }
    return readings;
  }, [dataSource, replayDataset, selectedDeviceId, timeframe, fromDate, toDate, windowEndMs, coaches, readings]);

  const sevenDayBuckets = useMemo(() => {
    const baseReadings =
      dataSource === "REPLAY" && replayDataset && selectedDeviceId
        ? replayDataset.readingsByDevice[selectedDeviceId] || []
        : activeReadings;
    return buildSevenDayBuckets(baseReadings, windowEndMs);
  }, [dataSource, replayDataset, selectedDeviceId, activeReadings, windowEndMs]);

  const historicalSummary = useMemo(
    () => computeHistoricalSummary(activeReadings),
    [activeReadings]
  );

  const handleSelectBucket = useCallback((bucket: SevenDayBucket) => {
    setSelectedBucketIndex(bucket.dayIndex);
    setFromDate(toLocalInputValue(new Date(bucket.startIso)));
    setToDate(toLocalInputValue(new Date(bucket.endIso)));
    setTimeframe("CUSTOM");
  }, []);

  const handleReplayFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const parsed = parseReplayCsv(text);
      setReplayDataset(parsed);
      setDataSource("REPLAY");
      if (parsed.coaches.length > 0) {
        setCoaches(parsed.coaches);
        setSelectedDeviceId(parsed.coaches[0].deviceId);
      }
    },
    []
  );

  const latestReading = useMemo(() => {
    if (activeReadings.length === 0) return null;
    const sorted = [...activeReadings].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    const rawLatest = sorted[0];
    const evaluation = evaluateBrakeBindingCondition(sorted, windowEndMs);
    if (evaluation.isOffline) {
      return null;
    }
    return {
      ...rawLatest,
      status: evaluation.state,
      flags: evaluation.flags,
    };
  }, [activeReadings, windowEndMs]);

  // Notify when a diagnostic flag newly activates (not on every poll while it stays active)
  const { addNotification } = useNotifications();
  const activeFlagsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!latestReading) return;
    const flags = latestReading.flags;
    const nowActive = new Set(
      DIAGNOSTIC_FLAGS_META.filter((meta) => flags[meta.key]).map(
        (meta) => meta.key
      )
    );

    for (const meta of DIAGNOSTIC_FLAGS_META) {
      if (nowActive.has(meta.key) && !activeFlagsRef.current.has(meta.key)) {
        const isCritical = meta.alarmLabel === "ALARM";
        addNotification({
          title: `${meta.label} ${meta.alarmLabel}`,
          message: `${latestReading.deviceId} • Coach ${latestReading.coachNo} — ${meta.tooltip}`,
          severity: isCritical ? "critical" : "warning",
          source: "Brake Binding",
        });
      }
    }

    activeFlagsRef.current = nowActive;
  }, [latestReading, addNotification]);

  return (
    <div className="min-h-screen bg-[#F9FAFC]">
      <HeaderBar
        onRefresh={fetchTelemetry}
        isRefreshing={isLoadingData}
        autoRefresh={autoRefresh}
        onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {errorBanner && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorBanner}</span>
          </div>
        )}

        {/* Coach / Device Selector & Metadata */}
        <DeviceSelectorBar
          coaches={coaches}
          selectedDeviceId={selectedDeviceId}
          onSelectDevice={setSelectedDeviceId}
          isLoading={isLoadingCoaches}
        />

        {/* Data Source & Coach Operational Status Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold tracking-wide text-slate-600 uppercase">
              Data Source:
            </span>
            {(["ACTUAL", "REPLAY", "SIMULATION"] as DataSourceMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setDataSource(mode);
                  setSelectedBucketIndex(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  dataSource === mode
                    ? "bg-[#0F2A5C] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {mode === "ACTUAL"
                  ? "Actual Telemetry"
                  : mode === "REPLAY"
                  ? "Historical Replay"
                  : "Simulation"}
              </button>
            ))}
            {dataSource === "REPLAY" && (
              <label className="cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
                Load RTABMS_seven_day_replay.csv
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleReplayFileUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold tracking-wide text-slate-600 uppercase">
              Coach Operational Status:
            </span>
            <select
              value={operationalStatus.status}
              onChange={(e) =>
                setOperationalStatus({
                  status: e.target.value as CoachOperationalStatus,
                  source: "Operator Status Record",
                  recordedAt: new Date().toISOString(),
                })
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
            >
              <option value="In operation">In operation</option>
              <option value="Disconnected">Disconnected</option>
              <option value="Under maintenance">Under maintenance</option>
              <option value="Out of service">Out of service</option>
              <option value="Unknown">Unknown</option>
            </select>
          </div>
        </section>

        {/* Hero Status Banner */}
        <HeroStatusBanner
          latestReading={latestReading}
          operationalStatus={operationalStatus}
          dataSource={dataSource}
          isLoading={isLoadingData}
        />

        {/* 4 Pneumatic Pressure Gauges */}
        <GaugesGrid
          latestReading={latestReading}
          isLoading={isLoadingData}
        />

        {/* Seven-Day Telemetry Availability */}
        <SevenDayAvailabilityCard
          buckets={sevenDayBuckets}
          selectedBucketIndex={selectedBucketIndex}
          onSelectBucket={handleSelectBucket}
        />

        {/* Interactive Multi-Line Pressure Status Chart */}
        {activeReadings.length === 0 && !isLoadingData ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
            <p className="text-sm font-semibold text-slate-700">
              No telemetry available for the selected period.
            </p>
            {operationalStatus.status === "Disconnected" && (
              <p className="mt-1 text-xs font-medium text-slate-500">
                Coach disconnected — reported operational status.
              </p>
            )}
          </section>
        ) : (
          <PressureStatusChart
            readings={activeReadings}
            timeframe={timeframe}
            onTimeframeChange={(tf) => {
              setSelectedBucketIndex(null);
              setTimeframe(tf);
            }}
            fromDate={fromDate}
            toDate={toDate}
            onCustomDateChange={(f, t) => {
              setSelectedBucketIndex(null);
              setFromDate(f);
              setToDate(t);
            }}
            isLoading={isLoadingData}
          />
        )}

        {/* Seven-Day Historical Analytical Summary */}
        <HistoricalSummaryCard summary={historicalSummary} />

        {/* 5 Diagnostic Flag Cards */}
        <DiagnosticFlagsGrid
          flags={latestReading?.flags || null}
          isLoading={isLoadingData}
        />

        {/* Active Faults Preview + Dark-Navy Braking Timeline */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <ActiveFaultsPreview
              faults={faults}
              isLoading={isLoadingData}
            />
          </div>
          <div className="lg:col-span-7">
            <BrakingTimelineCard
              readings={readings}
              isLoading={isLoadingData}
            />
          </div>
        </div>

        {/* Recent Log History Preview */}
        <RecentHistoryPreview
          readings={readings}
          isLoading={isLoadingData}
        />
      </main>
    </div>
  );
}
