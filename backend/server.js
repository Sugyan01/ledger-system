
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const pool = require("./src/db/pool");

const authRouter = require("./src/routes/auth");
const requireAuth = require("./src/middleware/requireAuth");

const customersRouter = require("./src/routes/customers");
const transactionsRouter = require("./src/routes/transactions");
const machinesRouter = require("./src/routes/machines");
const itemsRouter = require("./src/routes/items");
const dealersRouter = require("./src/routes/dealers");
const workspaceRouter = require("./src/routes/workspace");
const dealerWorkspaceRouter = require("./src/routes/dealerWorkspace");
const dashboardRouter = require("./src/routes/dashboard");
const adminRouter = require("./src/routes/admin");

const cron = require("node-cron");
const { runBackup } = require("./src/services/backupService");

const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "https://ledger-system-git-main-sugyan01s-projects.vercel.app",
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

app.get("/", (req, res) => {
  res.send("Ledger backend is running");
});

// Public health check
app.get("/api/health", (req, res) => {
  res.json({ ok: true, message: "Backend is running" });
});

// Authentication routes
app.use("/api/auth", authRouter);

// Protect all remaining API routes
app.use("/api", requireAuth);

// Database test endpoint
app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() as server_time;");
    res.json({ ok: true, server_time: result.rows[0].server_time });
  } catch (err) {
    console.error("DB test failed:", err);

    res.status(500).json({
      ok: false,
      error: "Database connection failed",
      detail: err.message,
    });
  }
});

// Existing ledger routes
app.use("/api/customers", customersRouter);
app.use("/api/transactions", transactionsRouter);
app.use("/api/machines", machinesRouter);
app.use("/api/items", itemsRouter);
app.use("/api/dealers", dealersRouter);
app.use("/api/workspace", workspaceRouter);
app.use("/api/dealer-workspace", dealerWorkspaceRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/admin", adminRouter);

// Optional daily backup
if (process.env.ENABLE_BACKUPS === "true") {
  cron.schedule("5 2 * * *", async () => {
    try {
      const out = await runBackup();
      console.log("Daily backup created:", out.file);
    } catch (err) {
      console.error("Daily backup failed:", err.message);
    }
  });
}

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
