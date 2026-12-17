import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { closeDbForTests, getDb, syncSeqFloor } from "../src/lib/db";

function loadEnvLocalIfMissing() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocalIfMissing();

  const sqlitePath = path.join(process.cwd(), "data", "hr-portal.db");
  if (!fs.existsSync(sqlitePath)) {
    throw new Error(`SQLite database not found at ${sqlitePath}`);
  }

  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
  const mongoDb = await getDb();

  const idCollections = [
    "stores",
    "departments",
    "employees",
    "leave_records",
    "transfer_history",
    "performance_reviews",
    "admin_users",
    "audit_logs",
  ] as const;

  for (const table of idCollections) {
    const rows = sqlite.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>;
    const col = mongoDb.collection(table);
    await col.deleteMany({});
    if (rows.length > 0) {
      await col.insertMany(rows);
      const maxId = rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0);
      await syncSeqFloor(mongoDb, table, maxId);
    } else {
      await syncSeqFloor(mongoDb, table, 0);
    }
    console.log(`Migrated ${table}: ${rows.length} record(s)`);
  }

  const settingsRows = sqlite
    .prepare("SELECT key, value, updated_at FROM app_settings")
    .all() as Array<{ key: string; value: string; updated_at: string }>;
  const settingsCol = mongoDb.collection("app_settings");
  for (const s of settingsRows) {
    await settingsCol.updateOne(
      { key: s.key },
      { $set: { key: s.key, value: s.value, updated_at: s.updated_at } },
      { upsert: true }
    );
  }
  console.log(`Migrated app_settings: ${settingsRows.length} setting(s)`);

  sqlite.close();
  await closeDbForTests();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
