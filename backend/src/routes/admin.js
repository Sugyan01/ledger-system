const express = require("express");
const pool = require("../db/pool");

const router = express.Router();

const fs = require("fs");
const path = require("path");
const { runBackup } = require("../services/backupService");



// Small helper: safe CSV cell
function csvCell(v) {
  if (v === null || v === undefined) return "";
  const s = String(v).replace(/"/g, '""');
  return `"${s}"`;
}

/**
 * GET /api/admin/export-transactions?from=YYYY-MM-DD&to=YYYY-MM-DD
 * Exports ALL transactions as CSV (void included).
 * Tip: pass dates to export a range. If not provided -> exports all.
 */
router.get("/export-transactions", async (req, res) => {
  const from = (req.query.from || "").trim(); // YYYY-MM-DD
  const to = (req.query.to || "").trim();     // YYYY-MM-DD

  try {
    const params = [];
    const where = [];

    // Always allow exporting voided too (audit). If you want exclude void, we can add a flag later.
    // where.push("t.is_void = FALSE");

    if (from) {
      params.push(from);
      where.push(`t.created_at::date >= $${params.length}::date`);
    }
    if (to) {
      params.push(to);
      where.push(`t.created_at::date <= $${params.length}::date`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const result = await pool.query(
      `
      SELECT
        t.id,
        t.created_at,
        t.type,
        t.service_type,
        t.total_amount,
        t.notes,
        t.is_void,
        t.customer_id,
        c.name AS customer_name,
        t.dealer_id,
        d.name AS dealer_name
      FROM transactions t
      LEFT JOIN customers c ON c.id = t.customer_id
      LEFT JOIN dealers d ON d.id = t.dealer_id
      ${whereSql}
      ORDER BY t.created_at ASC, t.id ASC;
      `,
      params
    );

    let csv =
      "id,created_at,scope,counterparty,type,service_type,total_amount,notes,is_void\n";

    for (const r of result.rows) {
      const scope = r.customer_id ? "CUSTOMER" : r.dealer_id ? "DEALER" : "—";
      const counterparty = r.customer_id
        ? r.customer_name || `Customer#${r.customer_id}`
        : r.dealer_id
          ? r.dealer_name || `Dealer#${r.dealer_id}`
          : "—";

      csv += [
        r.id,
        csvCell(new Date(r.created_at).toLocaleString()),
        csvCell(scope),
        csvCell(counterparty),
        csvCell(r.type),
        csvCell(r.service_type || ""),
        Number(r.total_amount || 0),
        csvCell(r.notes || ""),
        r.is_void ? "TRUE" : "FALSE",
      ].join(",") + "\n";
    }

    const filename =
      from || to
        ? `transactions_${from || "start"}_to_${to || "end"}.csv`
        : `transactions_all.csv`;

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
    res.send(csv);
  } catch (err) {
    console.error("Export all transactions failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});



/**
 * POST /api/admin/backup-now
 * Runs pg_dump and returns saved file path.
 */
router.post("/backup-now", async (req, res) => {
  try {
    const out = await runBackup();
    res.json({ ok: true, ...out });
  } catch (err) {
    console.error("backup-now failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * GET /api/admin/backups
 * Lists backup files in BACKUP_DIR
 */
router.get("/backups", async (req, res) => {
  try {
    const BACKUP_DIR =
      process.env.BACKUP_DIR || path.join(process.cwd(), "backups");

    if (!fs.existsSync(BACKUP_DIR)) {
      return res.json({ ok: true, files: [] });
    }

    const files = fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith(".backup"))
      .map((f) => {
        const full = path.join(BACKUP_DIR, f);
        const st = fs.statSync(full);
        return {
          name: f,
          size: st.size,
          created_at: st.birthtime,
        };
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    res.json({ ok: true, files });
  } catch (err) {
    console.error("list backups failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


module.exports = router;