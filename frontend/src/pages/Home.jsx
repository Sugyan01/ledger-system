import { useEffect, useMemo, useState } from "react";
import { apiGet } from "../api/client";
import { formatMoney } from "../utils/format";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  Legend,
} from "recharts";

function txTitle(tx) {
  const who = tx.customer_id
    ? tx.customer_name || `Customer #${tx.customer_id}`
    : tx.dealer_id
      ? tx.dealer_name || `Dealer #${tx.dealer_id}`
      : "Unknown";

  if (tx.customer_id) {
    if (tx.type === "SALE") return `Sale to ${who}`;
    if (tx.type === "SERVICE")
      return `${tx.service_type || "Service"} for ${who}`;
    if (tx.type === "PAYMENT") return `Payment received from ${who}`;
  }

  if (tx.dealer_id) {
    if (tx.type === "PURCHASE") return `Purchase from ${who}`;
    if (tx.type === "PAYMENT") return `Payment paid to ${who}`;
  }

  return `${tx.type} — ${who}`;
}

function txTone(tx) {
  // debit=red, credit=green (simple visual)
  if (tx.customer_id) {
    if (tx.type === "PAYMENT") return "credit";
    return "debit";
  }
  if (tx.dealer_id) {
    if (tx.type === "PAYMENT") return "credit";
    return "debit";
  }
  return "neutral";
}

function txPill(tx) {
  if (tx.customer_id && tx.type === "PAYMENT") return "CUST PAYMENT";
  if (tx.customer_id && tx.type === "SALE") return "SALE";
  if (tx.customer_id && tx.type === "SERVICE") return "SERVICE";
  if (tx.dealer_id && tx.type === "PURCHASE") return "PURCHASE";
  if (tx.dealer_id && tx.type === "PAYMENT") return "DEALER PAY";
  return tx.type;
}

function Card({ children }) {
  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div className="cardBody" style={{ padding: 16 }}>
        {children}
      </div>
    </div>
  );
}

function PrettyHeader({ days, setDays }) {
  const today = useMemo(() => {
    try {
      return new Date().toLocaleDateString(undefined, {
        weekday: "long",
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return "";
    }
  }, []);

  return (
    <div
      className="card"
      style={{
        padding: 0,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: 18,
          borderBottom: "1px solid var(--border)",
          background:
            "radial-gradient(1000px 200px at 20% 0%, rgba(0,128,0,0.10), transparent 60%), radial-gradient(900px 220px at 80% 0%, rgba(176,0,32,0.12), transparent 55%), linear-gradient(135deg, rgba(0,0,0,0.05), rgba(0,0,0,0.01))",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h3 className="cardTitle" style={{ margin: 0 }}>
              Dashboard
            </h3>
            <p className="cardSub" style={{ marginTop: 6 }}>
              Summery of sales, payments, and payables.
            </p>
            <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>
              {today}
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="pill">Trend</span>
            <select
              className="input"
              style={{ height: 38 }}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

function MoneyTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div
      style={{
        background: "white",
        border: "1px solid var(--border)",
        borderRadius: 10,
        padding: 10,
        minWidth: 220,
      }}
    >
      <div style={{ fontWeight: 900, marginBottom: 8 }}>{label}</div>
      {payload.map((p) => (
        <div
          key={p.dataKey}
          style={{ display: "flex", justifyContent: "space-between", gap: 16 }}
        >
          <span style={{ opacity: 0.8 }}>{p.name}</span>
          <span style={{ fontWeight: 900 }}>Rs {formatMoney(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [summary, setSummary] = useState(null);

  const [days, setDays] = useState(14);
  const [trend, setTrend] = useState([]);
  const [trendLoading, setTrendLoading] = useState(true);

  const [recent, setRecent] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setErr("");
        const data = await apiGet("/api/dashboard/summary");
        if (!data.ok) throw new Error(data.error || "Failed to load dashboard");
        setSummary(data.summary);
      } catch (e) {
        setErr(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setTrendLoading(true);
        const data = await apiGet(`/api/dashboard/trends?days=${days}`);
        if (!data.ok) throw new Error(data.error || "Failed to load trends");
        const points = (data.points || []).map((p) => ({
          ...p,
          label: new Date(p.day).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          }),
          sales: Number(p.sales || 0),
          customer_payments: Number(p.customer_payments || 0),
          purchases: Number(p.purchases || 0),
          dealer_payments: Number(p.dealer_payments || 0),
        }));
        setTrend(points);
      } catch (e) {
        setErr(e.message);
      } finally {
        setTrendLoading(false);
      }
    })();
  }, [days]);

  useEffect(() => {
    (async () => {
      try {
        setRecentLoading(true);
        const data = await apiGet("/api/dashboard/recent?limit=10");
        if (!data.ok)
          throw new Error(data.error || "Failed to load recent activity");
        setRecent(data.recent || []);
      } catch (e) {
        setErr(e.message);
      } finally {
        setRecentLoading(false);
      }
    })();
  }, []);

  return (
    <div>
      <div style={{ display: "grid", gap: 14 }}>
        <PrettyHeader days={days} setDays={setDays} />

        {loading ? <div className="muted">Loading summary…</div> : null}
        {err ? <div className="alertError">{err}</div> : null}

        {!loading && !err && summary && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 14,
            }}
          >
            <Card>
              <div className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
                Customer Receivable (Debtors)
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 950,
                  color: "var(--credit)",
                  marginTop: 8,
                }}
              >
                Rs {formatMoney(summary.total_receivable)}
              </div>
              <div className="muted" style={{ marginTop: 6 }}>
                {summary.debtors_count} customer(s)
              </div>
            </Card>

            <Card>
              <div className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
                Dealer Payable
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 950,
                  color: "var(--debit)",
                  marginTop: 8,
                }}
              >
                Rs {formatMoney(summary.total_payable)}
              </div>
              <div className="muted" style={{ marginTop: 6 }}>
                {summary.payable_dealers_count} dealer(s)
              </div>
            </Card>

            <Card>
              <div className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
                Today's Sales
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 950,
                  color: "var(--credit)",
                  marginTop: 8,
                }}
              >
                Rs {formatMoney(summary.today_sales)}
              </div>
            </Card>

            <Card>
              <div className="muted" style={{ fontSize: 12, fontWeight: 800 }}>
                Today's Customer Payments
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 950,
                  color: "var(--credit)",
                  marginTop: 8,
                }}
              >
                Rs {formatMoney(summary.today_customer_payments)}
              </div>
            </Card>
          </div>
        )}

        {/* Charts */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
            gap: 14,
          }}
        >
          <div className="card" style={{ padding: 0 }}>
            <div className="cardHead">
              <div>
                <h3 className="cardTitle">Customer Trend</h3>
                <p className="cardSub">Sales vs Customer Payments</p>
              </div>
              <span className="pill">Last {days} days</span>
            </div>
            <div className="cardBody">
              {trendLoading ? (
                <div className="muted">Loading chart…</div>
              ) : (
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer>
                    <LineChart data={trend}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" />
                      <YAxis />
                      <Tooltip content={<MoneyTooltip />} />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="sales"
                        name="Sales"
                        strokeWidth={3}
                        stroke="#2563eb"
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="customer_payments"
                        name="Customer Payments"
                        strokeWidth={3}
                        stroke="#0b5f2a"
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div className="cardHead">
              <div>
                <h3 className="cardTitle">Dealer Trend</h3>
                <p className="cardSub">Purchases vs Dealer Payments </p>
              </div>
              <span className="pill">Last {days} days</span>
            </div>
            <div className="cardBody">
              {trendLoading ? (
                <div className="muted">Loading chart…</div>
              ) : (
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart data={trend}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="label" />
                      <YAxis />
                      <Tooltip content={<MoneyTooltip />} />
                      <Legend />
                      <Bar
                        fill="#0ea5e9"
                        dataKey="purchases"
                        name="Purchases"
                      />
                      <Bar
                        fill="#dc2626"
                        dataKey="dealer_payments"
                        name="Dealer Payments"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent activity */}
      <div className="card" style={{ padding: 20, margin: 30 }}>
        <div className="cardHead">
          <div>
            <h3 className="cardTitle" style={{ fontSize: 25 }}>
              Recent Activity
            </h3>
            <p className="cardSub">Last 10 transactions</p>
          </div>
          <span className="pill">Live</span>
        </div>

        <div className="cardBody">
          {recentLoading ? (
            <div className="muted">Loading recent activity…</div>
          ) : recent.length === 0 ? (
            <div className="muted">No transactions yet.</div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {recent.map((tx) => {
                const tone = txTone(tx);
                const dot =
                  tone === "debit"
                    ? "var(--debit)"
                    : tone === "credit"
                      ? "var(--credit)"
                      : "var(--muted)";

                return (
                  <div
                    key={tx.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "16px 1fr auto",
                      gap: 12,
                      alignItems: "start",
                    }}
                  >
                    {/* timeline dot + line */}
                    <div style={{ position: "relative", height: "100%" }}>
                      <div
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 999,
                          background: dot,
                          marginTop: 4,
                          boxShadow: "0 0 0 4px rgba(0,0,0,0.04)",
                        }}
                      />
                      <div
                        style={{
                          position: "absolute",
                          left: 5,
                          top: 18,
                          bottom: -8,
                          width: 2,
                          background: "rgba(0,0,0,0.08)",
                        }}
                      />
                    </div>

                    {/* content */}
                    <div>
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <span className="pill">{txPill(tx)}</span>
                        <div style={{ fontWeight: 900 }}>{txTitle(tx)}</div>
                      </div>

                      <div
                        className="muted"
                        style={{ marginTop: 6, fontSize: 13 }}
                      >
                        {tx.notes ? tx.notes : "—"}
                      </div>

                      <div
                        className="muted"
                        style={{ marginTop: 6, fontSize: 12 }}
                      >
                        {new Date(tx.created_at).toLocaleString()}
                      </div>
                    </div>

                    {/* amount */}
                    <div
                      style={{
                        fontWeight: 950,
                        fontSize: 16,
                        color:
                          tone === "credit" ? "var(--credit)" : "var(--debit)",
                        whiteSpace: "nowrap",
                      }}
                      title="Amount"
                    >
                      Rs {formatMoney(tx.total_amount || 0)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
