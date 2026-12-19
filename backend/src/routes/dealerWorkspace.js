const express = require("express");
const requireAuth = require("../middleware/requireAuth");
const pool = require("../db/pool");
const bcrypt = require("bcryptjs");
const router = express.Router();
router.use(requireAuth);


function ledgerRowDescription(tx) {
  if (tx.type === "PURCHASE") return tx.notes || "Purchase";
  if (tx.type === "PAYMENT") return tx.notes || "Payment to dealer";
  return tx.notes || tx.type;
}

function computeRunning(rows) {
  let balance = 0;
  const out = [];

  for (const r of rows) {
    const debit = r.type === "PURCHASE" ? Number(r.total_amount || 0) : 0;
    const credit = r.type === "PAYMENT" ? Number(r.total_amount || 0) : 0;
    balance = balance + debit - credit;

    out.push({
      id: r.id,
      type: r.type,
      created_at: r.created_at,
      description: ledgerRowDescription(r),
      debit,
      credit,
      balance,
    });
  }

  return { ledger: out, closing_balance: balance };
}

// ✅ helper used by GET + POST responses
async function buildDealerWorkspace(dealerId) {
  const dealerRes = await pool.query(
    `SELECT id, name, phone, address, is_active, created_at FROM dealers WHERE id=$1`,
    [dealerId]
  );

  if (dealerRes.rows.length === 0) {
    const err = new Error("Dealer not found");
    err.status = 404;
    throw err;
  }

  const txRes = await pool.query(
    `
    SELECT id, type, dealer_id, total_amount, created_at, notes
    FROM transactions
    WHERE dealer_id = $1
      AND type IN ('PURCHASE','PAYMENT')
       AND is_void = FALSE
    ORDER BY created_at ASC, id ASC;
    `,
    [dealerId]
  );

  const computed = computeRunning(txRes.rows);

  return {
    dealer: dealerRes.rows[0],
    ledger: computed.ledger,
    closing_balance: computed.closing_balance,
  };
}

/**
 * GET /api/dealer-workspace/dealer/:dealerId
 */
router.get("/dealer/:dealerId", async (req, res) => {
  const dealerId = Number(req.params.dealerId);
  if (!Number.isFinite(dealerId)) {
    return res.status(400).json({ ok: false, error: "Invalid dealer id" });
  }

  try {
    const workspace = await buildDealerWorkspace(dealerId);
    res.json({ ok: true, workspace });
  } catch (err) {
    console.error("GET dealer workspace failed:", err);
    res.status(err.status || 500).json({ ok: false, error: err.message });
  }
});

/**
 * POST /api/dealer-workspace/dealer/:dealerId/payment-and-refresh
 * Body: { amount, notes? }
 */
router.post("/dealer/:dealerId/payment-and-refresh", async (req, res) => {
  const dealerId = Number(req.params.dealerId);
  const amount = Number(req.body.amount);
  const notes = req.body.notes ? String(req.body.notes).trim() : null;

  if (!Number.isFinite(dealerId)) {
    return res.status(400).json({ ok: false, error: "Invalid dealer id" });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ ok: false, error: "amount must be > 0" });
  }

  try {

    await pool.query(`UPDATE dealers SET is_active = TRUE WHERE id = $1;`, [dealerId]);
    await pool.query(
      `
      INSERT INTO transactions (type, dealer_id, total_amount, notes)
      VALUES ('PAYMENT', $1, $2, $3);
      `,
      [dealerId, amount, notes]
    );

    const workspace = await buildDealerWorkspace(dealerId);
    res.json({ ok: true, workspace });
  } catch (err) {
    console.error("POST dealer payment failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * POST /api/dealer-workspace/dealer/:dealerId/purchase-and-refresh
 * Body: { amount, notes? }
 */
router.post("/dealer/:dealerId/purchase-and-refresh", async (req, res) => {
  const dealerId = Number(req.params.dealerId);
  const amount = Number(req.body.amount);
  const notes = req.body.notes ? String(req.body.notes).trim() : null;

  if (!Number.isFinite(dealerId)) {
    return res.status(400).json({ ok: false, error: "Invalid dealer id" });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ ok: false, error: "amount must be > 0" });
  }

  try {
    await pool.query(`UPDATE dealers SET is_active = TRUE WHERE id = $1;`, [dealerId]);
    await pool.query(
      `
      INSERT INTO transactions (type, dealer_id, total_amount, notes)
      VALUES ('PURCHASE', $1, $2, $3);
      `,
      [dealerId, amount, notes]
    );

    const workspace = await buildDealerWorkspace(dealerId);
    res.json({ ok: true, workspace });
  } catch (err) {
    console.error("POST dealer purchase failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * PATCH /api/dealer-workspace/dealer/:dealerId/transactions/:txId
 * Edit dealer transaction
 *
 * Body:
 * { total_amount, notes?, created_at? }
 */
router.patch("/dealer/:dealerId/transactions/:txId", async (req, res) => {
  const dealerId = Number(req.params.dealerId);
  const txId = Number(req.params.txId);

  const amount =
    req.body.total_amount !== undefined ? Number(req.body.total_amount) : undefined;
  const notes =
    req.body.notes !== undefined ? String(req.body.notes).trim() : undefined;
  const date =
    req.body.created_at ? new Date(req.body.created_at) : null;

  if (!Number.isFinite(dealerId) || !Number.isFinite(txId)) {
    return res.status(400).json({ ok: false, error: "Invalid ids" });
  }

  if (amount !== undefined) {
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ ok: false, error: "total_amount must be > 0" });
    }
  }

  try {
    // Ensure transaction belongs to dealer and is not void
    const existing = await pool.query(
      `
      SELECT id, type, is_void
      FROM transactions
      WHERE id = $1 AND dealer_id = $2;
      `,
      [txId, dealerId]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Transaction not found" });
    }
    if (existing.rows[0].is_void) {
      return res.status(400).json({ ok: false, error: "Cannot edit a voided transaction" });
    }

    const type = existing.rows[0].type;
    if (!["PURCHASE", "PAYMENT"].includes(type)) {
      return res.status(400).json({ ok: false, error: `Editing not allowed for type: ${type}` });
    }

    await pool.query(
      `
      UPDATE transactions
      SET
        total_amount = COALESCE($1, total_amount),
        notes = COALESCE($2, notes),
        created_at = COALESCE($3, created_at),
        updated_at = NOW()
      WHERE id = $4 AND dealer_id = $5 AND is_void = FALSE;
      `,
      [
        amount === undefined ? null : amount,
        notes === undefined ? null : notes,
        date,
        txId,
        dealerId,
      ]
    );

    const workspace = await buildDealerWorkspace(dealerId);
    return res.json({ ok: true, workspace });
  } catch (err) {
    console.error("PATCH dealer transaction failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


/**
 * POST /api/dealer-workspace/dealer/:dealerId/transactions/:txId/void
 * Void transaction (soft delete)
 *
 * Body: { reason }
 */
router.post("/dealer/:dealerId/transactions/:txId/void", async (req, res) => {
  const dealerId = Number(req.params.dealerId);
  const txId = Number(req.params.txId);
  const reason = String(req.body.reason || "").trim();

  if (!Number.isFinite(dealerId) || !Number.isFinite(txId)) {
    return res.status(400).json({ ok: false, error: "Invalid ids" });
  }
  if (!reason) {
    return res.status(400).json({ ok: false, error: "reason is required" });
  }

  try {
    const existing = await pool.query(
      `
      SELECT id, is_void
      FROM transactions
      WHERE id = $1 AND dealer_id = $2;
      `,
      [txId, dealerId]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Transaction not found" });
    }
    if (existing.rows[0].is_void) {
      return res.status(400).json({ ok: false, error: "Already voided" });
    }

    await pool.query(
      `
      UPDATE transactions
      SET
        is_void = TRUE,
        void_reason = $1,
        voided_at = NOW(),
        updated_at = NOW()
      WHERE id = $2 AND dealer_id = $3;
      `,
      [reason, txId, dealerId]
    );

    const workspace = await buildDealerWorkspace(dealerId);
    return res.json({ ok: true, workspace });
  } catch (err) {
    console.error("VOID dealer transaction failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * GET /api/dealer-workspace/dealer/:dealerId/export
 * Export dealer ledger as CSV
 */
router.get("/dealer/:dealerId/export", async (req, res) => {
  const dealerId = Number(req.params.dealerId);

  if (!Number.isFinite(dealerId)) {
    return res.status(400).json({ ok: false, error: "Invalid dealer id" });
  }

  try {
    const txRes = await pool.query(
      `
      SELECT id, type, total_amount, created_at, notes
      FROM transactions
      WHERE dealer_id = $1
        AND type IN ('PURCHASE','PAYMENT')
        AND is_void = FALSE
      ORDER BY created_at ASC, id ASC;
      `,
      [dealerId]
    );

    let balance = 0;
    let csv = "Date,Type,Description,Debit,Credit,Balance\n";

    txRes.rows.forEach((r) => {
      const debit =
        r.type === "PURCHASE"
          ? Number(r.total_amount || 0)
          : 0;

      const credit =
        r.type === "PAYMENT"
          ? Number(r.total_amount || 0)
          : 0;

      balance = balance + debit - credit;

      csv += `"${new Date(r.created_at).toLocaleString()}","${r.type}","${r.notes || ""}",${debit},${credit},${balance}\n`;
    });

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=dealer_${dealerId}_ledger.csv`
    );

    res.send(csv);
  } catch (err) {
    console.error("Export dealer ledger failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


/**
 * POST /api/dealer-workspace/dealer/:dealerId/delete-ledger
 * Body: { password, reason? }
 * Action: void ALL non-void dealer transactions (audit-safe delete)
 */
router.post("/dealer/:dealerId/delete-ledger", async (req, res) => {
  const dealerId = Number(req.params.dealerId);
  const password = String(req.body.password || "");
  const reason = req.body.reason ? String(req.body.reason).trim() : "Ledger deleted";

  if (!Number.isFinite(dealerId)) {
    return res.status(400).json({ ok: false, error: "Invalid dealer id" });
  }

const passwordHash = process.env.OWNER_PASSWORD_HASH;

if (!passwordHash) {
  return res.status(500).json({
    ok: false,
    error: "Owner authentication is not configured.",
  });
}

const passwordMatches = await bcrypt.compare(password, passwordHash);

if (!passwordMatches) {
  return res.status(401).json({
    ok: false,
    error: "Incorrect owner password.",
  });
}

  try {
   await pool.query("BEGIN");

await pool.query(
  `
  UPDATE transactions
  SET is_void = TRUE,
      notes = CASE
        WHEN notes IS NULL OR notes = '' THEN $2
        ELSE notes || ' | ' || $2
      END
  WHERE dealer_id = $1
    AND is_void = FALSE;
  `,
  [dealerId, `[VOID: ${reason}]`]
);

await pool.query(
  `UPDATE dealers SET is_active = FALSE WHERE id = $1;`,
  [dealerId]
);

await pool.query("COMMIT");

    res.json({ ok: true });
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error("delete dealer ledger failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


module.exports = router;