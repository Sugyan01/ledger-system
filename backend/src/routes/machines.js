const express = require("express");
const pool = require("../db/pool");

const router = express.Router();

/**
 * GET /api/machines/:machineType/ledger
 * machineType = TRACTOR or JCB
 *
 * Returns all SERVICE transactions for that machine,
 * optionally filter by customer_id
 *
 * Example:
 * /api/machines/TRACTOR/ledger
 * /api/machines/JCB/ledger?customer_id=1
 */
router.get("/:machineType/ledger", async (req, res) => {
  const machineType = String(req.params.machineType || "").trim().toUpperCase();
  const customerId = req.query.customer_id ? Number(req.query.customer_id) : null;

  if (!["TRACTOR", "JCB"].includes(machineType)) {
    return res.status(400).json({ ok: false, error: "machineType must be TRACTOR or JCB" });
  }

  if (req.query.customer_id && !Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "customer_id must be a number" });
  }

  try {
    const params = [machineType];
    let filterSql = "";

    if (customerId) {
      params.push(customerId);
      filterSql = " AND t.customer_id = $2 ";
    }

    const result = await pool.query(
      `
      SELECT
        t.id,
        t.created_at,
        t.customer_id,
        c.name AS customer_name,
        t.service_type,
        t.total_amount,
        t.notes
      FROM transactions t
      LEFT JOIN customers c ON c.id = t.customer_id
      WHERE t.type = 'SERVICE'
        AND t.service_type = $1
        ${filterSql}
      ORDER BY t.created_at ASC, t.id ASC;
      `,
      params
    );

    res.json({
      ok: true,
      machine: machineType,
      ledger: result.rows,
    });
  } catch (err) {
    console.error("GET /api/machines/:machineType/ledger failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;