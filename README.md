# Smart Coach — Brake Binding & Hot Axle Monitoring (Indian Railways)

Full-stack monitoring platform for Indian Railways Smart Coaches, combining:
1. **Brake Binding / Pneumatic Monitor** (`/`, `/diagnostics`)
2. **Railway Hot Axle Monitoring** (`/hot-axle` + `backend/` Express & PostgreSQL server)

---

## Architecture

- **Frontend (`src/`):** Next.js App Router + React + TypeScript + Tailwind CSS + Recharts + Lucide Icons + `xlsx` + `jspdf` / `jspdf-autotable`
- **Hot Axle Backend (`backend/`):** Node.js + Express + Socket.IO + `node-cron` + PostgreSQL (`pg`) + JWT RBAC (`admin` | `operator` | `viewer`)

---

## Hot Axle Backend Setup (`backend/`)

### 1. Prerequisites
- Node.js 18+
- PostgreSQL 14+ (or Supabase PostgreSQL connection string)

### 2. Configure Environment
```bash
cd backend
cp .env.example .env
```
Edit `backend/.env` with your PostgreSQL `DATABASE_URL` and `JWT_SECRET`.

### 3. Install Dependencies, Run Migrations & Seed
```bash
cd backend
npm install
npm run migrate
npm run seed
```

The seed script populates:
- **3 RBAC Users** (password: `SmartCoach@123`):
  - `admin@indianrailways.gov.in` (`admin`, all divisions)
  - `operator.delhi@indianrailways.gov.in` (`operator`, `Delhi` division)
  - `viewer.wr@indianrailways.gov.in` (`viewer`, `Mumbai Central` division)
- **6 Indian Railway Coaches** (`SCBB-NP-26-003`, `HA-NR-26-014`, `HA-NR-26-019`, `HA-WR-26-007`, `HA-WR-26-011`, `Raspberry4_1`)
- **24 Hours of 15-Minute Telemetry** (576 rows) with `Good`, `Warning`, and `Critical` examples
- **3 Active Alerts**

### 4. Start the Backend Server
```bash
cd backend
npm run dev
```
Server runs on `http://localhost:5000`.

---

## Frontend Setup

In the repository root:
```bash
npm install
npm run dev
```
Open:
- `http://localhost:3000` — Brake Binding / Pneumatic Monitor
- `http://localhost:3000/hot-axle` — Hot Axle Monitoring

> **Demo Mode & Live Mode:** `/hot-axle` works immediately in **Demo Telemetry** mode without a database. Click **Backend Login** in the header (or set `NEXT_PUBLIC_HOT_AXLE_API_URL=http://localhost:5000`) to connect to your live Express + PostgreSQL backend with JWT authentication.

---

## Simulate Live IoT Packets (`POST /api/hot-axle/receive-data`)

```bash
curl -X POST http://localhost:5000/api/hot-axle/receive-data \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "SCBB-NP-26-003",
    "train_no": "12301",
    "coach_no": "226965",
    "coach_type": "LWSCZ - AC",
    "owning_rly": "NR",
    "a11_temp": 44.2,
    "a12_temp": 43.9,
    "a21_temp": 86.5,
    "a22_temp": 68.0,
    "a31_temp": 41.3,
    "a32_temp": 42.0,
    "a41_temp": 43.1,
    "a42_temp": 42.8,
    "battery_percentage": 72,
    "signal_strength": 88
  }'
```

### Thresholds & Alerting Rules
- **Good:** `temp <= 60°C`
- **Warning:** `60°C < temp <= 80°C`
- **Critical:** `temp > 80°C`
- **Sensor Fault Guard:** Spikes `> 150°C` are ignored by the alert engine; negative/null readings are clamped to `0.0°C` in the UI.
- **Dedup & Re-arm:** 30-minute cooldown per `device_id + severity`; resets after 3 consecutive `Good` readings.
