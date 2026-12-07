require("dotenv").config();
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");

const SAMPLE_COACHES = [
  {
    device_id: "SCBB-NP-26-003",
    coach_number: "226965",
    technical_id: "TECH-NR-226965",
    train_no: "12301",
    coach_type: "LWSCZ - AC",
    owning_rly: "NR",
    division: "Delhi",
    profile: "critical",
    battery: 72,
    signal: 88,
  },
  {
    device_id: "HA-NR-26-014",
    coach_number: "226968",
    technical_id: "TECH-NR-226968",
    train_no: "12301",
    coach_type: "LWACCW - 2AC",
    owning_rly: "NR",
    division: "Delhi",
    profile: "warning",
    battery: 50,
    signal: 81,
  },
  {
    device_id: "HA-NR-26-019",
    coach_number: "226971",
    technical_id: "TECH-NR-226971",
    train_no: "12301",
    coach_type: "LWACCN - 3AC",
    owning_rly: "NR",
    division: "Delhi",
    profile: "good",
    battery: 91,
    signal: 94,
  },
  {
    device_id: "HA-WR-26-007",
    coach_number: "194512",
    technical_id: "TECH-WR-194512",
    train_no: "12951",
    coach_type: "LWFAC - 1AC",
    owning_rly: "WR",
    division: "Mumbai Central",
    profile: "good",
    battery: 84,
    signal: 76,
  },
  {
    device_id: "HA-WR-26-011",
    coach_number: "194518",
    technical_id: "TECH-WR-194518",
    train_no: "12951",
    coach_type: "LWSCZ - AC",
    owning_rly: "WR",
    division: "Mumbai Central",
    profile: "warning",
    battery: 18,
    signal: 69,
  },
  {
    device_id: "Raspberry4_1",
    coach_number: "110402",
    technical_id: "TECH-CR-110402",
    train_no: "12123",
    coach_type: "LSLRD - GEN",
    owning_rly: "CR",
    division: "Mumbai CSMT",
    profile: "good",
    battery: 64,
    signal: 85,
  },
];

function classifyStatus(temps) {
  const maxTemp = Math.max(...temps);
  if (maxTemp > 80) return "Critical";
  if (maxTemp > 60) return "Warning";
  return "Good";
}

function generateAxleTemps(profile, stepIndex, totalSteps) {
  const isLatest = stepIndex >= totalSteps - 2;
  const wave = Math.sin(stepIndex * 0.35) * 3.2;

  const base = [38, 39, 41, 40, 37, 38, 42, 41].map((t, idx) =>
    Number((t + wave + ((idx % 3) - 1) * 1.1).toFixed(1))
  );

  if (profile === "critical") {
    // Gradual heating over the last 3 hours on A21 & A22
    const ramp = isLatest ? 47 : Math.max(0, (stepIndex - (totalSteps - 14)) * 3.1);
    base[2] = Number((41 + ramp).toFixed(1)); // A21 -> ~88°C
    base[3] = Number((40 + ramp * 0.68).toFixed(1)); // A22 -> ~72°C
  } else if (profile === "warning") {
    const ramp = isLatest ? 28 : Math.max(0, (stepIndex - (totalSteps - 10)) * 2.4);
    base[0] = Number((41 + ramp).toFixed(1)); // A11 -> ~69°C
  }

  return base;
}

async function seed() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    // Ensure schema exists
    const sqlPath = path.join(__dirname, "..", "migrations", "001_init_hot_axle.sql");
    await pool.query(fs.readFileSync(sqlPath, "utf8"));

    // Seed users
    const passwordHash = await bcrypt.hash("SmartCoach@123", 10);
    const users = [
      {
        name: "Central Railway Admin",
        email: "admin@indianrailways.gov.in",
        phone: "+91-9810000001",
        role: "admin",
        division_name: "ALL",
      },
      {
        name: "Delhi Division Operator",
        email: "operator.delhi@indianrailways.gov.in",
        phone: "+91-9810000002",
        role: "operator",
        division_name: "Delhi",
      },
      {
        name: "Mumbai Viewer",
        email: "viewer.wr@indianrailways.gov.in",
        phone: "+91-9810000003",
        role: "viewer",
        division_name: "Mumbai Central",
      },
    ];

    for (const u of users) {
      await pool.query(
        `INSERT INTO users (name, email, password_hash, phone, role, division_name)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (email) DO UPDATE SET
           name = EXCLUDED.name,
           role = EXCLUDED.role,
           division_name = EXCLUDED.division_name`,
        [u.name, u.email, passwordHash, u.phone, u.role, u.division_name]
      );
    }

    // Clear previous sample logs/alerts for idempotent re-seeding
    await pool.query("TRUNCATE TABLE hot_axle_logs, hot_axle_alerts RESTART IDENTITY;");

    // Seed coaches
    for (const c of SAMPLE_COACHES) {
      await pool.query(
        `INSERT INTO coaches (device_id, coach_number, technical_id, train_no, coach_type, owning_rly, division)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (device_id) DO UPDATE SET
           coach_number = EXCLUDED.coach_number,
           technical_id = EXCLUDED.technical_id,
           train_no = EXCLUDED.train_no,
           coach_type = EXCLUDED.coach_type,
           owning_rly = EXCLUDED.owning_rly,
           division = EXCLUDED.division`,
        [
          c.device_id,
          c.coach_number,
          c.technical_id,
          c.train_no,
          c.coach_type,
          c.owning_rly,
          c.division,
        ]
      );
    }

    // Populate 24 hours of 15-minute telemetry (96 buckets per coach)
    const now = Date.now();
    const totalSteps = 96;

    for (const c of SAMPLE_COACHES) {
      for (let i = 0; i < totalSteps; i++) {
        const ts = new Date(now - (totalSteps - 1 - i) * 15 * 60 * 1000);
        const temps = generateAxleTemps(c.profile, i, totalSteps);
        const status = classifyStatus(temps);

        await pool.query(
          `INSERT INTO hot_axle_logs (
            device_id, coach_number, tech_coach_no, coach_type, owning_rly, train_no,
            a11_temp, a12_temp, a21_temp, a22_temp, a31_temp, a32_temp, a41_temp, a42_temp,
            battery_percentage, signal_strength, alert_status, timestamp
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11, $12, $13, $14,
            $15, $16, $17, $18
          )`,
          [
            c.device_id,
            c.coach_number,
            c.technical_id,
            c.coach_type,
            c.owning_rly,
            c.train_no,
            ...temps,
            c.battery,
            c.signal,
            status,
            ts.toISOString(),
          ]
        );
      }
    }

    // Seed initial active alerts for Critical & Warning coaches
    await pool.query(
      `INSERT INTO hot_axle_alerts (
        device_id, coach_number, train_no, axle_label, max_temp, severity, title, message, acknowledged, created_at
      ) VALUES
      (
        'SCBB-NP-26-003', '226965', '12301', 'A21', 88.0, 'Critical',
        'CRITICAL Hot Axle Detected — Axle A21',
        'Coach 226965 (Train 12301) Axle A21 reached 88.0°C (Threshold > 80°C). Immediate inspection required.',
        FALSE, NOW() - INTERVAL '4 minutes'
      ),
      (
        'HA-NR-26-014', '226968', '12301', 'A11', 69.0, 'Warning',
        'Warning: Elevated Axle Temperature — Axle A11',
        'Coach 226968 (Train 12301) Axle A11 reached 69.0°C (Warning > 60°C). Monitor closely.',
        FALSE, NOW() - INTERVAL '11 minutes'
      ),
      (
        'HA-WR-26-011', '194518', '12951', 'A11', 69.0, 'Warning',
        'Warning: Elevated Axle Temperature — Axle A11',
        'Coach 194518 (Train 12951) Axle A11 reached 69.0°C (Warning > 60°C). Battery also low (18%).',
        FALSE, NOW() - INTERVAL '14 minutes'
      )`
    );

    console.log("Seed completed: 3 users, 6 coaches, 576 telemetry logs (24h x 15m), 3 alerts.");
  } catch (err) {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();
