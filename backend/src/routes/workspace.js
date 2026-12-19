const express = require("express");
const requireAuth = require("../middleware/requireAuth");
const pool = require("../db/pool");
const bcrypt = require("bcryptjs");
const router = express.Router();
router.use(requireAuth);

/**
 * Helper: build customer ledger from transactions (generated, no ledger table)
 */
function buildCustomerLedger(rows) {
  let runningBalance = 0;

  return rows.map((tx) => {
    const amount = Number(tx.total_amount || 0);
    let debit = 0;
    let credit = 0;

    if (tx.type === "SALE" || tx.type === "SERVICE") {
      debit = amount;
      runningBalance += debit;
    } else if (tx.type === "PAYMENT") {
      credit = amount;
      runningBalance -= credit;
    }

    const description =
      tx.type === "SERVICE"
        ? `${tx.service_type || "SERVICE"}${tx.notes ? " - " + tx.notes : ""}`
        : tx.notes || "";

    return {
      id: tx.id,
      created_at: tx.created_at,
      type: tx.type,
      service_type: tx.service_type,
      description,
      debit,
      credit,
      balance: runningBalance,
    };
  });
}/**
 * GET /api/workspace/customer/:customerId/export
 * Export customer ledger as CSV
 */
router.get("/customer/:customerId/export", async (req, res) => {
  const customerId = Number(req.params.customerId);

  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "Invalid customer id" });
  }

  try {
    // 1) Fetch transactions (non-void)
    const txRes = await pool.query(
      `
      SELECT id, type, total_amount, created_at, notes
      FROM transactions
      WHERE customer_id = $1
        AND is_void = FALSE
      ORDER BY created_at ASC, id ASC;
      `,
      [customerId]
    );

    let balance = 0;
    let csv = "Date,Type,Description,Debit,Credit,Balance\n";

    txRes.rows.forEach((r) => {
      const debit =
        r.type === "SALE" || r.type === "SERVICE"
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
      `attachment; filename=customer_${customerId}_ledger.csv`
    );

    res.send(csv);
  } catch (err) {
    console.error("Export customer ledger failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});
/**
 * GET /api/workspace/customer/:id
 * Returns everything needed for "Customer Workspace" screen:
 * - customer
 * - ledger (generated from transactions)
 * - closing balance
 * - items (for sale entry + auto price fill)
 *
 * Optional query:
 * - item_search=...
 */
router.get("/customer/:id", async (req, res) => {
  const customerId = Number(req.params.id);
  const itemSearch = (req.query.item_search || "").trim();

  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "Invalid customer id" });
  }

  try {
    // 1) Customer info
    const customerResult = await pool.query(
      `
      SELECT id, name, phone, address, is_active, created_at
      FROM customers
      WHERE id = $1;
      `,
      [customerId]
    );

    if (customerResult.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Customer not found" });
    }

    const customer = customerResult.rows[0];

    // 2) Customer transactions -> ledger
    const txResult = await pool.query(
      `
      SELECT id, type, service_type, total_amount, created_at, notes
      FROM transactions
      WHERE customer_id = $1
      AND is_void = FALSE
      ORDER BY created_at ASC, id ASC;
      `,
      [customerId]
    );

    const ledger = buildCustomerLedger(txResult.rows);
    const closing_balance = ledger.length ? ledger[ledger.length - 1].balance : 0;

    // 3) Items list (active only)
    // You can limit this later if items get huge
    let itemsQuery = `
      SELECT id, name, unit, current_price
      FROM items
      WHERE is_active = TRUE
    `;
    const params = [];

    if (itemSearch) {
      itemsQuery += ` AND name ILIKE $1 `;
      params.push(`%${itemSearch}%`);
    }

    itemsQuery += ` ORDER BY name ASC; `;

    const itemsResult = await pool.query(itemsQuery, params);

    res.json({
      ok: true,
      workspace: {
        customer,
        ledger,
        closing_balance,
        items: itemsResult.rows,
      },
    });
  } catch (err) {
    console.error("GET /api/workspace/customer/:id failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


/**
 * POST /api/workspace/customer
 * Instant create customer (one-screen workflow)
 *
 * Body:
 * {
 *   "name": "Hari",
 *   "phone": "9800000000",
 *   "address": "Kathmandu"
 * }
 *
 * Behavior:
 * - If phone exists (and not empty) -> return existing customer
 * - Else create new -> return created customer
 */
router.post("/customer", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const phoneRaw = req.body.phone ? String(req.body.phone).trim() : "";
  const address = req.body.address ? String(req.body.address).trim() : null;

  if (!name) {
    return res.status(400).json({ ok: false, error: "name is required" });
  }

  // Normalize phone: keep digits and plus only (simple, practical)
  const phone = phoneRaw ? phoneRaw.replace(/[^\d+]/g, "") : "";

  try {
    // If phone exists, try to find existing customer first
    if (phone) {
      const existing = await pool.query(
        `
        SELECT id, name, phone, address, is_active, created_at
        FROM customers
        WHERE phone = $1
        LIMIT 1;
        `,
        [phone]
      );

      if (existing.rows.length > 0) {
        return res.status(200).json({
          ok: true,
          created: false,
          customer: existing.rows[0],
        });
      }
    }

    // Create new customer
    const created = await pool.query(
      `
      INSERT INTO customers (name, phone, address, is_active, created_at)
      VALUES ($1, $2, $3, TRUE, NOW())
      RETURNING id, name, phone, address, is_active, created_at;
      `,
      [name, phone || null, address]
    );

    return res.status(201).json({
      ok: true,
      created: true,
      customer: created.rows[0],
    });
  } catch (err) {
    // If you added the unique index, duplicates will throw an error here.
    // We handle it nicely.
    if (err.code === "23505") {
      // unique_violation
      const existing = await pool.query(
        `
        SELECT id, name, phone, address, is_active, created_at
        FROM customers
        WHERE phone = $1
        LIMIT 1;
        `,
        [phone]
      );

      if (existing.rows.length > 0) {
        return res.status(200).json({
          ok: true,
          created: false,
          customer: existing.rows[0],
        });
      }
    }

    console.error("POST /api/workspace/customer failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


/**
 * POST /api/workspace/customer/:id/payment-and-refresh
 *
 * Body:
 * {
 *   "amount": 500,
 *   "notes": "Cash received"
 * }
 *
 * Inserts PAYMENT and returns updated workspace in one response.
 */
router.post("/customer/:id/payment-and-refresh", async (req, res) => {
  const customerId = Number(req.params.id);
  const amount = Number(req.body.amount);
  const notes = req.body.notes ? String(req.body.notes).trim() : null;

  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "Invalid customer id" });
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ ok: false, error: "amount must be > 0" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(`UPDATE customers SET is_active = TRUE WHERE id = $1;`, [customerId]);

    // 1️⃣ Insert PAYMENT
    await client.query(
      `
      INSERT INTO transactions (type, customer_id, total_amount, created_at, notes)
      VALUES ('PAYMENT', $1, $2, NOW(), $3);
      `,
      [customerId, amount, notes]
    );

    // 2️⃣ Reload customer
    const customerResult = await client.query(
      `
      SELECT id, name, phone, address, is_active, created_at
      FROM customers
      WHERE id = $1;
      `,
      [customerId]
    );

    if (customerResult.rows.length === 0) {
      throw new Error("Customer not found");
    }

    const customer = customerResult.rows[0];

    // 3️⃣ Reload transactions
    const txResult = await client.query(
      `
      SELECT id, type, service_type, total_amount, created_at, notes
      FROM transactions
      WHERE customer_id = $1
      AND is_void = FALSE
      ORDER BY created_at ASC, id ASC;
      `,
      [customerId]
    );

    await client.query("COMMIT");

    // 4️⃣ Build ledger
    let running = 0;

    const ledger = txResult.rows.map((tx) => {
      const amount = Number(tx.total_amount || 0);
      let debit = 0;
      let credit = 0;

      if (tx.type === "SALE" || tx.type === "SERVICE") {
        debit = amount;
        running += debit;
      } else if (tx.type === "PAYMENT") {
        credit = amount;
        running -= credit;
      }

      return {
        id: tx.id,
        created_at: tx.created_at,
        type: tx.type,
        description: tx.notes || "",
        debit,
        credit,
        balance: running,
      };
    });
    // 5️⃣ Load active items for sale picker
const itemsResult = await client.query(
  `
  SELECT id, name, unit, current_price
  FROM items
  WHERE is_active = TRUE
  ORDER BY name ASC;
  `
);

   res.json({
  ok: true,
  workspace: {
    customer,
    ledger,
    closing_balance: running,
    items: itemsResult.rows,
  },
});

  } catch (err) {
    await client.query("ROLLBACK");
    console.error("payment-and-refresh failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});


/**
 * POST /api/workspace/customer/:id/service-and-refresh
 * Body:
 * {
 *   "service_type": "TRACTOR" | "JCB",
 *   "amount": 1500,
 *   "notes": "Sand delivery"
 * }
 */
router.post("/customer/:id/service-and-refresh", async (req, res) => {
  const customerId = Number(req.params.id);
  const amount = Number(req.body.amount);
  const notes = req.body.notes ? String(req.body.notes).trim() : null;
  const serviceType = String(req.body.service_type || "").trim().toUpperCase();

  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "Invalid customer id" });
  }
  if (!["TRACTOR", "JCB"].includes(serviceType)) {
    return res.status(400).json({ ok: false, error: "service_type must be TRACTOR or JCB" });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ ok: false, error: "amount must be > 0" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(`UPDATE customers SET is_active = TRUE WHERE id = $1;`, [customerId]);

    // Insert SERVICE
    await client.query(
      `
      INSERT INTO transactions (type, customer_id, service_type, total_amount, created_at, notes)
      VALUES ('SERVICE', $1, $2, $3, NOW(), $4);
      `,
      [customerId, serviceType, amount, notes]
    );

    // Reload customer
    const customerResult = await client.query(
      `
      SELECT id, name, phone, address, is_active, created_at
      FROM customers
      WHERE id = $1;
      `,
      [customerId]
    );
    if (customerResult.rows.length === 0) throw new Error("Customer not found");
    const customer = customerResult.rows[0];

    // Reload transactions
    const txResult = await client.query(
      `
      SELECT id, type, service_type, total_amount, created_at, notes
      FROM transactions
      WHERE customer_id = $1
      ORDER BY created_at ASC, id ASC;
      `,
      [customerId]
    );

    await client.query("COMMIT");

    // Build ledger (same logic)
    let running = 0;
    const ledger = txResult.rows.map((tx) => {
      const a = Number(tx.total_amount || 0);
      let debit = 0;
      let credit = 0;

      if (tx.type === "SALE" || tx.type === "SERVICE") {
        debit = a;
        running += debit;
      } else if (tx.type === "PAYMENT") {
        credit = a;
        running -= credit;
      }

      const description =
        tx.type === "SERVICE"
          ? `${tx.service_type || "SERVICE"}${tx.notes ? " - " + tx.notes : ""}`
          : tx.notes || "";

      return {
        id: tx.id,
        created_at: tx.created_at,
        type: tx.type,
        service_type: tx.service_type,
        description,
        debit,
        credit,
        balance: running,
      };
    });

    res.json({
      ok: true,
      workspace: {
        customer,
        ledger,
        closing_balance: running,
      },
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("service-and-refresh failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});


/**
 * POST /api/workspace/customer/:id/sale-and-refresh
 *
 * Body:
 * {
 *   "notes": "Cement + Rod",
 *   "items": [
 *     { "item_id": 1, "quantity": 2, "price": 900 },
 *     { "item_id": 2, "quantity": 1, "price": 1200 }
 *   ]
 * }
 */
router.post("/customer/:id/sale-and-refresh", async (req, res) => {
  const customerId = Number(req.params.id);
  const { notes, items } = req.body;

  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "Invalid customer id" });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ ok: false, error: "items must not be empty" });
  }

  const cleaned = items.map((it, idx) => {
    const itemId = Number(it.item_id);
    const qty = Number(it.quantity);
    const price = Number(it.price);

    if (!Number.isFinite(itemId) || !Number.isFinite(qty) || !Number.isFinite(price)) {
      throw new Error(`Invalid numbers in items[${idx}]`);
    }
    if (qty <= 0) throw new Error(`Quantity must be > 0 in items[${idx}]`);
    if (price < 0) throw new Error(`Price must be >= 0 in items[${idx}]`);

    return { itemId, qty, price, total: qty * price };
  });

  const totalAmount = cleaned.reduce((sum, it) => sum + it.total, 0);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(`UPDATE customers SET is_active = TRUE WHERE id = $1;`, [customerId]);

    const txInsert = await client.query(
      `
      INSERT INTO transactions (type, customer_id, total_amount, created_at, notes)
      VALUES ('SALE', $1, $2, NOW(), $3)
      RETURNING id;
      `,
      [customerId, totalAmount, notes || null]
    );

    const transactionId = txInsert.rows[0].id;

    for (const it of cleaned) {
      await client.query(
        `
        INSERT INTO transaction_items (transaction_id, item_id, quantity, price, total)
        VALUES ($1, $2, $3, $4, $5);
        `,
        [transactionId, it.itemId, it.qty, it.price, it.total]
      );
    }

    // Reload workspace (same pattern as other endpoints)
    const customerResult = await client.query(
      `SELECT id, name, phone, address, is_active, created_at FROM customers WHERE id = $1`,
      [customerId]
    );

    const txResult = await client.query(
      `
      SELECT id, type, service_type, total_amount, created_at, notes
      FROM transactions
      WHERE customer_id = $1
      AND is_void = FALSE
      ORDER BY created_at ASC, id ASC;
      `,
      [customerId]
    );

    const itemsResult = await client.query(
      `
      SELECT id, name, unit, current_price
      FROM items
      WHERE is_active = TRUE
      ORDER BY name ASC;
      `
    );

    await client.query("COMMIT");

    // Build ledger
    let running = 0;
    const ledger = txResult.rows.map((tx) => {
      const a = Number(tx.total_amount || 0);
      let debit = 0;
      let credit = 0;

      if (tx.type === "SALE" || tx.type === "SERVICE") {
        debit = a;
        running += debit;
      } else if (tx.type === "PAYMENT") {
        credit = a;
        running -= credit;
      }

      return {
        id: tx.id,
        created_at: tx.created_at,
        type: tx.type,
        description: tx.notes || "",
        debit,
        credit,
        balance: running,
      };
    });

    res.json({
      ok: true,
      workspace: {
        customer: customerResult.rows[0],
        ledger,
        closing_balance: running,
        items: itemsResult.rows,
      },
    });

  } catch (err) {
    await client.query("ROLLBACK");
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});


/**
 * PATCH /api/workspace/customer/:customerId/transactions/:txId
 * Edit transaction (minimal rules)
 *
 * Allowed:
 * - PAYMENT: edit total_amount, notes, created_at
 * - SERVICE: edit total_amount, notes, created_at, service_type
 * - SALE: only notes, created_at (amount is item-wise; we will add edit-sale-items later)
 */
router.patch("/customer/:customerId/transactions/:txId", async (req, res) => {
  const customerId = Number(req.params.customerId);
  const txId = Number(req.params.txId);

  const date = req.body.created_at ? new Date(req.body.created_at) : null; // ISO string expected
  const notes = req.body.notes !== undefined ? String(req.body.notes).trim() : undefined;
  const amount = req.body.total_amount !== undefined ? Number(req.body.total_amount) : undefined;
  const serviceType =
    req.body.service_type !== undefined ? String(req.body.service_type).trim().toUpperCase() : undefined;

  if (!Number.isFinite(customerId) || !Number.isFinite(txId)) {
    return res.status(400).json({ ok: false, error: "Invalid ids" });
  }

  try {
    // Must belong to customer and not void
    const existing = await pool.query(
      `
      SELECT id, type, is_void
      FROM transactions
      WHERE id = $1 AND customer_id = $2;
      `,
      [txId, customerId]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ ok: false, error: "Transaction not found" });
    }

    const tx = existing.rows[0];
    if (tx.is_void) {
      return res.status(400).json({ ok: false, error: "Cannot edit a voided transaction" });
    }

    // Validate amount if provided
    if (amount !== undefined) {
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ ok: false, error: "total_amount must be > 0" });
      }
    }

    // Build update based on type
    if (tx.type === "SALE") {
      // Only notes + date allowed
      await pool.query(
        `
        UPDATE transactions
        SET
          notes = COALESCE($1, notes),
          created_at = COALESCE($2, created_at),
          updated_at = NOW()
        WHERE id = $3 AND customer_id = $4 AND is_void = FALSE;
        `,
        [notes === undefined ? null : notes, date, txId, customerId]
      );
      return res.json({ ok: true });
    }

    if (tx.type === "PAYMENT") {
      await pool.query(
        `
        UPDATE transactions
        SET
          total_amount = COALESCE($1, total_amount),
          notes = COALESCE($2, notes),
          created_at = COALESCE($3, created_at),
          updated_at = NOW()
        WHERE id = $4 AND customer_id = $5 AND is_void = FALSE;
        `,
        [amount === undefined ? null : amount, notes === undefined ? null : notes, date, txId, customerId]
      );
      return res.json({ ok: true });
    }

    if (tx.type === "SERVICE") {
      // Optional service_type validation (only if provided)
      if (serviceType !== undefined && !["TRACTOR", "JCB"].includes(serviceType)) {
        return res.status(400).json({ ok: false, error: "service_type must be TRACTOR or JCB" });
      }

      await pool.query(
        `
        UPDATE transactions
        SET
          total_amount = COALESCE($1, total_amount),
          notes = COALESCE($2, notes),
          created_at = COALESCE($3, created_at),
          service_type = COALESCE($4, service_type),
          updated_at = NOW()
        WHERE id = $5 AND customer_id = $6 AND is_void = FALSE;
        `,
        [
          amount === undefined ? null : amount,
          notes === undefined ? null : notes,
          date,
          serviceType === undefined ? null : serviceType,
          txId,
          customerId,
        ]
      );
      return res.json({ ok: true });
    }

    return res.status(400).json({ ok: false, error: `Editing not allowed for type: ${tx.type}` });
  } catch (err) {
    console.error("PATCH transaction failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


/**
 * POST /api/workspace/customer/:customerId/transactions/:txId/void
 * Void transaction (soft delete)
 *
 * Body:
 * { "reason": "Wrong entry" }
 */
router.post("/customer/:customerId/transactions/:txId/void", async (req, res) => {
  const customerId = Number(req.params.customerId);
  const txId = Number(req.params.txId);
  const reason = String(req.body.reason || "").trim();

  if (!Number.isFinite(customerId) || !Number.isFinite(txId)) {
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
      WHERE id = $1 AND customer_id = $2;
      `,
      [txId, customerId]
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
      WHERE id = $2 AND customer_id = $3;
      `,
      [reason, txId, customerId]
    );

    res.json({ ok: true });
  } catch (err) {
    console.error("VOID transaction failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});



/**
 * POST /api/workspace/customer/:id/delete-ledger
 * Body: { password, reason? }
 * Action: void ALL non-void transactions for this customer (audit-safe delete)
 */
router.post("/customer/:id/delete-ledger", async (req, res) => {
  const customerId = Number(req.params.id);
  const password = String(req.body.password || "");
  const reason = req.body.reason ? String(req.body.reason).trim() : "Ledger deleted";

  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "Invalid customer id" });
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
  WHERE customer_id = $1
    AND is_void = FALSE;
  `,
  [customerId, `[VOID: ${reason}]`]
);

await pool.query(
  `UPDATE customers SET is_active = FALSE WHERE id = $1;`,
  [customerId]
);

await pool.query("COMMIT");

    res.json({ ok: true });
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error("delete customer ledger failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


module.exports = router;