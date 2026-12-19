
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();

const isProduction = process.env.NODE_ENV === "production";

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

// OWNER LOGIN
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const ownerUsername = process.env.OWNER_USERNAME || "owner";
    const passwordHash = process.env.OWNER_PASSWORD_HASH;
    const jwtSecret = process.env.JWT_SECRET;

    if (!passwordHash || !jwtSecret) {
      return res.status(500).json({
        ok: false,
        error: "Authentication is not configured on the server.",
      });
    }

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      username.trim() !== ownerUsername
    ) {
      return res.status(401).json({
        ok: false,
        error: "Invalid username or password.",
      });
    }

    const passwordMatches = await bcrypt.compare(password, passwordHash);

    if (!passwordMatches) {
      return res.status(401).json({
        ok: false,
        error: "Invalid username or password.",
      });
    }

    const token = jwt.sign(
      { username: ownerUsername },
      jwtSecret,
      { expiresIn: "7d" }
    );

    res.cookie("owner_session", token, cookieOptions);

    return res.json({
      ok: true,
      user: { username: ownerUsername },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      ok: false,
      error: "Unable to log in.",
    });
  }
});

// CHECK CURRENT SESSION
router.get("/me", requireAuth, (req, res) => {
  res.json({
    ok: true,
    user: req.user,
  });
});

// LOGOUT
router.post("/logout", (req, res) => {
  res.clearCookie("owner_session", {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/",
  });

  res.json({
    ok: true,
    message: "Logged out successfully.",
  });
});

module.exports = router;
