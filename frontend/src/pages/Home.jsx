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
  if (tx.type === "PAYMENT") return "credit";
  if (tx.customer_id || tx.dealer_id) return "debit";
  return "neutral";
}

function txPill(tx) {
  if (tx.customer_id && tx.type === "PAYMENT") return "CUSTOMER PAYMENT";
  if (tx.customer_id && tx.type === "SALE") return "SALE";
  if (tx.customer_id && tx.type === "SERVICE") return "SERVICE";
  if (tx.dealer_id && tx.type === "PURCHASE") return "PURCHASE";
  if (tx.dealer_id && tx.type === "PAYMENT") return "DEALER PAYMENT";
  return tx.type;
}

function MoneyTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e8edf4",
        borderRadius: 12,
        padding: 12,
        boxShadow: "0 8px 25px rgba(15,23,42,.10)",
        minWidth: 190,
      }}
    >
      <strong style={{ fontSize: 13 }}>{label}</strong>
      {payload.map((p) => (
        <div
          key={p.dataKey}
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 16,
            marginTop: 8,
            fontSize: 12,
          }}
        >
          <span style={{ color: "#64748b" }}>{p.name}</span>
          <strong>Rs {formatMoney(p.value)}</strong>
        </div>
      ))}
    </div>
  );
}

function MetricCard({ title, value, description, icon, color, background }) {
  return (
    <div className="dashboardMetric">
      <div className="metricTop">
        <span className="metricLabel">{title}</span>
        <span className="metricIcon" style={{ color, background }}>
          {icon}
        </span>
      </div>

      <div className="metricValue">Rs {formatMoney(value)}</div>

      <div className="metricDescription">{description}</div>
    </div>
  );
}

function ChartCard({ title, subtitle, days, children }) {
  return (
    <div className="dashboardPanel">
      <div className="dashboardPanelHeader">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span className="chartPeriod">{days} days</span>
      </div>

      <div className="dashboardChart">{children}</div>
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
  const [trendError, setTrendError] = useState("");

  const [recent, setRecent] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);

  const today = useMemo(() => {
    return new Date().toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }, []);

  useEffect(() => {
    async function loadSummary() {
      try {
        setLoading(true);
        setErr("");

        const data = await apiGet("/api/dashboard/summary");

        if (!data.ok) {
          throw new Error(data.error || "Failed to load dashboard");
        }

        setSummary(data.summary);
      } catch (error) {
        setErr(error.message);
      } finally {
        setLoading(false);
      }
    }

    loadSummary();
  }, []);

  useEffect(() => {
    async function loadTrend() {
      try {
        setTrendLoading(true);
        setTrendError("");

        const data = await apiGet(`/api/dashboard/trends?days=${days}`);

        if (!data.ok) {
          throw new Error(data.error || "Failed to load trends");
        }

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
      } catch (error) {
        setTrendError(error.message);
      } finally {
        setTrendLoading(false);
      }
    }

    loadTrend();
  }, [days]);

  useEffect(() => {
    async function loadRecent() {
      try {
        setRecentLoading(true);

        const data = await apiGet("/api/dashboard/recent?limit=10");

        if (!data.ok) {
          throw new Error(data.error || "Failed to load recent activity");
        }

        setRecent(data.recent || []);
      } catch (error) {
        setErr(error.message);
      } finally {
        setRecentLoading(false);
      }
    }

    loadRecent();
  }, []);

  return (
    <div className="dashboardPage">
      {/* PAGE INTRODUCTION */}

      <div className="dashboardWelcome">
        <div>
          <div className="dashboardOverline">BUSINESS OVERVIEW</div>
          <h2>Good day, Owner 👋</h2>
          <p>Here's what's happening at your store today.</p>
          <div className="dashboardDate">◷ {today}</div>
        </div>

        <div className="dashboardRange">
          <label htmlFor="dashboard-days">Analytics period</label>
          <select
            id="dashboard-days"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </div>
      </div>

      {err && <div className="alertError">{err}</div>}

      {/* FINANCIAL SUMMARY */}

      <div className="dashboardSectionHeading">
        <div>
          <h3>Financial Summary</h3>
          <p>Your current outstanding balances and today's activity.</p>
        </div>
      </div>

      {loading ? (
        <div className="dashboardLoading">Loading financial summary...</div>
      ) : summary ? (
        <div className="dashboardMetrics">
          <MetricCard
            title="Customer Receivables"
            value={summary.total_receivable}
            description={`${summary.debtors_count} customer(s) with outstanding balances`}
            icon="↗"
            color="#059669"
            background="#ecfdf5"
          />

          <MetricCard
            title="Dealer Payables"
            value={summary.total_payable}
            description={`${summary.payable_dealers_count} dealer(s) with outstanding balances`}
            icon="↙"
            color="#dc2626"
            background="#fef2f2"
          />

          <MetricCard
            title="Today's Sales"
            value={summary.today_sales}
            description="Total customer sales today"
            icon="◫"
            color="#2563eb"
            background="#eff6ff"
          />

          <MetricCard
            title="Customer Payments"
            value={summary.today_customer_payments}
            description="Payments received today"
            icon="✓"
            color="#7c3aed"
            background="#f5f3ff"
          />
        </div>
      ) : (
        !err && (
          <div className="dashboardLoading">
            No dashboard summary available.
          </div>
        )
      )}

      {/* CHARTS */}

      <div className="dashboardSectionHeading dashboardChartsHeading">
        <div>
          <h3>Business Analytics</h3>
          <p>Track sales, customer collections and dealer payments.</p>
        </div>
      </div>

      <div className="dashboardCharts">
        <ChartCard
          title="Customer Transactions"
          subtitle="Sales compared with customer payments"
          days={days}
        >
          {trendLoading ? (
            <div className="dashboardLoading">Loading chart...</div>
          ) : trendError ? (
            <div className="dashboardLoading">{trendError}</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trend}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="#edf1f6"
                  strokeDasharray="4 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={65}
                  tickFormatter={(value) => `Rs ${value}`}
                />
                <Tooltip content={<MoneyTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
                <Line
                  type="monotone"
                  dataKey="sales"
                  name="Sales"
                  stroke="#2563eb"
                  strokeWidth={3}
                  dot={false}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="customer_payments"
                  name="Payments"
                  stroke="#059669"
                  strokeWidth={3}
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Dealer Transactions"
          subtitle="Purchases compared with dealer payments"
          days={days}
        >
          {trendLoading ? (
            <div className="dashboardLoading">Loading chart...</div>
          ) : trendError ? (
            <div className="dashboardLoading">{trendError}</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={trend}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="#edf1f6"
                  strokeDasharray="4 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={65}
                  tickFormatter={(value) => `Rs ${value}`}
                />
                <Tooltip content={<MoneyTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
                <Bar
                  dataKey="purchases"
                  name="Purchases"
                  fill="#0ea5e9"
                  radius={[5, 5, 0, 0]}
                />
                <Bar
                  dataKey="dealer_payments"
                  name="Dealer Payments"
                  fill="#dc2626"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* RECENT ACTIVITY */}

      <div className="dashboardPanel dashboardActivity">
        <div className="dashboardPanelHeader">
          <div>
            <h3>Recent Activity</h3>
            <p>Your latest 10 transactions across customers and dealers.</p>
          </div>
          <span className="activityLive">
            <span /> Live
          </span>
        </div>

        <div className="activityList">
          {recentLoading ? (
            <div className="dashboardLoading">
              Loading recent transactions...
            </div>
          ) : recent.length === 0 ? (
            <div className="dashboardEmpty">
              <div>▤</div>
              <strong>No transactions yet</strong>
              <p>Your latest business transactions will appear here.</p>
            </div>
          ) : (
            recent.map((tx) => {
              const tone = txTone(tx);
              const isCredit = tone === "credit";

              return (
                <div className="activityItem" key={tx.id}>
                  <div
                    className={`activityIcon ${
                      isCredit ? "activityCredit" : "activityDebit"
                    }`}
                  >
                    {isCredit ? "↓" : "↑"}
                  </div>

                  <div className="activityInfo">
                    <div className="activityTitle">{txTitle(tx)}</div>

                    <div className="activityMeta">
                      <span className="activityType">{txPill(tx)}</span>
                      <span>{new Date(tx.created_at).toLocaleString()}</span>
                    </div>

                    {tx.notes && (
                      <div className="activityNotes">{tx.notes}</div>
                    )}
                  </div>

                  <div
                    className={`activityAmount ${
                      isCredit ? "amountCredit" : "amountDebit"
                    }`}
                  >
                    Rs {formatMoney(tx.total_amount || 0)}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
