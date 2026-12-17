"use client";

import React, { useState } from "react";
import { ArrowLeftRight, X } from "lucide-react";
import type { Department, Employee, Store } from "@/lib/types";

interface SwapModalProps {
  initialEmployee: Employee | null;
  employees: Employee[];
  stores: Store[];
  departments: Department[];
  onClose: () => void;
  onSuccess: () => void;
}

export function SwapModal({
  initialEmployee,
  employees,
  stores,
  departments,
  onClose,
  onSuccess,
}: SwapModalProps) {
  const activeStores = stores.filter((s) => s.is_active === 1);
  const activeDepts = departments.filter((d) => d.is_active === 1);
  const activeEmployees = employees.filter(
    (e) => e.status !== "Resigned" && e.status !== "Terminated"
  );

  const firstEmp = initialEmployee || activeEmployees[0] || null;
  const [employeeId, setEmployeeId] = useState<number>(firstEmp?.id || 0);
  const [mode, setMode] = useState<"temporary" | "permanent" | "two_way">("temporary");
  const [toStoreId, setToStoreId] = useState<number>(
    firstEmp?.current_store_id || activeStores[0]?.id || 1
  );
  const [toDepartmentId, setToDepartmentId] = useState<number>(
    firstEmp?.current_department_id || activeDepts[0]?.id || 1
  );
  const [swapWithEmployeeId, setSwapWithEmployeeId] = useState<number>(
    activeEmployees.find((e) => e.id !== firstEmp?.id)?.id || 0
  );
  const [twoWayPermanent, setTwoWayPermanent] = useState(false);
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedEmp = employees.find((e) => e.id === employeeId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          employeeId,
          toStoreId,
          toDepartmentId,
          swapWithEmployeeId,
          twoWayPermanent,
          effectiveDate,
          endDate: endDate || null,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Swap failed");
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Swap failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-teal-700" />
            <h3 className="text-base font-semibold text-slate-900">
              Store & Department Swap / Transfer
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">Employee</label>
            <select
              value={employeeId}
              onChange={(e) => {
                const id = Number(e.target.value);
                setEmployeeId(id);
                const emp = employees.find((x) => x.id === id);
                if (emp) {
                  setToStoreId(emp.current_store_id);
                  setToDepartmentId(emp.current_department_id);
                }
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.emp_no} — {emp.name} (Working: {emp.current_store_name} ·{" "}
                  {emp.current_department_name})
                </option>
              ))}
            </select>
            {selectedEmp && (
              <p className="mt-1 text-xs text-slate-500">
                Home: {selectedEmp.home_store_name} · {selectedEmp.home_department_name} | Currently
                at: <span className="font-medium text-slate-800">{selectedEmp.current_store_name}</span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Action Type</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["temporary", "Temporary Swap", "Keeps home store; marks working store"],
                  ["permanent", "Permanent Transfer", "Changes home & current store"],
                  ["two_way", "Swap Two Staff", "Exchanges two employees' stores"],
                ] as const
              ).map(([val, title, desc]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setMode(val)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    mode === val
                      ? "border-teal-700 bg-teal-50/70 ring-1 ring-teal-700"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">{title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500 leading-tight">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          {mode === "two_way" ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Swap With Employee
                </label>
                <select
                  value={swapWithEmployeeId}
                  onChange={(e) => setSwapWithEmployeeId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {activeEmployees
                    .filter((e) => e.id !== employeeId)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.emp_no} — {emp.name} (Working: {emp.current_store_name} ·{" "}
                        {emp.current_department_name})
                      </option>
                    ))}
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={twoWayPermanent}
                  onChange={(e) => setTwoWayPermanent(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                Make this two-way swap permanent (updates Home Store for both)
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Destination Store</label>
                <select
                  value={toStoreId}
                  onChange={(e) => setToStoreId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {activeStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Destination Department
                </label>
                <select
                  value={toDepartmentId}
                  onChange={(e) => setToDepartmentId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {activeDepts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Effective Date</label>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {(mode === "temporary" || (mode === "two_way" && !twoWayPermanent)) && (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Expected End Date (optional)
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Reason / Remarks</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Covering annual leave at Store 3"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !employeeId}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? "Applying..." : "Confirm Swap / Transfer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
