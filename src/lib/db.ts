import crypto from "node:crypto";
import { MongoClient, type Db, type Document } from "mongodb";
import { hashPassword } from "./auth-crypto";

declare global {
  var __hrMongoClients: Map<string, Promise<MongoClient>> | undefined;
  var __hrMongoInitPromises: Map<string, Promise<void>> | undefined;
}

const clientsCache = (globalThis.__hrMongoClients ??= new Map());
const initCache = (globalThis.__hrMongoInitPromises ??= new Map());

export function nowTimestamp(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

function resolveMongoUri(): string {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not set");
  }
  return uri;
}

function resolveDbName(): string {
  return process.env.MONGODB_DB_NAME?.trim() || "saudi_hr_portal";
}

async function getClient(): Promise<MongoClient> {
  const uri = resolveMongoUri();
  let promise = clientsCache.get(uri);
  if (!promise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    });
    promise = client.connect().catch((err) => {
      clientsCache.delete(uri);
      throw err;
    });
    clientsCache.set(uri, promise);
  }
  return promise;
}

export async function getDb(): Promise<Db> {
  const dbName = resolveDbName();
  const client = await getClient();
  const db = client.db(dbName);
  const cacheKey = `${resolveMongoUri()}::${dbName}`;

  let initPromise = initCache.get(cacheKey);
  if (!initPromise) {
    initPromise = (async () => {
      await ensureIndexes(db);
      await seedDefaultsIfEmpty(db);
    })().catch((err) => {
      initCache.delete(cacheKey);
      throw err;
    });
    initCache.set(cacheKey, initPromise);
  }

  await initPromise;
  return db;
}

export async function closeDbForTests(): Promise<void> {
  for (const promise of clientsCache.values()) {
    try {
      const client = await promise;
      await client.close();
    } catch {
      // ignore close errors
    }
  }
  clientsCache.clear();
  initCache.clear();
}

export async function resetDbForTests(): Promise<void> {
  const dbName = resolveDbName();
  if (!dbName.toLowerCase().includes("test")) {
    throw new Error(`Refusing to reset non-test database: ${dbName}`);
  }
  const client = await getClient();
  const db = client.db(dbName);
  const collections = await db.listCollections().toArray();
  for (const col of collections) {
    await db.collection(col.name).deleteMany({});
  }
  initCache.delete(`${resolveMongoUri()}::${dbName}`);
  await getDb();
}

export async function nextSeqId(db: Db, sequenceName: string): Promise<number> {
  const res = await db
    .collection<{ _id: string; seq: number }>("counters")
    .findOneAndUpdate(
      { _id: sequenceName },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" }
    );
  if (!res) {
    throw new Error(`Failed to allocate sequence id for ${sequenceName}`);
  }
  return res.seq;
}

export async function syncSeqFloor(db: Db, sequenceName: string, minSeq: number): Promise<void> {
  await db
    .collection<{ _id: string; seq: number }>("counters")
    .updateOne(
      { _id: sequenceName },
      { $max: { seq: minSeq } },
      { upsert: true }
    );
}

export function stripMongoId<T extends Document>(doc: (T & { _id?: unknown }) | null): T | null {
  if (!doc) return null;
  const copy = { ...doc };
  delete copy._id;
  return copy as T;
}

export function stripMongoIds<T extends Document>(docs: Array<T & { _id?: unknown }>): T[] {
  return docs.map((d) => {
    const copy = { ...d };
    delete copy._id;
    return copy as T;
  });
}

async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection("stores").createIndex({ id: 1 }, { unique: true }),
    db.collection("stores").createIndex({ code: 1 }, { unique: true }),
    db.collection("stores").createIndex({ name: 1 }, { unique: true }),

    db.collection("departments").createIndex({ id: 1 }, { unique: true }),
    db.collection("departments").createIndex({ code: 1 }, { unique: true }),
    db.collection("departments").createIndex({ name: 1 }, { unique: true }),

    db.collection("employees").createIndex({ id: 1 }, { unique: true }),
    db.collection("employees").createIndex({ emp_no: 1 }, { unique: true }),

    db.collection("leave_records").createIndex({ id: 1 }, { unique: true }),
    db.collection("leave_records").createIndex({ employee_id: 1, year: 1 }),

    db.collection("transfer_history").createIndex({ id: 1 }, { unique: true }),
    db.collection("transfer_history").createIndex({ employee_id: 1 }),

    db.collection("performance_reviews").createIndex({ id: 1 }, { unique: true }),
    db.collection("performance_reviews").createIndex({ employee_id: 1 }),

    db.collection("admin_users").createIndex({ id: 1 }, { unique: true }),
    db.collection("admin_users").createIndex({ username: 1 }, { unique: true }),

    db.collection("app_settings").createIndex({ key: 1 }, { unique: true }),
    db.collection("audit_logs").createIndex({ id: 1 }, { unique: true }),
  ]);
}

async function seedDefaultsIfEmpty(db: Db): Promise<void> {
  const now = nowTimestamp();

  // Always ensure admin_users, app_settings, and session secret exist
  const adminCount = await db.collection("admin_users").countDocuments();
  if (adminCount === 0) {
    const id = await nextSeqId(db, "admin_users");
    await db.collection("admin_users").insertOne({
      id,
      username: "saud123",
      full_name: "Saudi HR Admin",
      role: "Super Admin",
      password_hash: hashPassword("123456"),
      is_active: 1,
      last_login_at: null,
      created_at: now,
    });
  }

  const defaultSettings: Array<[string, string]> = [
    ["company_name", "ATYPICAL COFFEE SHOP"],
    ["default_plan_year", "2026"],
    ["doc_alert_window_days", "90"],
    ["allow_store_swaps", "true"],
    ["session_secret", crypto.randomBytes(32).toString("hex")],
  ];
  for (const [key, value] of defaultSettings) {
    await db.collection("app_settings").updateOne(
      { key },
      { $setOnInsert: { key, value, updated_at: now } },
      { upsert: true }
    );
  }

  const storeCount = await db.collection("stores").countDocuments();
  if (storeCount === 0) {
    const storeDocs = [];
    for (let i = 1; i <= 6; i++) {
      const id = await nextSeqId(db, "stores");
      storeDocs.push({
        id,
        code: `STR-0${i}`,
        name: `Store ${i}`,
        location: `Branch Location ${i} (Editable)`,
        city: "Riyadh",
        manager_name: `Store ${i} Manager`,
        is_active: 1,
        created_at: now,
        updated_at: now,
      });
    }
    await db.collection("stores").insertMany(storeDocs);
  }

  const deptCount = await db.collection("departments").countDocuments();
  if (deptCount === 0) {
    const depts: Array<[string, string, string]> = [
      ["DEPT-SLS", "Sales", "Floor sales & customer retail"],
      ["DEPT-CSH", "Cashier", "POS & billing operations"],
      ["DEPT-WH", "Warehouse & Stock", "Inventory, receiving & stockroom"],
      ["DEPT-OPS", "Store Operations", "Store supervision & merchandising"],
      ["DEPT-CS", "Customer Service", "Returns, exchanges & support"],
      ["DEPT-HR", "HR & Admin", "Human resources & administration"],
    ];
    const deptDocs = [];
    for (const [code, name, description] of depts) {
      const id = await nextSeqId(db, "departments");
      deptDocs.push({
        id,
        code,
        name,
        description,
        is_active: 1,
        created_at: now,
      });
    }
    await db.collection("departments").insertMany(deptDocs);
  }
}
