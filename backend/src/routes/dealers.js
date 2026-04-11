const express = require("express");
const pool = require("../db/pool");

const router = express.Router();

/**
 * GET /api/dealers?search=
 */
router.get("/", async (req, res) => {
  const search = (req.query.search || "").trim();
  const includeInactive = String(req.query.include_inactive || "") === "1";
  const includeBalance = String(req.query.include_balance || "") === "1"; 

  try {
  let sql = `
  SELECT id, name, phone, address, is_active, created_at
  FROM dealers
`;

const search = (req.query.search || "").trim();
const includeInactive = String(req.query.include_inactive || "") === "1";

const params = [];
const where = [];

if (!includeInactive) where.push(`is_active = TRUE`);

if (search) {
  params.push(`%${search}%`);
  where.push(`(name ILIKE $${params.length} OR phone ILIKE $${params.length})`);
}

if (includeBalance) {
  sql = `
    WITH bal AS (
      SELECT
        dealer_id,
        COALESCE(SUM(CASE WHEN type = 'PURCHASE' THEN total_amount ELSE 0 END), 0)
        - COALESCE(SUM(CASE WHEN type = 'PAYMENT' THEN total_amount ELSE 0 END), 0)
        AS closing_balance
      FROM transactions
      WHERE dealer_id IS NOT NULL
        AND is_void = FALSE
      GROUP BY dealer_id
    )
    SELECT
      d.id, d.name, d.phone, d.address, d.is_active, d.created_at,
      COALESCE(bal.closing_balance, 0) AS closing_balance
    FROM dealers d
    LEFT JOIN bal ON bal.dealer_id = d.id
  `;
}

const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

const finalSql = `
  ${sql}
  ${whereSql}
  ORDER BY name ASC;
`;

const result = await pool.query(finalSql, params);

res.json({ ok: true, dealers: result.rows });
  } catch (err) {
    console.error("GET /api/dealers failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * POST /api/dealers
 * Body: { name, phone?, address? }
 */
router.post("/", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const phone = req.body.phone ? String(req.body.phone).trim() : null;
  const address = req.body.address ? String(req.body.address).trim() : null;

  if (!name) return res.status(400).json({ ok: false, error: "name is required" });

  try {
    const result = await pool.query(
      `
      INSERT INTO dealers (name, phone, address, is_active)
      VALUES ($1, $2, $3, TRUE)
      RETURNING id, name, phone, address, is_active, created_at;
      `,
      [name, phone, address]
    );

    res.status(201).json({ ok: true, dealer: result.rows[0] });
  } catch (err) {
    console.error("POST /api/dealers failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;