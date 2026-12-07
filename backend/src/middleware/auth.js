const jwt = require("jsonwebtoken");

function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, message: "Authentication token required." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "dev-secret-change-me");
    req.user = payload;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Invalid or expired token." });
  }
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized." });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: requires one of [${allowedRoles.join(", ")}]`,
      });
    }
    return next();
  };
}

function verifyIotApiKey(req, res, next) {
  const configuredKey = process.env.IOT_API_KEY;
  if (!configuredKey) return next();

  const provided = req.headers["x-api-key"] || req.query.apiKey;
  if (provided !== configuredKey) {
    return res.status(403).json({ success: false, message: "Invalid IoT API key." });
  }
  return next();
}

module.exports = {
  authenticateJWT,
  authorizeRoles,
  verifyIotApiKey,
};
