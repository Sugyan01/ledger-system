const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function timestampName() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return (
    d.getFullYear() +
    "-" +
    pad(d.getMonth() + 1) +
    "-" +
    pad(d.getDate()) +
    "_" +
    pad(d.getHours()) +
    "-" +
    pad(d.getMinutes()) +
    "-" +
    pad(d.getSeconds())
  );
}

/**
 * Runs pg_dump and writes to backups folder.
 * Requires pg_dump available in PATH OR set PG_DUMP_PATH in .env
 */
async function runBackup() {
  const BACKUP_DIR =
    process.env.BACKUP_DIR || path.join(process.cwd(), "backups");
  ensureDir(BACKUP_DIR);

  const dumpCmd = process.env.PG_DUMP_PATH || "pg_dump";

  const dbHost = process.env.DB_HOST || "localhost";
  const dbPort = process.env.DB_PORT || "5432";
  const dbUser = process.env.DB_USER || "postgres";
  const dbName = process.env.DB_NAME;

  if (!dbName) throw new Error("DB_NAME is missing in .env");

  const file = path.join(BACKUP_DIR, `${dbName}_${timestampName()}.backup`);

  // Custom format backup (-Fc) is best for pgAdmin restore
  const args = [
    "-h",
    dbHost,
    "-p",
    String(dbPort),
    "-U",
    dbUser,
    "-F",
    "c",
    "-f",
    file,
    dbName,
  ];

  return new Promise((resolve, reject) => {
    const child = spawn(dumpCmd, args, {
      env: {
        ...process.env,
        // pg_dump reads password from PGPASSWORD
        PGPASSWORD: process.env.DB_PASSWORD || "",
      },
    });

    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d.toString()));

    child.on("error", reject);

    child.on("close", (code) => {
      if (code === 0) resolve({ ok: true, file });
      else reject(new Error(stderr || `pg_dump failed with code ${code}`));
    });
  });
}

module.exports = { runBackup };