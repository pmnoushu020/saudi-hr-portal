import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "./auth-crypto";
import { getDb, nextSeqId, nowTimestamp, stripMongoId, stripMongoIds } from "./db";
import type { AdminRole, AdminUser, AppSettings, AuditLog } from "./types";

export const SESSION_COOKIE_NAME = "hr_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeAdminUser(doc: AdminUser & { _id?: unknown; password_hash?: string }): AdminUser {
  return {
    id: doc.id,
    username: doc.username,
    full_name: doc.full_name,
    role: doc.role,
    is_active: doc.is_active,
    last_login_at: doc.last_login_at,
    created_at: doc.created_at,
  };
}

async function getSessionSecret(): Promise<string> {
  if (process.env.HR_SESSION_SECRET) {
    return process.env.HR_SESSION_SECRET;
  }
  const db = await getDb();
  const row = await db
    .collection<{ key: string; value: string }>("app_settings")
    .findOne({ key: "session_secret" });
  return row?.value || "saudi-hr-default-secret";
}

export async function logAudit(
  actor: string,
  action: string,
  target = "",
  details = ""
): Promise<void> {
  const db = await getDb();
  const id = await nextSeqId(db, "audit_logs");
  await db.collection("audit_logs").insertOne({
    id,
    actor,
    action,
    target,
    details,
    created_at: nowTimestamp(),
  });
}

export async function listAuditLogs(limit = 100): Promise<AuditLog[]> {
  const db = await getDb();
  const docs = await db
    .collection<AuditLog>("audit_logs")
    .find({}, { projection: { _id: 0 } })
    .sort({ id: -1 })
    .limit(limit)
    .toArray();
  return stripMongoIds(docs);
}

export async function authenticateUser(
  username: string,
  password: string
): Promise<{
  user: AdminUser;
  token: string;
}> {
  const db = await getDb();
  const cleanUser = username.trim().toLowerCase();
  const row = cleanUser
    ? await db
        .collection<AdminUser & { password_hash: string }>("admin_users")
        .findOne(
          { username: new RegExp(`^${escapeRegex(cleanUser)}$`, "i") },
          { projection: { _id: 0 } }
        )
    : null;

  if (!row || !verifyPassword(password, row.password_hash)) {
    await logAudit(cleanUser || "unknown", "Login Failed", "Auth", "Invalid username or password");
    throw new AuthError("Invalid username or password", 401);
  }
  if (!row.is_active) {
    await logAudit(row.username, "Login Blocked", "Auth", "Account disabled");
    throw new AuthError("This admin account is disabled", 403);
  }

  const now = nowTimestamp();
  await db.collection("admin_users").updateOne({ id: row.id }, { $set: { last_login_at: now } });
  await logAudit(row.username, "Login", "Auth", `Signed in (${row.role})`);

  const secret = await getSessionSecret();
  const token = signSessionToken(
    {
      userId: row.id,
      username: row.username,
      role: row.role,
      exp: Date.now() + SESSION_TTL_MS,
    },
    secret
  );

  const safeRow = await db
    .collection<AdminUser>("admin_users")
    .findOne({ id: row.id }, { projection: { _id: 0, password_hash: 0 } });

  return {
    user: sanitizeAdminUser(safeRow || { ...row, last_login_at: now }),
    token,
  };
}

export async function getAdminUserByToken(
  token: string | undefined | null
): Promise<AdminUser | null> {
  if (!token) return null;
  const secret = await getSessionSecret();
  const payload = verifySessionToken(token, secret);
  if (!payload) return null;
  const db = await getDb();
  const user = await db
    .collection<AdminUser>("admin_users")
    .findOne(
      { id: payload.userId, is_active: 1 },
      { projection: { _id: 0, password_hash: 0 } }
    );
  return user ? stripMongoId(user) : null;
}

export async function getServerSessionUser(): Promise<AdminUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getAdminUserByToken(token);
}

export async function requireAuth(
  req: NextRequest,
  allowedRoles?: AdminRole[]
): Promise<AdminUser> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const user = await getAdminUserByToken(token);
  if (!user) {
    throw new AuthError("Authentication required", 401);
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AuthError("Insufficient admin permissions", 403);
  }
  return user;
}

export function authErrorResponse(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  return NextResponse.json(
    { error: err instanceof Error ? err.message : "Request failed" },
    { status: 400 }
  );
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  const db = await getDb();
  const rows = await db
    .collection<AdminUser>("admin_users")
    .find({}, { projection: { _id: 0, password_hash: 0 } })
    .sort({ id: 1 })
    .toArray();
  return stripMongoIds(rows);
}

export async function createAdminUser(
  input: { username: string; password: string; full_name?: string; role?: AdminRole },
  actor = "saud123"
): Promise<AdminUser> {
  const db = await getDb();
  const username = input.username.trim();
  if (!username || username.length < 3) {
    throw new Error("Username must be at least 3 characters");
  }
  if (!input.password || input.password.length < 4) {
    throw new Error("Password must be at least 4 characters");
  }
  const existing = await db
    .collection("admin_users")
    .findOne({ username: new RegExp(`^${escapeRegex(username)}$`, "i") });
  if (existing) {
    throw new Error("Username already exists");
  }

  const role: AdminRole = input.role || "HR Manager";
  const id = await nextSeqId(db, "admin_users");
  const doc = {
    id,
    username,
    full_name: input.full_name?.trim() || username,
    role,
    password_hash: hashPassword(input.password),
    is_active: 1,
    last_login_at: null,
    created_at: nowTimestamp(),
  };
  await db.collection("admin_users").insertOne(doc);
  await logAudit(actor, "Create Admin User", username, `Role: ${role}`);
  return sanitizeAdminUser(doc);
}

export async function updateAdminUser(
  id: number,
  input: Partial<{
    username: string;
    full_name: string;
    role: AdminRole;
    password: string;
    is_active: number;
  }>,
  actor = "saud123"
): Promise<AdminUser> {
  const db = await getDb();
  const existing = await db
    .collection<AdminUser & { password_hash: string }>("admin_users")
    .findOne({ id }, { projection: { _id: 0 } });
  if (!existing) throw new Error("Admin user not found");

  const nextActive = input.is_active !== undefined ? (input.is_active ? 1 : 0) : existing.is_active;
  const nextRole = input.role || existing.role;

  // Prevent locking out the last active Super Admin
  if (existing.role === "Super Admin" && (nextActive === 0 || nextRole !== "Super Admin")) {
    const otherSupers = await db.collection("admin_users").countDocuments({
      role: "Super Admin",
      is_active: 1,
      id: { $ne: id },
    });
    if (otherSupers === 0) {
      throw new Error("Cannot disable or demote the last active Super Admin");
    }
  }

  const nextPasswordHash =
    input.password && input.password.trim().length > 0
      ? hashPassword(input.password.trim())
      : existing.password_hash;

  const nextUsername = input.username?.trim() || existing.username;
  const nextFullName = input.full_name !== undefined ? input.full_name.trim() : existing.full_name;

  await db.collection("admin_users").updateOne(
    { id },
    {
      $set: {
        username: nextUsername,
        full_name: nextFullName,
        role: nextRole,
        password_hash: nextPasswordHash,
        is_active: nextActive,
      },
    }
  );

  await logAudit(
    actor,
    "Update Admin User",
    nextUsername,
    input.password ? "Updated details & password" : "Updated user details"
  );

  const updated = await db
    .collection<AdminUser>("admin_users")
    .findOne({ id }, { projection: { _id: 0, password_hash: 0 } });
  return sanitizeAdminUser(updated!);
}

export async function deleteAdminUser(
  id: number,
  currentAdminId: number,
  actor = "saud123"
): Promise<void> {
  if (id === currentAdminId) {
    throw new Error("Cannot delete the currently logged-in admin account");
  }
  const db = await getDb();
  const existing = await db
    .collection<AdminUser>("admin_users")
    .findOne({ id }, { projection: { _id: 0 } });
  if (!existing) throw new Error("User not found");
  if (existing.role === "Super Admin") {
    const otherSupers = await db.collection("admin_users").countDocuments({
      role: "Super Admin",
      is_active: 1,
      id: { $ne: id },
    });
    if (otherSupers === 0) {
      throw new Error("Cannot delete the last Super Admin");
    }
  }
  await db.collection("admin_users").deleteOne({ id });
  await logAudit(actor, "Delete Admin User", existing.username, "Removed user account");
}

export async function getAppSettings(): Promise<AppSettings> {
  const db = await getDb();
  const rows = await db
    .collection<{ key: string; value: string }>("app_settings")
    .find({}, { projection: { _id: 0 } })
    .toArray();
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    company_name: map.get("company_name") || "ATYPICAL COFFEE SHOP",
    default_plan_year: Number(map.get("default_plan_year")) || 2026,
    doc_alert_window_days: Number(map.get("doc_alert_window_days")) || 90,
    allow_store_swaps: map.get("allow_store_swaps") !== "false",
  };
}

export async function updateAppSettings(
  input: Partial<AppSettings>,
  actor = "saud123"
): Promise<AppSettings> {
  const db = await getDb();
  const now = nowTimestamp();
  const upsert = async (key: string, value: string) => {
    await db
      .collection("app_settings")
      .updateOne({ key }, { $set: { key, value, updated_at: now } }, { upsert: true });
  };

  if (input.company_name !== undefined) {
    await upsert("company_name", input.company_name.trim() || "Saudi HR Portal");
  }
  if (input.default_plan_year !== undefined) {
    await upsert("default_plan_year", String(Number(input.default_plan_year) || 2026));
  }
  if (input.doc_alert_window_days !== undefined) {
    await upsert(
      "doc_alert_window_days",
      String(Math.max(7, Number(input.doc_alert_window_days) || 90))
    );
  }
  if (input.allow_store_swaps !== undefined) {
    await upsert("allow_store_swaps", input.allow_store_swaps ? "true" : "false");
  }
  await logAudit(actor, "Update Settings", "App Settings", JSON.stringify(input));
  return getAppSettings();
}
