"use client";

import React, { useState } from "react";
import { Building2, MapPin, Pencil, Plus, Power, Trash2, Users } from "lucide-react";
import type { Department, Store } from "@/lib/types";

interface StoresDepartmentsPanelProps {
  stores: Store[];
  departments: Department[];
  onRefresh: () => void;
}

export function StoresDepartmentsPanel({
  stores,
  departments,
  onRefresh,
}: StoresDepartmentsPanelProps) {
  const [error, setError] = useState<string | null>(null);

  // Store Form State
  const [editingStoreId, setEditingStoreId] = useState<number | null>(null);
  const [storeForm, setStoreForm] = useState({
    code: "",
    name: "",
    location: "",
    city: "Riyadh",
    manager_name: "",
  });

  // Department Form State
  const [editingDeptId, setEditingDeptId] = useState<number | null>(null);
  const [deptForm, setDeptForm] = useState({
    code: "",
    name: "",
    description: "",
  });

  const resetStoreForm = () => {
    setEditingStoreId(null);
    setStoreForm({ code: "", name: "", location: "", city: "Riyadh", manager_name: "" });
  };

  const resetDeptForm = () => {
    setEditingDeptId(null);
    setDeptForm({ code: "", name: "", description: "" });
  };

  const saveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(
        editingStoreId ? `/api/stores/${editingStoreId}` : "/api/stores",
        {
          method: editingStoreId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(storeForm),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save store");
      resetStoreForm();
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save store");
    }
  };

  const toggleStoreActive = async (store: Store) => {
    setError(null);
    try {
      const res = await fetch(`/api/stores/${store.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: store.is_active ? 0 : 1 }),
      });
      if (!res.ok) throw new Error("Failed to toggle store");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to toggle store");
    }
  };

  const handleDeleteStore = async (store: Store) => {
    if (!window.confirm(`Delete "${store.name}"?`)) return;
    setError(null);
    try {
      const res = await fetch(`/api/stores/${store.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete store");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete store");
    }
  };

  const saveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(
        editingDeptId ? `/api/departments/${editingDeptId}` : "/api/departments",
        {
          method: editingDeptId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(deptForm),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save department");
      resetDeptForm();
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save department");
    }
  };

  const toggleDeptActive = async (dept: Department) => {
    setError(null);
    const res = await fetch(`/api/departments/${dept.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: dept.is_active ? 0 : 1 }),
    });
    if (res.ok) onRefresh();
  };

  const handleDeleteDept = async (dept: Department) => {
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    setError(null);
    try {
      const res = await fetch(`/api/departments/${dept.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete department");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete department");
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Stores Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Stores & Branches ({stores.filter((s) => s.is_active).length} Active)
            </h2>
            <p className="text-xs text-slate-500">
              Currently configured with Store 1–6. Add new stores, rename branches, or update cities
              and locations anytime.
            </p>
          </div>
        </div>

        <form
          onSubmit={saveStore}
          className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-6"
        >
          <input
            placeholder="Code (e.g. STR-07)"
            value={storeForm.code}
            onChange={(e) => setStoreForm({ ...storeForm, code: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Store Name * (e.g. Store 7)"
            value={storeForm.name}
            onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="City (e.g. Riyadh / Jeddah)"
            value={storeForm.city}
            onChange={(e) => setStoreForm({ ...storeForm, city: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Location / District"
            value={storeForm.location}
            onChange={(e) => setStoreForm({ ...storeForm, location: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Branch Manager"
            value={storeForm.manager_name}
            onChange={(e) => setStoreForm({ ...storeForm, manager_name: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              {editingStoreId ? "Update" : "Add Store"}
            </button>
            {editingStoreId && (
              <button
                type="button"
                onClick={resetStoreForm}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {stores.map((s) => (
            <div
              key={s.id}
              className={`rounded-xl border bg-white p-4 shadow-xs transition ${
                s.is_active ? "border-slate-200" : "border-slate-200 bg-slate-50/70 opacity-75"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{s.name}</h3>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-mono text-slate-600">
                        {s.code}
                      </span>
                    </div>
                    <p className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                      <MapPin className="h-3 w-3" />
                      {s.city}
                      {s.location ? ` · ${s.location}` : ""}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    s.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {s.is_active ? "Active" : "Inactive"}
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    Working: <strong className="text-slate-900">{s.working_employee_count ?? 0}</strong>
                  </span>
                  <span>
                    Home: <strong>{s.active_employee_count ?? 0}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Edit store name & location"
                    onClick={() => {
                      setEditingStoreId(s.id);
                      setStoreForm({
                        code: s.code,
                        name: s.name,
                        location: s.location,
                        city: s.city,
                        manager_name: s.manager_name,
                      });
                    }}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title={s.is_active ? "Deactivate store" : "Activate store"}
                    onClick={() => toggleStoreActive(s)}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete store"
                    onClick={() => handleDeleteStore(s)}
                    className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Departments Section */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Departments ({departments.filter((d) => d.is_active).length} Active)
          </h2>
          <p className="text-xs text-slate-500">
            Organize employees by store department. Add, rename, or retire departments anytime.
          </p>
        </div>

        <form
          onSubmit={saveDept}
          className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4"
        >
          <input
            placeholder="Code (e.g. DEPT-MKT)"
            value={deptForm.code}
            onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Department Name *"
            value={deptForm.name}
            onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Description"
            value={deptForm.description}
            onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-900"
            >
              <Plus className="h-4 w-4" />
              {editingDeptId ? "Update" : "Add Dept"}
            </button>
            {editingDeptId && (
              <button
                type="button"
                onClick={resetDeptForm}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-600"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Department Name</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Staff</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {departments.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{d.code}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{d.name}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{d.description || "—"}</td>
                  <td className="px-4 py-2.5 font-medium">{d.employee_count ?? 0}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        d.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {d.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDeptId(d.id);
                        setDeptForm({ code: d.code, name: d.name, description: d.description });
                      }}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleDeptActive(d)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDept(d)}
                      className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
