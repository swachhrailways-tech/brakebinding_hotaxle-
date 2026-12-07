-- ============================================================================
-- Supabase Minimal 1-Table Schema for Test Device (RAIL-MONITOR-001)
-- Everything (status, brake binding, hot axle, and alarms) in ONE table.
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

CREATE TABLE IF NOT EXISTS rail_test_telemetry (
  id BIGSERIAL PRIMARY KEY,
  device_id TEXT NOT NULL,
  coach_id TEXT DEFAULT 'COACH-01',
  topic_type TEXT NOT NULL CHECK (topic_type IN ('status', 'brake_binding', 'hot_axle')),
  status TEXT NOT NULL DEFAULT 'NORMAL',

  -- Brake Binding (P1-P4 in bar)
  bp DOUBLE PRECISION,
  fp DOUBLE PRECISION,
  bc DOUBLE PRECISION,
  cr DOUBLE PRECISION,
  simulation BOOLEAN DEFAULT FALSE,

  -- Hot Axle (H1-H8 in C)
  a11_temp DOUBLE PRECISION,
  a12_temp DOUBLE PRECISION,
  a21_temp DOUBLE PRECISION,
  a22_temp DOUBLE PRECISION,
  a31_temp DOUBLE PRECISION,
  a32_temp DOUBLE PRECISION,
  a41_temp DOUBLE PRECISION,
  a42_temp DOUBLE PRECISION,

  -- ESP-NOW Live Flags
  espnow_h1_h4_live BOOLEAN DEFAULT FALSE,
  espnow_h5_h8_live BOOLEAN DEFAULT FALSE,
  espnow_brake_live BOOLEAN DEFAULT FALSE,

  -- Alert Acknowledgement (used when status is ALARM / Warning / Critical)
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rail_test_telemetry_device_type_created
  ON rail_test_telemetry (device_id, topic_type, created_at DESC);

-- Row Level Security (RLS)
-- AWS Lambda writes with service_role key (bypasses RLS).
-- Next.js frontend reads & acknowledges alerts with anon key.
ALTER TABLE rail_test_telemetry ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read rail_test_telemetry" ON rail_test_telemetry;
CREATE POLICY "Allow public read rail_test_telemetry"
  ON rail_test_telemetry FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public ack rail_test_telemetry" ON rail_test_telemetry;
CREATE POLICY "Allow public ack rail_test_telemetry"
  ON rail_test_telemetry FOR UPDATE USING (true) WITH CHECK (true);
