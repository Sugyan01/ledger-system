const express = require("express");
const pool = require("../db/pool");

const router = express.Router();

/**
 * POST /api/transactions/sale
 * Body:
 * {
 *   "customer_id": 1,
 *   "notes": "Cement + Rod",
 *   "items": [
 *     { "item_id": 2, "quantity": 5, "price": 900 },
 *     { "item_id": 7, "quantity": 2, "price": 1200 }
 *   ]
 * }
 */
router.post("/sale", async (req, res) => {
  const { customer_id, notes, items } = req.body;

  const customerId = Number(customer_id);
  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "customer_id must be a number" });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ ok: false, error: "items must be a non-empty array" });
  }

  // Clean + validate items
  const cleaned = items.map((it, idx) => {
    const itemId = Number(it.item_id);
    const qty = Number(it.quantity);
    const price = Number(it.price);

    if (!Number.isFinite(itemId) || !Number.isFinite(qty) || !Number.isFinite(price)) {
      throw new Error(`Invalid numbers in items[${idx}]`);
    }
    if (qty <= 0) throw new Error(`quantity must be > 0 in items[${idx}]`);
    if (price < 0) throw new Error(`price must be >= 0 in items[${idx}]`);

    const total = qty * price;
    return { itemId, qty, price, total };
  });

  const totalAmount = cleaned.reduce((sum, it) => sum + it.total, 0);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1) Insert transaction (SALE)
    const txInsert = await client.query(
      `
      INSERT INTO transactions (type, customer_id, total_amount, created_at, notes)
      VALUES ('SALE', $1, $2, NOW(), $3)
      RETURNING id, type, customer_id, total_amount, created_at, notes;
      `,
      [customerId, totalAmount, notes || null]
    );

    const transaction = txInsert.rows[0];

    // 2) Insert transaction items
    for (const it of cleaned) {
      await client.query(
        `
        INSERT INTO transaction_items (transaction_id, item_id, quantity, price, total)
        VALUES ($1, $2, $3, $4, $5);
        `,
        [transaction.id, it.itemId, it.qty, it.price, it.total]
      );
    }

    await client.query("COMMIT");

    res.status(201).json({
      ok: true,
      transaction,
      items_inserted: cleaned.length,
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("POST /api/transactions/sale failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});


/**
 * POST /api/transactions/payment
 * Body:
 * {
 *   "customer_id": 1,
 *   "amount": 5000,
 *   "notes": "Cash received"
 * }
 */
router.post("/payment", async (req, res) => {
  const { customer_id, amount, notes } = req.body;

  const customerId = Number(customer_id);
  const paymentAmount = Number(amount);

  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "customer_id must be a number" });
  }

  if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
    return res.status(400).json({ ok: false, error: "amount must be > 0" });
  }

  try {
    const result = await pool.query(
      `
      INSERT INTO transactions (type, customer_id, total_amount, created_at, notes)
      VALUES ('PAYMENT', $1, $2, NOW(), $3)
      RETURNING id, type, customer_id, total_amount, created_at, notes;
      `,
      [customerId, paymentAmount, notes || null]
    );

    res.status(201).json({
      ok: true,
      transaction: result.rows[0],
    });

  } catch (err) {
    console.error("POST /api/transactions/payment failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * POST /api/transactions/service
 * Body:
 * {
 *   "customer_id": 1,
 *   "service_type": "TRACTOR",  // or "JCB"
 *   "amount": 3000,
 *   "notes": "Sand delivery"
 * }
 */
router.post("/service", async (req, res) => {
  const { customer_id, service_type, amount, notes } = req.body;

  const customerId = Number(customer_id);
  const serviceAmount = Number(amount);
  const serviceType = String(service_type || "").trim().toUpperCase();

  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "customer_id must be a number" });
  }

  if (!["TRACTOR", "JCB"].includes(serviceType)) {
    return res.status(400).json({ ok: false, error: "service_type must be TRACTOR or JCB" });
  }

  if (!Number.isFinite(serviceAmount) || serviceAmount <= 0) {
    return res.status(400).json({ ok: false, error: "amount must be > 0" });
  }

  try {
    const result = await pool.query(
      `
      INSERT INTO transactions (type, customer_id, service_type, total_amount, created_at, notes)
      VALUES ('SERVICE', $1, $2, $3, NOW(), $4)
      RETURNING id, type, customer_id, service_type, total_amount, created_at, notes;
      `,
      [customerId, serviceType, serviceAmount, notes || null]
    );

    res.status(201).json({ ok: true, transaction: result.rows[0] });
  } catch (err) {
    console.error("POST /api/transactions/service failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});



/**
 * POST /api/transactions/purchase
 * Body:
 * {
 *   "dealer_id": 1,
 *   "notes": "Cement purchase on credit",
 *   "items": [
 *     { "item_id": 1, "quantity": 10, "price": 900 }
 *   ]
 * }
 */
router.post("/purchase", async (req, res) => {
  const { dealer_id, notes, items } = req.body;

  const dealerId = Number(dealer_id);
  if (!Number.isFinite(dealerId)) {
    return res.status(400).json({ ok: false, error: "dealer_id must be a number" });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ ok: false, error: "items must be a non-empty array" });
  }

  const cleaned = items.map((it, idx) => {
    const itemId = Number(it.item_id);
    const qty = Number(it.quantity);
    const price = Number(it.price);

    if (!Number.isFinite(itemId) || !Number.isFinite(qty) || !Number.isFinite(price)) {
      throw new Error(`Invalid numbers in items[${idx}]`);
    }
    if (qty <= 0) throw new Error(`quantity must be > 0 in items[${idx}]`);
    if (price < 0) throw new Error(`price must be >= 0 in items[${idx}]`);

    const total = qty * price;
    return { itemId, qty, price, total };
  });

  const totalAmount = cleaned.reduce((sum, it) => sum + it.total, 0);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const txInsert = await client.query(
      `
      INSERT INTO transactions (type, dealer_id, total_amount, created_at, notes)
      VALUES ('PURCHASE', $1, $2, NOW(), $3)
      RETURNING id, type, dealer_id, total_amount, created_at, notes;
      `,
      [dealerId, totalAmount, notes || null]
    );

    const transaction = txInsert.rows[0];

    for (const it of cleaned) {
      await client.query(
        `
        INSERT INTO transaction_items (transaction_id, item_id, quantity, price, total)
        VALUES ($1, $2, $3, $4, $5);
        `,
        [transaction.id, it.itemId, it.qty, it.price, it.total]
      );
    }

    await client.query("COMMIT");

    res.status(201).json({ ok: true, transaction, items_inserted: cleaned.length });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("POST /api/transactions/purchase failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});


/**
 * POST /api/transactions/dealer-payment
 * Body:
 * {
 *   "dealer_id": 1,
 *   "amount": 5000,
 *   "notes": "Paid by bank transfer"
 * }
 */
router.post("/dealer-payment", async (req, res) => {
  const { dealer_id, amount, notes } = req.body;

  const dealerId = Number(dealer_id);
  const payAmount = Number(amount);

  if (!Number.isFinite(dealerId)) {
    return res.status(400).json({ ok: false, error: "dealer_id must be a number" });
  }
  if (!Number.isFinite(payAmount) || payAmount <= 0) {
    return res.status(400).json({ ok: false, error: "amount must be > 0" });
  }

  try {
    const result = await pool.query(
      `
      INSERT INTO transactions (type, dealer_id, total_amount, created_at, notes)
      VALUES ('PAYMENT', $1, $2, NOW(), $3)
      RETURNING id, type, dealer_id, total_amount, created_at, notes;
      `,
      [dealerId, payAmount, notes || null]
    );

    res.status(201).json({ ok: true, transaction: result.rows[0] });
  } catch (err) {
    console.error("POST /api/transactions/dealer-payment failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});
/**
 * GET /api/transactions/:id/items
 * Returns line-items for a transaction (usually SALE or PURCHASE)
 */
router.get("/:id/items", async (req, res) => {
  const txId = Number(req.params.id);

  if (!Number.isFinite(txId)) {
    return res.status(400).json({ ok: false, error: "Invalid transaction id" });
  }

  try {
    const result = await pool.query(
      `
      SELECT
        ti.id,
        ti.transaction_id,
        ti.item_id,
        i.name AS item_name,
        i.unit AS item_unit,
        ti.quantity,
        ti.price,
        ti.total
      FROM transaction_items ti
      JOIN items i ON i.id = ti.item_id
      WHERE ti.transaction_id = $1
      ORDER BY ti.id ASC;
      `,
      [txId]
    );

    res.json({ ok: true, transaction_id: txId, items: result.rows });
  } catch (err) {
    console.error("GET /api/transactions/:id/items failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch("/:txId/items", async (req, res) => {
  const txId = Number(req.params.txId);
  const customerId = Number(req.body.customer_id);
  const items = req.body.items;

  if (!Number.isFinite(txId)) {
    return res.status(400).json({ ok: false, error: "Invalid transaction id" });
  }
  if (!Number.isFinite(customerId)) {
    return res.status(400).json({ ok: false, error: "customer_id is required" });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ ok: false, error: "items must not be empty" });
  }

  // clean + validate
  let cleaned;
  try {
    cleaned = items.map((it, idx) => {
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
  } catch (e) {
    return res.status(400).json({ ok: false, error: e.message });
  }

  const newTotal = cleaned.reduce((sum, x) => sum + x.total, 0);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1) Ensure tx belongs to this customer, is SALE, and not void
    const txRes = await client.query(
      `
      SELECT id, type, customer_id, is_void
      FROM transactions
      WHERE id = $1 AND customer_id = $2;
      `,
      [txId, customerId]
    );

    if (txRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ ok: false, error: "Sale transaction not found for this customer" });
    }

    const tx = txRes.rows[0];
    if (tx.is_void) {
      await client.query("ROLLBACK");
      return res.status(400).json({ ok: false, error: "Cannot edit a voided transaction" });
    }
    if (tx.type !== "SALE") {
      await client.query("ROLLBACK");
      return res.status(400).json({ ok: false, error: "Only SALE items can be edited here" });
    }

    // 2) Replace items (simple and safe)
    await client.query(
      `DELETE FROM transaction_items WHERE transaction_id = $1;`,
      [txId]
    );

    for (const it of cleaned) {
      await client.query(
        `
        INSERT INTO transaction_items (transaction_id, item_id, quantity, price, total)
        VALUES ($1, $2, $3, $4, $5);
        `,
        [txId, it.itemId, it.qty, it.price, it.total]
      );
    }

    // 3) Update transaction total
    await client.query(
      `
      UPDATE transactions
      SET total_amount = $1,
          updated_at = NOW()
      WHERE id = $2;
      `,
      [newTotal, txId]
    );

    await client.query("COMMIT");
    return res.json({ ok: true, total_amount: newTotal });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("PATCH /api/transactions/:txId/items failed:", err);
    return res.status(500).json({ ok: false, error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;