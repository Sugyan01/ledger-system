const express = require("express");
const pool = require("../db/pool");

const router = express.Router();

/**
 * GET /api/customers?search=
 * - If no search, returns latest customers (limit 50)
 * - If search exists, searches name/phone (case-insensitive)
 */
router.get("/", async (req, res) => {
  const includeBalance = String(req.query.include_balance || "") === "1";
  const search = (req.query.search || "").trim();

  try {

 // ===== WITH BALANCE =====
    if (includeBalance) {
      let sql = `
        WITH bal AS (
          SELECT
            customer_id,
            COALESCE(SUM(CASE WHEN type IN ('SALE','SERVICE') THEN total_amount ELSE 0 END), 0)
            - COALESCE(SUM(CASE WHEN type = 'PAYMENT' THEN total_amount ELSE 0 END), 0)
            AS closing_balance
          FROM transactions
          WHERE customer_id IS NOT NULL
            AND is_void = FALSE
          GROUP BY customer_id
        )
        SELECT
          c.id,
          c.name,
          c.phone,
          c.address,
          c.created_at,
          COALESCE(bal.closing_balance, 0) AS closing_balance
        FROM customers c
        LEFT JOIN bal ON bal.customer_id = c.id
      `;

      const params = [];

      if (search) {
        params.push(`%${search}%`);
        sql += `
          WHERE c.name ILIKE $1
             OR c.phone ILIKE $1
        `;
      }

      sql += `
        ORDER BY c.name ASC
        LIMIT 50;
      `;

      const result = await pool.query(sql, params);

      return res.json({ ok: true, customers: result.rows });
    }
    
    if (!search) {
      const result = await pool.query(
        `
        SELECT id, name, phone, address, created_at
        FROM customers
        ORDER BY id DESC
        LIMIT 50;
        `
      );
      return res.json({ ok: true, customers: result.rows });
    }

    const result = await pool.query(
      `
      SELECT id, name, phone, address, created_at
      FROM customers
      WHERE name ILIKE $1
         OR phone ILIKE $1
      ORDER BY name ASC
      LIMIT 50;
      `,
      [`%${search}%`]
    );

    res.json({ ok: true, customers: result.rows });
  } catch (err) {
    console.error("GET /api/customers failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * GET /api/customers/:id
 * Returns a single customer
 */
router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    return res.status(400).json({ ok: false, error: "Invalid customer id" });
  }

  try {
    const result = await pool.query(
      `
      SELECT id, name, phone, address, created_at
      FROM customers
      WHERE id = $1;
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Customer not found" });
    }

    res.json({ ok: true, customer: result.rows[0] });
  } catch (err) {
    console.error("GET /api/customers/:id failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * GET /api/customers/:id/ledger
 * Generates ledger from transactions
 */
router.get("/:id/ledger", async (req, res) => {
  const customerId = Number(req.params.id);

  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "Invalid customer id" });
  }

  try {
    // 1️⃣ Get transactions ordered by date
    const txResult = await pool.query(
  `
  SELECT id, type, service_type, total_amount, created_at, notes
  FROM transactions
  WHERE customer_id = $1
  ORDER BY created_at ASC, id ASC;
  `,
  [customerId]
);

    const transactions = txResult.rows;

    let runningBalance = 0;

    const ledger = transactions.map((tx) => {
      let debit = 0;
      let credit = 0;

      if (tx.type === "SALE" || tx.type === "SERVICE") {
        debit = Number(tx.total_amount);
        runningBalance += debit;
      }

      if (tx.type === "PAYMENT") {
        credit = Number(tx.total_amount);
        runningBalance -= credit;
      }

      return {
        id: tx.id,
        date: tx.created_at,
        type: tx.type,
        description: tx.description,
        debit,
        credit,
        balance: runningBalance,
      };
    });

    res.json({
      ok: true,
      customer_id: customerId,
      ledger,
      closing_balance: runningBalance,
    });

  } catch (err) {
    console.error("Ledger fetch failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;