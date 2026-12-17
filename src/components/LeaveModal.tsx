"use client";

import React, { useMemo, useState } from "react";
import { CalendarPlus, X } from "lucide-react";
import { calculateInclusiveDays } from "@/lib/saudi-hr";
import type { Employee, LeaveStatus, LeaveType } from "@/lib/types";

interface LeaveModalProps {
  initialEmployeeId: number | null;
  employees: Employee[];
  onClose: () => void;
  onSuccess: () => void;
}

export function LeaveModal({
  initialEmployeeId,
  employees,
  onClose,
  onSuccess,
}: LeaveModalProps) {
  const activeEmployees = employees.filter(
    (e) => e.status !== "Resigned" && e.status !== "Terminated"
  );
  const [employeeId, setEmployeeId] = useState<number>(
    initialEmployeeId || activeEmployees[0]?.id || 0
  );
  const [leaveType, setLeaveType] = useState<LeaveType>("Annual");
  const [startDate, setStartDate] = useState("2026-12-10");
  const [endDate, setEndDate] = useState("2026-12-20");
  const [status, setStatus] = useState<LeaveStatus>("Approved");
  const [exitReentry, setExitReentry] = useState(false);
  const [ticketProvided, setTicketProvided] = useState(false);
  const [relieverEmpNo, setRelieverEmpNo] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = useMemo(() => calculateInclusiveDays(startDate, endDate), [startDate, endDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: employeeId,
          leave_type: leaveType,
          start_date: startDate,
          end_date: endDate,
          days,
          status,
          exit_reentry_required: exitReentry,
          ticket_provided: ticketProvided,
          reliever_emp_no: relieverEmpNo,
          remarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record leave");
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <CalendarPlus className="h-5 w-5 text-teal-700" />
            <h3 className="text-base font-semibold text-slate-900">Record Leave / Vacation</h3>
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
              onChange={(e) => setEmployeeId(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.emp_no} — {emp.name} ({emp.current_store_name})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Leave Type</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Annual">Annual Leave (21/30d)</option>
                <option value="Sick">Sick Leave (Art. 117)</option>
                <option value="Hajj">Hajj Leave (10–15d)</option>
                <option value="Marriage">Marriage Leave (5d)</option>
                <option value="Bereavement">Bereavement Leave (5d)</option>
                <option value="Maternity">Maternity Leave (10w)</option>
                <option value="Paternity">Paternity Leave (3d)</option>
                <option value="Emergency">Emergency Leave</option>
                <option value="Unpaid">Unpaid Leave</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as LeaveStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Approved">Approved</option>
                <option value="Pending">Pending</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Start Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">End Date</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Calculated Days</label>
              <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-teal-800">
                {days} day{days === 1 ? "" : "s"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={exitReentry}
                onChange={(e) => setExitReentry(e.target.checked)}
                className="rounded border-slate-300 text-teal-700"
              />
              Exit / Re-Entry Visa Required (Muqeem)
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={ticketProvided}
                onChange={(e) => setTicketProvided(e.target.checked)}
                className="rounded border-slate-300 text-teal-700"
              />
              Air Ticket Provided
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Reliever / Cover Emp No.
              </label>
              <input
                value={relieverEmpNo}
                onChange={(e) => setRelieverEmpNo(e.target.value)}
                placeholder="e.g. EMP-1003"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Remarks</label>
              <input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Notes..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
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
              disabled={saving || days <= 0}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Leave Record"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
