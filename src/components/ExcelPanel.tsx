"use client";

import React, { useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet, Trash2, Upload } from "lucide-react";
import { TARGET_FIELDS, type TargetFieldKey } from "@/lib/excel-fields";

interface ExcelPanelProps {
  onImported: () => void;
}

interface InspectResponse {
  sheetNames: string[];
  selectedSheet: string;
  headerRowIndex: number;
  headers: string[];
  suggestedMapping: Partial<Record<TargetFieldKey, string>>;
  monthColumns: Array<{ header: string; month: number }>;
  totalRows: number;
  rows: Record<string, unknown>[];
}

export function ExcelPanel({ onImported }: ExcelPanelProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [inspected, setInspected] = useState<InspectResponse | null>(null);
  const [mapping, setMapping] = useState<Partial<Record<TargetFieldKey, string>>>({});
  const [year, setYear] = useState(2026);
  const [replaceAll, setReplaceAll] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    createdEmployees: number;
    updatedEmployees: number;
    createdLeaves: number;
    skippedRows: number;
    errors: string[];
  } | null>(null);

  const inspectFile = async (file: File, sheetName?: string) => {
    setInspecting(true);
    setError(null);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (sheetName) formData.append("sheetName", sheetName);

      const res = await fetch("/api/excel/inspect", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to inspect Excel");
      setInspected(data);
      setMapping(data.suggestedMapping || {});
      if (/^\d{4}$/.test(data.selectedSheet)) {
        setYear(Number(data.selectedSheet));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to inspect file");
    } finally {
      setInspecting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    inspectFile(file);
  };

  const handleImport = async () => {
    if (!inspected) return;
    setImporting(true);
    setError(null);
    try {
      const res = await fetch("/api/excel/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: inspected.rows,
          mapping,
          monthColumns: inspected.monthColumns,
          year,
          replaceAll,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setImportResult(data);
      onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Upload className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-semibold text-slate-900">
                Import Excel (Vacation Plan.xlsx &amp; Saud.xlsx)
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Upload <code className="rounded bg-slate-100 px-1 py-0.5">Vacation Plan.xlsx</code>{" "}
                (sheet <code className="rounded bg-slate-100 px-1">2026</code>) for employees,
                joining dates &amp; leaves, then upload{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5">Saud.xlsx</code> to merge{" "}
                <strong>Salary</strong> and <strong>Baladiya Card</strong> details onto matching
                employees by Emp No. or Name.
              </p>
              <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800">
                <FileSpreadsheet className="h-4 w-4" />
                {inspecting ? "Reading Workbook..." : "Choose Excel File (.xlsx / .xls)"}
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              {selectedFile && (
                <p className="mt-2 text-xs text-slate-600">
                  Selected: <strong>{selectedFile.name}</strong>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Download className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h3 className="text-base font-semibold text-slate-900">
                Export 2026 HR & Vacation Plan Workbook
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Downloads an <code className="rounded bg-slate-100 px-1">.xlsx</code> workbook with
                sheet <code className="rounded bg-slate-100 px-1">2026</code> (all employee details,
                Iqama/Passport expiry, Jan–Dec leave summary), plus{" "}
                <strong>Leave Details</strong> and <strong>Store Swaps</strong> sheets.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <a
                  href="/api/excel/export?year=2026"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" />
                  Download Vacation-Plan-2026.xlsx
                </a>
                <button
                  type="button"
                  disabled={clearing}
                  onClick={async () => {
                    if (!window.confirm("Remove all employees, leave records, and swap history for a fresh start? Stores and departments will be kept.")) {
                      return;
                    }
                    setClearing(true);
                    setError(null);
                    try {
                      const res = await fetch("/api/reset-employees", { method: "POST" });
                      if (!res.ok) throw new Error("Failed to clear employees");
                      onImported();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Reset failed");
                    } finally {
                      setClearing(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {clearing ? "Clearing..." : "Clear All Employees (Fresh Start)"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {importResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            Excel Import Complete
          </div>
          <p className="mt-1 text-xs">
            Created <strong>{importResult.createdEmployees}</strong> employee(s), updated{" "}
            <strong>{importResult.updatedEmployees}</strong> employee(s), recorded{" "}
            <strong>{importResult.createdLeaves}</strong> leave entries, skipped{" "}
            <strong>{importResult.skippedRows}</strong> empty/incomplete row(s).
          </p>
          {importResult.errors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-amber-800">
              {importResult.errors.slice(0, 5).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {inspected && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h4 className="text-base font-semibold text-slate-900">
                Column Mapping & Preview ({inspected.totalRows} rows found)
              </h4>
              <p className="text-xs text-slate-500">
                Detected header row #{inspected.headerRowIndex}
                {inspected.monthColumns.length > 0 &&
                  ` · Detected ${inspected.monthColumns.length} monthly vacation columns (${inspected.monthColumns
                    .map((m) => m.header)
                    .join(", ")})`}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500">Sheet</label>
                <select
                  value={inspected.selectedSheet}
                  onChange={(e) => selectedFile && inspectFile(selectedFile, e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  {inspected.sheetNames.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500">Plan Year</label>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) || 2026)}
                  className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div className="flex flex-col items-end gap-1">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceAll}
                    onChange={(e) => setReplaceAll(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700"
                  />
                  Fresh Start (replace existing employees)
                </label>
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={importing || (!mapping.emp_no && !mapping.name)}
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {importing ? "Importing..." : `Import ${inspected.totalRows} Rows`}
                </button>
              </div>
            </div>
          </div>

          {/* Mapping Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TARGET_FIELDS.map((tf) => (
              <div key={tf.key}>
                <label className="block text-xs font-medium text-slate-700">
                  {tf.label} {tf.required && <span className="text-red-600">*</span>}
                </label>
                <select
                  value={mapping[tf.key] || ""}
                  onChange={(e) =>
                    setMapping((prev) => ({
                      ...prev,
                      [tf.key]: e.target.value || undefined,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="">— Ignore / Not in file —</option>
                  {inspected.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {/* Preview Table */}
          <div>
            <h5 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              First 5 Rows Preview
            </h5>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                  <tr>
                    {inspected.headers.map((h) => (
                      <th key={h} className="whitespace-nowrap px-3 py-2">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspected.rows.slice(0, 5).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {inspected.headers.map((h) => (
                        <td key={h} className="whitespace-nowrap px-3 py-2 text-slate-700">
                          {String(row[h] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
