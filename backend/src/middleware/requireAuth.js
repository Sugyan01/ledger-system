
const jwt = require("jsonwebtoken");

function requireAuth(req, res, next) {
  const token = req.cookies?.owner_session;

  if (!token) {
    return res.status(401).json({
      ok: false,
      error: "Authentication required",
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({
      ok: false,
      error: "Authentication is not configured",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = {
      username: decoded.username,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      ok: false,
      error: "Session expired or invalid. Please log in again.",
    });
  }
}

module.exports = requireAuth;