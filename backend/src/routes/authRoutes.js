const express = require("express");
const { login, me } = require("../controllers/authController");
const { authenticateJWT } = require("../middleware/auth");

const router = express.Router();

router.post("/login", login);
router.get("/me", authenticateJWT, me);

module.exports = router;
