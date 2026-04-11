const express = require("express");
const pool = require("../db/pool");

const router = express.Router();

/**
 * TEMP middleware (standard structure)
 * Later we will replace this with JWT + role checking.
 */
function requireAdmin(req, res, next) {
  // For now, allow everything (so you can keep developing).
  // Later: read JWT user role and enforce admin-only.
  return next();
}

/**
 * GET /api/items?search=
 * Returns active items (default), with optional search by name.
 * Used by UI: item picker + auto-fill current_price.
 */
router.get("/", async (req, res) => {
  const search = (req.query.search || "").trim();
  const all = String(req.query.all || "") === "1";

  try {
    const params = [];
    const where = [];

    // if not all, only active items
    if (!all) where.push("is_active = TRUE");

    if (search) {
      params.push(`%${search}%`);
      where.push(`(name ILIKE $${params.length} OR unit ILIKE $${params.length})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const result = await pool.query(
      `
      SELECT id, name, unit, current_price, is_active
      FROM items
      ${whereSql}
      ORDER BY is_active DESC, name ASC;
      `,
      params
    );

    res.json({ ok: true, items: result.rows });
  } catch (err) {
    console.error("GET /api/items failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * POST /api/items (admin)
 * Body:
 * {
 *   "name": "Cement",
 *   "unit": "bag",
 *   "current_price": 950
 * }
 */
router.post("/", requireAdmin, async (req, res) => {
  const name = String(req.body.name || "").trim();
  const unit = req.body.unit ? String(req.body.unit).trim() : null;
  const price =
    req.body.current_price === null || req.body.current_price === undefined
      ? null
      : Number(req.body.current_price);

  if (!name) {
    return res.status(400).json({ ok: false, error: "name is required" });
  }

  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    return res.status(400).json({ ok: false, error: "current_price must be a number >= 0 (or null)" });
  }

  try {
    const result = await pool.query(
      `
      INSERT INTO items (name, unit, current_price, is_active)
      VALUES ($1, $2, $3, TRUE)
      RETURNING id, name, unit, current_price, is_active;
      `,
      [name, unit, price]
    );

    res.status(201).json({ ok: true, item: result.rows[0] });
  } catch (err) {
    console.error("POST /api/items failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * PATCH /api/items/:id/price (admin)
 * Body:
 * { "current_price": 1000 }
 */
router.patch("/:id/price", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const price = Number(req.body.current_price);

  if (!Number.isFinite(id)) {
    return res.status(400).json({ ok: false, error: "Invalid item id" });
  }
  if (!Number.isFinite(price) || price < 0) {
    return res.status(400).json({ ok: false, error: "current_price must be a number >= 0" });
  }

  try {
    const result = await pool.query(
      `
      UPDATE items
      SET current_price = $1
      WHERE id = $2
      RETURNING id, name, unit, current_price, is_active;
      `,
      [price, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Item not found" });
    }

    res.json({ ok: true, item: result.rows[0] });
  } catch (err) {
    console.error("PATCH /api/items/:id/price failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * PATCH /api/items/:id/toggle-active (admin)
 * Flips is_active true/false
 */
router.patch("/:id/toggle-active", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isFinite(id)) {
    return res.status(400).json({ ok: false, error: "Invalid item id" });
  }

  try {
    const result = await pool.query(
      `
      UPDATE items
      SET is_active = NOT is_active
      WHERE id = $1
      RETURNING id, name, unit, current_price, is_active;
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Item not found" });
    }

    res.json({ ok: true, item: result.rows[0] });
  } catch (err) {
    console.error("PATCH /api/items/:id/toggle-active failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;