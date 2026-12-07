const express = require("express");
const {
  receiveData,
  getDashboardStatus,
  getHistory,
  getFilters,
  getRawData,
  getAlerts,
  acknowledgeAlert,
} = require("../controllers/hotAxleController");
const { authenticateJWT, authorizeRoles, verifyIotApiKey } = require("../middleware/auth");

const router = express.Router();

// IoT ingestion endpoint (optional API key + AWS SNS confirmationToken support)
router.post("/receive-data", verifyIotApiKey, receiveData);

// Authenticated dashboard & analytics endpoints
router.get("/dashboard-status", authenticateJWT, getDashboardStatus);
router.get("/history", authenticateJWT, getHistory);
router.get("/filters", authenticateJWT, getFilters);
router.get("/get-data", authenticateJWT, getRawData);
router.get("/alerts", authenticateJWT, getAlerts);
router.patch(
  "/alerts/:id/acknowledge",
  authenticateJWT,
  authorizeRoles("admin", "operator"),
  acknowledgeAlert
);

module.exports = router;
