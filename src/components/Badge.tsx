"use client";

import React from "react";
import { getExpirySeverity } from "@/lib/saudi-hr";

export function formatSAR(amount: number | null | undefined): string {
  const n = Number(amount || 0);
  return `SAR ${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function ExpiryBadge({
  date,
  label,
}: {
  date: string | null | undefined;
  label?: string;
}) {
  if (!date) {
    return (
      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
        {label ? `${label}: —` : "Not set"}
      </span>
    );
  }
  const res = getExpirySeverity(date);
  if (!res) {
    return (
      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
        {date}
      </span>
    );
  }

  const styles = {
    expired: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20",
    critical: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
    warning: "bg-yellow-50 text-yellow-800 ring-1 ring-inset ring-yellow-600/20",
    ok: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  }[res.severity];

  const suffix =
    res.daysRemaining < 0
      ? `Expired ${Math.abs(res.daysRemaining)}d ago`
      : res.daysRemaining <= 90
        ? `${res.daysRemaining}d left`
        : "Valid";

  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${styles}`}>
      <span>{date}</span>
      <span className="opacity-80">({suffix})</span>
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    "On Leave": "bg-sky-50 text-sky-700 ring-sky-600/20",
    Probation: "bg-amber-50 text-amber-700 ring-amber-600/20",
    Resigned: "bg-slate-100 text-slate-600 ring-slate-500/20",
    Terminated: "bg-red-50 text-red-700 ring-red-600/20",
    Approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    Pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
    Completed: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
    Rejected: "bg-red-50 text-red-700 ring-red-600/20",
  };
  const cls = map[status] || "bg-slate-100 text-slate-700 ring-slate-500/20";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {status}
    </span>
  );
}
