"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  Download,
  KeyRound,
  Plus,
  Power,
  Save,
  Settings,
  Shield,
  Trash2,
  UserCog,
} from "lucide-react";
import type { AdminRole, AdminUser, AppSettings, AuditLog } from "@/lib/types";

interface AdminPanelProps {
  currentUser: AdminUser;
  onRefreshApp: () => void;
}

interface AdminOverview {
  adminUsers: AdminUser[];
  settings: AppSettings;
  auditLogs: AuditLog[];
  stats: {
    employees: number;
    stores: number;
    departments: number;
    leaves: number;
    transfers: number;
    performance: number;
  };
}

export function AdminPanel({ currentUser, onRefreshApp }: AdminPanelProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // New user form
  const [newUser, setNewUser] = useState({
    username: "",
    full_name: "",
    role: "HR Manager" as AdminRole,
    password: "",
  });

  // Password reset inline state
  const [pwEditUserId, setPwEditUserId] = useState<number | null>(null);
  const [pwValue, setPwValue] = useState("");

  // Settings form
  const [settingsForm, setSettingsForm] = useState<AppSettings>({
    company_name: "ATYPICAL COFFEE SHOP",
    default_plan_year: 2026,
    doc_alert_window_days: 90,
    allow_store_swaps: true,
  });

  const isSuperAdmin = currentUser.role === "Super Admin";

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load admin overview");
      setOverview(data);
      setSettingsForm(data.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin overview");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUser),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create user");
      setNewUser({ username: "", full_name: "", role: "HR Manager", password: "" });
      setNotice(`Created admin account "${data.username}" (${data.role}).`);
      loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    }
  };

  const handleToggleUserActive = async (u: AdminUser) => {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: u.is_active ? 0 : 1 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update user");
      setNotice(`Updated status for "${u.username}".`);
      loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleRoleChange = async (u: AdminUser, role: AdminRole) => {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to change role");
      setNotice(`Updated role for "${u.username}" to ${role}.`);
      loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleResetPassword = async (userId: number, username: string) => {
    if (!pwValue.trim() || pwValue.trim().length < 4) {
      setError("Password must be at least 4 characters");
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: pwValue.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update password");
      setPwEditUserId(null);
      setPwValue("");
      setNotice(`Password updated for "${username}".`);
      loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password update failed");
    }
  };

  const handleDeleteUser = async (u: AdminUser) => {
    if (!window.confirm(`Delete admin account "${u.username}"?`)) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete user");
      setNotice(`Deleted "${u.username}".`);
      loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      setNotice("Portal settings saved.");
      loadOverview();
      onRefreshApp();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    }
  };

  if (loading && !overview) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading Admin Control Portal...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          {notice}
        </div>
      )}

      {/* System Database Stats & Backup */}
      {overview && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Database className="h-4 w-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                System Control &amp; Database Overview
              </h2>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 text-center">
              {[
                ["Employees", overview.stats.employees],
                ["Stores", overview.stats.stores],
                ["Depts", overview.stats.departments],
                ["Leaves", overview.stats.leaves],
                ["Swaps", overview.stats.transfers],
                ["Reviews", overview.stats.performance],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <div className="text-lg font-bold text-slate-900">{val}</div>
                  <div className="text-[11px] text-slate-500">{label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-teal-700" />
                <h3 className="text-sm font-semibold text-slate-900">Database Backup</h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Download a full JSON snapshot of all employees, leaves, stores, swaps, performance
                reviews, and settings.
              </p>
            </div>
            <a
              href="/api/admin/backup"
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              Download Full Backup (.json)
            </a>
          </div>
        </div>
      )}

      {/* Company & Application Settings */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-teal-700" />
            <h3 className="text-base font-semibold text-slate-900">
              Application &amp; Policy Settings
            </h3>
          </div>
          {!isSuperAdmin && (
            <span className="text-xs text-amber-700">Read-only (Super Admin required to edit)</span>
          )}
        </div>

        <form onSubmit={handleSaveSettings} className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Company Name</label>
            <input
              disabled={!isSuperAdmin}
              value={settingsForm.company_name}
              onChange={(e) => setSettingsForm({ ...settingsForm, company_name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Default Plan Year</label>
            <input
              type="number"
              disabled={!isSuperAdmin}
              value={settingsForm.default_plan_year}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, default_plan_year: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Document Expiry Alert Window (Days)
            </label>
            <input
              type="number"
              disabled={!isSuperAdmin}
              value={settingsForm.doc_alert_window_days}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, doc_alert_window_days: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div className="flex flex-col justify-between">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 mt-6">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={settingsForm.allow_store_swaps}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, allow_store_swaps: e.target.checked })
                }
                className="rounded border-slate-300 text-teal-700"
              />
              Enable Store &amp; Dept Swaps
            </label>
            {isSuperAdmin && (
              <button
                type="submit"
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Save className="h-3.5 w-3.5" />
                Save Settings
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Admin & HR User Accounts */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <UserCog className="h-4 w-4 text-teal-700" />
          <h3 className="text-base font-semibold text-slate-900">
            Admin &amp; HR Portal User Accounts
          </h3>
        </div>

        {isSuperAdmin && (
          <form
            onSubmit={handleCreateUser}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-5"
          >
            <input
              required
              placeholder="Username *"
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              placeholder="Full Name"
              value={newUser.full_name}
              onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value as AdminRole })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="Super Admin">Super Admin</option>
              <option value="HR Manager">HR Manager</option>
              <option value="Store Viewer">Store Viewer (Read-Only)</option>
            </select>
            <input
              required
              type="password"
              placeholder="Password *"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Add User
            </button>
          </form>
        )}

        {overview && (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  {isSuperAdmin && <th className="px-4 py-3 text-right">Controls</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.adminUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {u.username}
                      {u.id === currentUser.id && (
                        <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-sans text-teal-800">
                          You
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{u.full_name}</td>
                    <td className="px-4 py-3">
                      {isSuperAdmin ? (
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u, e.target.value as AdminRole)}
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          <option value="Super Admin">Super Admin</option>
                          <option value="HR Manager">HR Manager</option>
                          <option value="Store Viewer">Store Viewer</option>
                        </select>
                      ) : (
                        u.role
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          u.is_active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {u.is_active ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{u.last_login_at || "Never"}</td>
                    {isSuperAdmin && (
                      <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                        {pwEditUserId === u.id ? (
                          <span className="inline-flex items-center gap-1">
                            <input
                              type="password"
                              placeholder="New password"
                              value={pwValue}
                              onChange={(e) => setPwValue(e.target.value)}
                              className="w-32 rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleResetPassword(u.id, u.username)}
                              className="rounded bg-teal-700 px-2 py-1 text-xs text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPwEditUserId(null);
                                setPwValue("");
                              }}
                              className="rounded border border-slate-300 px-2 py-1 text-xs"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              title="Change password"
                              onClick={() => {
                                setPwEditUserId(u.id);
                                setPwValue("");
                              }}
                              className="rounded border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-100"
                            >
                              <KeyRound className="inline h-3.5 w-3.5 mr-1" />
                              Password
                            </button>
                            <button
                              type="button"
                              title={u.is_active ? "Disable user" : "Enable user"}
                              onClick={() => handleToggleUserActive(u)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
                            >
                              <Power className="h-3.5 w-3.5" />
                            </button>
                            {u.id !== currentUser.id && (
                              <button
                                type="button"
                                title="Delete user"
                                onClick={() => handleDeleteUser(u)}
                                className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Audit Activity Log */}
      {overview && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-teal-700" />
            <h3 className="text-base font-semibold text-slate-900">
              Admin &amp; HR Audit Log ({overview.auditLogs.length})
            </h3>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Timestamp (UTC)</th>
                  <th className="px-4 py-2.5">Admin User</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Target</th>
                  <th className="px-4 py-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 font-mono text-slate-500 whitespace-nowrap">
                      {log.created_at}
                    </td>
                    <td className="px-4 py-2 font-semibold text-slate-800">{log.actor}</td>
                    <td className="px-4 py-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-700">{log.target || "—"}</td>
                    <td className="px-4 py-2 text-slate-500">{log.details || "—"}</td>
                  </tr>
                ))}
                {overview.auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                      No audit activity recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
