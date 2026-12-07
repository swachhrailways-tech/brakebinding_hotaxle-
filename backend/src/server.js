require("dotenv").config();
const http = require("http");
const express = require("express");
const cors = require("cors");
const cron = require("node-cron");
const { Server } = require("socket.io");
const db = require("./db");
const authRoutes = require("./routes/authRoutes");
const hotAxleRoutes = require("./routes/hotAxleRoutes");

const app = express();
const server = http.createServer(app);

const corsOrigin = process.env.CORS_ORIGIN || "*";
const io = new Server(server, {
  cors: {
    origin: corsOrigin === "*" ? "*" : corsOrigin.split(","),
    methods: ["GET", "POST", "PATCH"],
  },
});

app.set("io", io);

app.use(
  cors({
    origin: corsOrigin === "*" ? "*" : corsOrigin.split(","),
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/health", async (_req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({ ok: true, service: "hot-axle-backend", timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/hot-axle", hotAxleRoutes);

io.on("connection", (socket) => {
  socket.emit("hot-axle:connected", { message: "Connected to Hot Axle live stream" });
});

// Background worker: every 15 minutes log active unacknowledged alerts summary
cron.schedule("*/15 * * * *", async () => {
  try {
    const res = await db.query(
      "SELECT COUNT(*)::int AS active_count FROM hot_axle_alerts WHERE acknowledged = FALSE"
    );
    const count = res.rows[0]?.active_count ?? 0;
    if (count > 0) {
      io.emit("hot-axle:heartbeat", { activeAlerts: count, timestamp: new Date().toISOString() });
    }
  } catch (err) {
    console.error("Cron heartbeat check failed:", err.message);
  }
});

const PORT = Number(process.env.PORT || 5000);
server.listen(PORT, () => {
  console.log(`Hot Axle Monitoring Backend listening on http://localhost:${PORT}`);
});
