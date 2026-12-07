-- PostgreSQL Migration: Railway Hot Axle Monitoring
-- Creates users, coaches, hot_axle_logs, hot_axle_alerts, indexes, and get_latest_per_device()

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'operator', 'viewer')),
  division_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coaches (
  id BIGSERIAL PRIMARY KEY,
  device_id TEXT NOT NULL UNIQUE,
  coach_number TEXT NOT NULL,
  technical_id TEXT,
  train_no TEXT NOT NULL,
  coach_type TEXT NOT NULL,
  owning_rly TEXT NOT NULL,
  division TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hot_axle_logs (
  id BIGSERIAL PRIMARY KEY,
  device_id TEXT NOT NULL,
  coach_number TEXT,
  tech_coach_no TEXT,
  coach_type TEXT,
  owning_rly TEXT,
  train_no TEXT,
  a11_temp DOUBLE PRECISION NOT NULL DEFAULT 0,
  a12_temp DOUBLE PRECISION NOT NULL DEFAULT 0,
  a21_temp DOUBLE PRECISION NOT NULL DEFAULT 0,
  a22_temp DOUBLE PRECISION NOT NULL DEFAULT 0,
  a31_temp DOUBLE PRECISION NOT NULL DEFAULT 0,
  a32_temp DOUBLE PRECISION NOT NULL DEFAULT 0,
  a41_temp DOUBLE PRECISION NOT NULL DEFAULT 0,
  a42_temp DOUBLE PRECISION NOT NULL DEFAULT 0,
  battery_percentage INTEGER NOT NULL DEFAULT 50,
  signal_strength INTEGER NOT NULL DEFAULT 0,
  alert_status TEXT NOT NULL DEFAULT 'Good' CHECK (alert_status IN ('Good', 'Warning', 'Critical')),
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hot_axle_logs_device_id_desc
  ON hot_axle_logs (device_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_hot_axle_logs_coach_number
  ON hot_axle_logs (coach_number);

CREATE INDEX IF NOT EXISTS idx_hot_axle_logs_timestamp_desc
  ON hot_axle_logs (timestamp DESC);

CREATE TABLE IF NOT EXISTS hot_axle_alerts (
  id BIGSERIAL PRIMARY KEY,
  device_id TEXT NOT NULL,
  coach_number TEXT,
  train_no TEXT,
  axle_label TEXT NOT NULL,
  max_temp DOUBLE PRECISION NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Warning', 'Critical')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_by TEXT,
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hot_axle_alerts_device_severity_created
  ON hot_axle_alerts (device_id, severity, created_at DESC);

CREATE OR REPLACE FUNCTION get_latest_per_device()
RETURNS SETOF hot_axle_logs
LANGUAGE sql
STABLE
AS $$
  SELECT DISTINCT ON (device_id) *
  FROM hot_axle_logs
  ORDER BY device_id, id DESC;
$$;
