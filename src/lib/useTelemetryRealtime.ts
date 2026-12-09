"use client";

import { useEffect, useRef } from "react";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  TELEMETRY_TABLE,
} from "./supabaseClient";

interface UseTelemetryRealtimeOptions {
  topicType: "brake_binding" | "hot_axle";
  deviceId?: string;
  enabled?: boolean;
  fallbackIntervalMs?: number;
  onRefresh: () => void;
}

/**
 * Subscribes to Supabase `postgres_changes` (INSERT on `rail_test_telemetry`)
 * for instant updates, paired with a visibility-aware 60s fallback interval.
 */
export function useTelemetryRealtime({
  topicType,
  deviceId,
  enabled = true,
  fallbackIntervalMs = 60000,
  onRefresh,
}: UseTelemetryRealtimeOptions): void {
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    if (!enabled) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        onRefreshRef.current();
      }, 250);
    };

    // 1. Supabase Realtime subscription for instant INSERT notifications
    let channel: ReturnType<ReturnType<typeof getSupabaseClient>["channel"]> | null =
      null;
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      const channelName = `rt-${topicType}-${deviceId || "all"}-${Date.now()}`;
      channel = supabase
        .channel(channelName)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: TELEMETRY_TABLE,
            filter: `topic_type=eq.${topicType}`,
          },
          (payload) => {
            const newRow = payload.new as { device_id?: string } | null;
            if (deviceId && newRow?.device_id && newRow.device_id !== deviceId) {
              return;
            }
            triggerRefresh();
          }
        )
        .subscribe();
    }

    // 2. Visibility-aware 60s fallback polling (only when tab is visible)
    const fallbackTimer = setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        onRefreshRef.current();
      }
    }, fallbackIntervalMs);

    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        onRefreshRef.current();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(fallbackTimer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (channel && isSupabaseConfigured()) {
        getSupabaseClient().removeChannel(channel);
      }
    };
  }, [topicType, deviceId, enabled, fallbackIntervalMs]);
}
