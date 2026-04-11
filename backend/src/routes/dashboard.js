const express = require("express");
const pool = require("../db/pool");

const router = express.Router();

/**
 * GET /api/dashboard/summary
 * Returns key totals for homepage dashboard.
 */
router.get("/summary", async (req, res) => {
  try {
    // 1) Customer receivables (sum of positive customer balances)
    const customerReceivableRes = await pool.query(`
      WITH customer_balances AS (
        SELECT
          customer_id,
          COALESCE(SUM(CASE WHEN type IN ('SALE','SERVICE') THEN total_amount ELSE 0 END), 0)
          -
          COALESCE(SUM(CASE WHEN type = 'PAYMENT' THEN total_amount ELSE 0 END), 0)
          AS balance
        FROM transactions
        WHERE customer_id IS NOT NULL
          AND is_void = FALSE
        GROUP BY customer_id
      )
      SELECT
        COALESCE(SUM(CASE WHEN balance > 0 THEN balance ELSE 0 END), 0) AS total_receivable,
        COALESCE(SUM(CASE WHEN balance > 0 THEN 1 ELSE 0 END), 0) AS debtors_count
      FROM customer_balances;
    `);

    // 2) Dealer payables (sum of positive dealer balances)
    const dealerPayableRes = await pool.query(`
      WITH dealer_balances AS (
        SELECT
          dealer_id,
          COALESCE(SUM(CASE WHEN type = 'PURCHASE' THEN total_amount ELSE 0 END), 0)
          -
          COALESCE(SUM(CASE WHEN type = 'PAYMENT' THEN total_amount ELSE 0 END), 0)
          AS balance
        FROM transactions
        WHERE dealer_id IS NOT NULL
          AND is_void = FALSE
          AND type IN ('PURCHASE','PAYMENT')
        GROUP BY dealer_id
      )
      SELECT
        COALESCE(SUM(CASE WHEN balance > 0 THEN balance ELSE 0 END), 0) AS total_payable,
        COALESCE(SUM(CASE WHEN balance > 0 THEN 1 ELSE 0 END), 0) AS payable_dealers_count
      FROM dealer_balances;
    `);

    // 3) Total customer payments (all time)
    const totalCustomerPaymentsRes = await pool.query(`
      SELECT COALESCE(SUM(total_amount), 0) AS total_customer_payments
      FROM transactions
      WHERE type = 'PAYMENT'
        AND customer_id IS NOT NULL
        AND is_void = FALSE;
    `);

    // 4) Total dealer payments (all time)
    const totalDealerPaymentsRes = await pool.query(`
      SELECT COALESCE(SUM(total_amount), 0) AS total_dealer_payments
      FROM transactions
      WHERE type = 'PAYMENT'
        AND dealer_id IS NOT NULL
        AND is_void = FALSE;
    `);

    // 5) Today sales + today customer payments
    const todayRes = await pool.query(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'SALE' THEN total_amount ELSE 0 END), 0) AS today_sales,
        COALESCE(SUM(CASE WHEN type = 'PAYMENT' AND customer_id IS NOT NULL THEN total_amount ELSE 0 END), 0) AS today_customer_payments
      FROM transactions
      WHERE is_void = FALSE
        AND created_at::date = CURRENT_DATE;
    `);

    // 6) Counts (active master data)
    const countsRes = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM customers WHERE is_active = TRUE) AS active_customers,
        (SELECT COUNT(*) FROM dealers WHERE is_active = TRUE) AS active_dealers,
        (SELECT COUNT(*) FROM items WHERE is_active = TRUE) AS active_items;
    `);

    res.json({
      ok: true,
      summary: {
        total_receivable: Number(customerReceivableRes.rows[0].total_receivable || 0),
        debtors_count: Number(customerReceivableRes.rows[0].debtors_count || 0),

        total_payable: Number(dealerPayableRes.rows[0].total_payable || 0),
        payable_dealers_count: Number(dealerPayableRes.rows[0].payable_dealers_count || 0),

        total_customer_payments: Number(totalCustomerPaymentsRes.rows[0].total_customer_payments || 0),
        total_dealer_payments: Number(totalDealerPaymentsRes.rows[0].total_dealer_payments || 0),

        today_sales: Number(todayRes.rows[0].today_sales || 0),
        today_customer_payments: Number(todayRes.rows[0].today_customer_payments || 0),

        active_customers: Number(countsRes.rows[0].active_customers || 0),
        active_dealers: Number(countsRes.rows[0].active_dealers || 0),
        active_items: Number(countsRes.rows[0].active_items || 0),
      },
    });
  } catch (err) {
    console.error("GET /api/dashboard/summary failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


/**
 * GET /api/dashboard/trends?days=14
 * Returns daily totals for charts.
 */
router.get("/trends", async (req, res) => {
  const days = Math.min(Math.max(Number(req.query.days || 14), 7), 90);

  try {
    const result = await pool.query(
      `
      WITH d AS (
        SELECT generate_series(
          CURRENT_DATE - ($1::int - 1),
          CURRENT_DATE,
          interval '1 day'
        )::date AS day
      ),
      tx AS (
        SELECT
          created_at::date AS day,
          SUM(CASE WHEN type = 'SALE' AND customer_id IS NOT NULL THEN total_amount ELSE 0 END) AS sales,
          SUM(CASE WHEN type = 'PAYMENT' AND customer_id IS NOT NULL THEN total_amount ELSE 0 END) AS customer_payments,
          SUM(CASE WHEN type = 'PURCHASE' AND dealer_id IS NOT NULL THEN total_amount ELSE 0 END) AS purchases,
          SUM(CASE WHEN type = 'PAYMENT' AND dealer_id IS NOT NULL THEN total_amount ELSE 0 END) AS dealer_payments
        FROM transactions
        WHERE is_void = FALSE
          AND created_at::date >= CURRENT_DATE - ($1::int - 1)
          AND created_at::date <= CURRENT_DATE
        GROUP BY created_at::date
      )
      SELECT
        d.day,
        COALESCE(tx.sales, 0) AS sales,
        COALESCE(tx.customer_payments, 0) AS customer_payments,
        COALESCE(tx.purchases, 0) AS purchases,
        COALESCE(tx.dealer_payments, 0) AS dealer_payments
      FROM d
      LEFT JOIN tx ON tx.day = d.day
      ORDER BY d.day ASC;
      `,
      [days]
    );

    res.json({ ok: true, days, points: result.rows });
  } catch (err) {
    console.error("GET /api/dashboard/trends failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});


/**
 * GET /api/dashboard/recent?limit=10
 * Recent transactions (void excluded) across customers + dealers
 */
router.get("/recent", async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit || 10), 5), 50);

  try {
    const result = await pool.query(
      `
      SELECT
        t.id,
        t.created_at,
        t.type,
        t.total_amount,
        t.notes,
        t.service_type,
        t.customer_id,
        t.dealer_id,
        c.name AS customer_name,
        d.name AS dealer_name
      FROM transactions t
      LEFT JOIN customers c ON c.id = t.customer_id
      LEFT JOIN dealers d ON d.id = t.dealer_id
      WHERE t.is_void = FALSE
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT $1;
      `,
      [limit]
    );

    res.json({ ok: true, recent: result.rows });
  } catch (err) {
    console.error("GET /api/dashboard/recent failed:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});
module.exports = router;