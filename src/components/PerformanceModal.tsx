"use client";

import React, { useState } from "react";
import { Award, X } from "lucide-react";
import type { Employee } from "@/lib/types";

interface PerformanceModalProps {
  initialEmployeeId: number | null;
  employees: Employee[];
  onClose: () => void;
  onSuccess: () => void;
}

export function PerformanceModal({
  initialEmployeeId,
  employees,
  onClose,
  onSuccess,
}: PerformanceModalProps) {
  const activeEmployees = employees.filter(
    (e) => e.status !== "Resigned" && e.status !== "Terminated"
  );
  const [employeeId, setEmployeeId] = useState<number>(
    initialEmployeeId || activeEmployees[0]?.id || 0
  );
  const [reviewPeriod, setReviewPeriod] = useState("2026 Q4");
  const [reviewDate, setReviewDate] = useState(new Date().toISOString().slice(0, 10));
  const [rating, setRating] = useState(4.5);
  const [attendanceScore, setAttendanceScore] = useState(96);
  const [salesTargetPct, setSalesTargetPct] = useState(105);
  const [customerServiceScore, setCustomerServiceScore] = useState(4.5);
  const [reviewerName, setReviewerName] = useState("Store Manager");
  const [strengths, setStrengths] = useState("");
  const [improvements, setImprovements] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/performance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: employeeId,
          review_period: reviewPeriod,
          review_date: reviewDate,
          rating,
          attendance_score: attendanceScore,
          sales_target_pct: salesTargetPct,
          customer_service_score: customerServiceScore,
          reviewer_name: reviewerName,
          strengths,
          improvements,
          remarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save review");
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-teal-700" />
            <h3 className="text-base font-semibold text-slate-900">
              Record Employee Performance Review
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

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Period</label>
              <input
                value={reviewPeriod}
                onChange={(e) => setReviewPeriod(e.target.value)}
                placeholder="2026 Q4"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Review Date</label>
              <input
                type="date"
                value={reviewDate}
                onChange={(e) => setReviewDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Reviewer</label>
              <input
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Overall (1–5)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Attendance (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={attendanceScore}
                onChange={(e) => setAttendanceScore(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Sales Target (%)</label>
              <input
                type="number"
                min="0"
                value={salesTargetPct}
                onChange={(e) => setSalesTargetPct(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Service (1–5)</label>
              <input
                type="number"
                step="0.1"
                min="1"
                max="5"
                value={customerServiceScore}
                onChange={(e) => setCustomerServiceScore(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Key Strengths</label>
              <input
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                placeholder="e.g. Punctual, strong POS accuracy"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Areas to Improve</label>
              <input
                value={improvements}
                onChange={(e) => setImprovements(e.target.value)}
                placeholder="e.g. Inventory tagging"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Remarks</label>
            <input
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Bonus / promotion / training recommendation..."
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
              {saving ? "Saving..." : "Save Review"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
