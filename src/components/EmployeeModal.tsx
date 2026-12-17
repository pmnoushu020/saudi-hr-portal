"use client";

import React, { useMemo, useState } from "react";
import { X, Save, Trash2, ArrowLeftRight, CalendarPlus, Award } from "lucide-react";
import type { Department, Employee, LeaveRecord, PerformanceReview, Store } from "@/lib/types";
import {
  calculateEOSB,
  calculateGOSI,
  calculateGrossSalary,
  computeEmployeeLeaveSummary,
  getAnnualLeaveEntitlement,
  getServiceYears,
} from "@/lib/saudi-hr";
import { ExpiryBadge, StatusBadge, formatSAR } from "./Badge";

interface EmployeeModalProps {
  employee: Employee | null;
  stores: Store[];
  departments: Department[];
  leaves: LeaveRecord[];
  performanceReviews: PerformanceReview[];
  onClose: () => void;
  onSaved: () => void;
  onOpenSwap: (emp: Employee) => void;
  onOpenAddLeave: (empId: number) => void;
  onOpenAddPerformance: (empId: number) => void;
}

type TabKey = "profile" | "documents" | "compensation" | "leaves" | "performance";

export function EmployeeModal({
  employee,
  stores,
  departments,
  leaves,
  performanceReviews,
  onClose,
  onSaved,
  onOpenSwap,
  onOpenAddLeave,
  onOpenAddPerformance,
}: EmployeeModalProps) {
  const isNew = !employee;
  const activeStores = stores.filter((s) => s.is_active === 1);
  const activeDepts = departments.filter((d) => d.is_active === 1);

  const [tab, setTab] = useState<TabKey>("profile");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    emp_no: employee?.emp_no || "",
    name: employee?.name || "",
    arabic_name: employee?.arabic_name || "",
    nationality: employee?.nationality || "Saudi Arabia",
    is_saudi: employee ? Boolean(employee.is_saudi) : true,
    gender: employee?.gender || "Male",
    mobile: employee?.mobile || "",
    email: employee?.email || "",
    emergency_contact: employee?.emergency_contact || "",
    job_title: employee?.job_title || "Store Associate",
    home_store_id: employee?.home_store_id || activeStores[0]?.id || stores[0]?.id || 1,
    home_department_id: employee?.home_department_id || activeDepts[0]?.id || departments[0]?.id || 1,
    joining_date: employee?.joining_date || new Date().toISOString().slice(0, 10),
    status: employee?.status || "Active",
    id_type: employee?.id_type || (employee?.is_saudi === 0 ? "Iqama" : "National ID"),
    id_number: employee?.id_number || "",
    id_expiry_date: employee?.id_expiry_date || "",
    passport_number: employee?.passport_number || "",
    passport_expiry_date: employee?.passport_expiry_date || "",
    contract_type: employee?.contract_type || "Limited",
    qiwa_contract_id: employee?.qiwa_contract_id || "",
    contract_start_date: employee?.contract_start_date || "",
    contract_expiry_date: employee?.contract_expiry_date || "",
    gosi_number: employee?.gosi_number || "",
    gosi_status: employee?.gosi_status || "Registered",
    medical_insurance_class: employee?.medical_insurance_class || "Class B",
    medical_insurance_expiry: employee?.medical_insurance_expiry || "",
    baladiya_card_number: employee?.baladiya_card_number || "",
    baladiya_issue_date: employee?.baladiya_issue_date || "",
    baladiya_expiry_date: employee?.baladiya_expiry_date || "",
    baladiya_municipality: employee?.baladiya_municipality || "",
    bank_name: employee?.bank_name || "",
    iban: employee?.iban || "",
    salary_payment_mode: employee?.salary_payment_mode || "WPS Bank Transfer",
    basic_salary: employee?.basic_salary ?? 3500,
    housing_allowance: employee?.housing_allowance ?? 875,
    transport_allowance: employee?.transport_allowance ?? 350,
    food_allowance: employee?.food_allowance ?? 0,
    other_allowance: employee?.other_allowance ?? 0,
    deductions: employee?.deductions ?? 0,
    annual_leave_override: employee?.annual_leave_override ?? "",
    leave_opening_balance: employee?.leave_opening_balance ?? 0,
    notes: employee?.notes || "",
  });

  const handleNationalityChange = (val: string) => {
    const saudi = val.toLowerCase().includes("saudi");
    setForm((f) => ({
      ...f,
      nationality: val,
      is_saudi: saudi,
      id_type: saudi ? "National ID" : "Iqama",
    }));
  };

  const serviceYears = useMemo(() => getServiceYears(form.joining_date), [form.joining_date]);
  const entitlement = useMemo(
    () =>
      getAnnualLeaveEntitlement(
        form.joining_date,
        form.annual_leave_override !== "" ? Number(form.annual_leave_override) : null
      ),
    [form.joining_date, form.annual_leave_override]
  );

  const compSummary = useMemo(() => {
    const gross = calculateGrossSalary({
      basic_salary: Number(form.basic_salary) || 0,
      housing_allowance: Number(form.housing_allowance) || 0,
      transport_allowance: Number(form.transport_allowance) || 0,
      food_allowance: Number(form.food_allowance) || 0,
      other_allowance: Number(form.other_allowance) || 0,
    });
    const gosi = calculateGOSI({
      basic_salary: Number(form.basic_salary) || 0,
      housing_allowance: Number(form.housing_allowance) || 0,
      is_saudi: form.is_saudi ? 1 : 0,
    });
    const deductions = Number(form.deductions) || 0;
    const net = Number((gross - gosi.employeeShare - deductions).toFixed(2));
    const eosbTermination = calculateEOSB(gross, serviceYears, "termination");
    const eosbResignation = calculateEOSB(gross, serviceYears, "resignation");
    return { gross, gosi, deductions, net, eosbTermination, eosbResignation };
  }, [form, serviceYears]);

  const empLeaves = useMemo(() => {
    if (!employee) return [];
    return leaves.filter((l) => l.employee_id === employee.id);
  }, [employee, leaves]);

  const empReviews = useMemo(() => {
    if (!employee) return [];
    return performanceReviews.filter((p) => p.employee_id === employee.id);
  }, [employee, performanceReviews]);

  const leaveSummary = useMemo(() => {
    if (!employee) return null;
    return computeEmployeeLeaveSummary(employee, leaves, 2026);
  }, [employee, leaves]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        is_saudi: form.is_saudi ? 1 : 0,
        id_expiry_date: form.id_expiry_date || null,
        passport_expiry_date: form.passport_expiry_date || null,
        contract_start_date: form.contract_start_date || null,
        contract_expiry_date: form.contract_expiry_date || null,
        medical_insurance_expiry: form.medical_insurance_expiry || null,
        baladiya_issue_date: form.baladiya_issue_date || null,
        baladiya_expiry_date: form.baladiya_expiry_date || null,
        basic_salary: Number(form.basic_salary) || 0,
        housing_allowance: Number(form.housing_allowance) || 0,
        transport_allowance: Number(form.transport_allowance) || 0,
        food_allowance: Number(form.food_allowance) || 0,
        other_allowance: Number(form.other_allowance) || 0,
        deductions: Number(form.deductions) || 0,
        annual_leave_override:
          form.annual_leave_override !== "" ? Number(form.annual_leave_override) : null,
        leave_opening_balance: Number(form.leave_opening_balance) || 0,
        ...(isNew
          ? {
              current_store_id: form.home_store_id,
              current_department_id: form.home_department_id,
            }
          : {}),
      };

      const res = await fetch(isNew ? "/api/employees" : `/api/employees/${employee.id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save employee");
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!employee) return;
    if (!window.confirm(`Delete ${employee.name} (${employee.emp_no})? This also removes their leave and transfer records.`)) {
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/employees/${employee.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Delete failed");
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setSaving(false);
    }
  };

  const isSwapped =
    employee &&
    (employee.current_store_id !== employee.home_store_id ||
      employee.current_department_id !== employee.home_department_id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/40 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900">
                {isNew ? "Add New Employee" : `${employee.name} (${employee.emp_no})`}
              </h2>
              {!isNew && <StatusBadge status={employee.status} />}
            </div>
            {!isNew && (
              <p className="mt-1 text-xs text-slate-500">
                Currently working at{" "}
                <span className="font-semibold text-slate-800">
                  {employee.current_store_name} · {employee.current_department_name}
                </span>
                {isSwapped && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800">
                    Swapped from {employee.home_store_name} · {employee.home_department_name}
                  </span>
                )}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!isNew && (
              <button
                type="button"
                onClick={() => onOpenSwap(employee)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Swap Store/Dept
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 px-6 gap-6 bg-slate-50/70">
          {(
            [
              ["profile", "Profile & Store"],
              ["documents", "Saudi Documents & GOSI"],
              ["compensation", "Salary, GOSI & EOSB"],
              ...(!isNew
                ? [
                    ["leaves", `Leaves (${empLeaves.length})`],
                    ["performance", `Performance (${empReviews.length})`],
                  ]
                : []),
            ] as Array<[TabKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`border-b-2 py-3 text-sm font-medium transition-colors ${
                tab === key
                  ? "border-teal-700 text-teal-800"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            {tab === "profile" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Emp No. *</label>
                  <input
                    required
                    value={form.emp_no}
                    onChange={(e) => setForm({ ...form, emp_no: e.target.value })}
                    placeholder="e.g. EMP-1008"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Employee Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Full name in English"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Arabic Name</label>
                  <input
                    value={form.arabic_name}
                    onChange={(e) => setForm({ ...form, arabic_name: e.target.value })}
                    placeholder="الاسم بالعربي"
                    dir="rtl"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Nationality</label>
                  <input
                    value={form.nationality}
                    onChange={(e) => handleNationalityChange(e.target.value)}
                    placeholder="Saudi Arabia / India / Pakistan..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Job Title</label>
                  <input
                    value={form.job_title}
                    onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Employment Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as Employee["status"] })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Probation">Probation</option>
                    <option value="Resigned">Resigned</option>
                    <option value="Terminated">Terminated</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Home Store</label>
                  <select
                    value={form.home_store_id}
                    onChange={(e) => setForm({ ...form, home_store_id: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code}){s.is_active ? "" : " [Inactive]"}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Home Department</label>
                  <select
                    value={form.home_department_id}
                    onChange={(e) => setForm({ ...form, home_department_id: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Joining Date</label>
                  <input
                    type="date"
                    value={form.joining_date}
                    onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Service: {serviceYears} yrs · Saudi Leave Entitlement: {entitlement} days/yr
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Mobile (+966)</label>
                  <input
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    placeholder="+9665..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Emergency Contact</label>
                  <input
                    value={form.emergency_contact}
                    onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    2026 Opening Leave Balance (Carry Forward)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={form.leave_opening_balance}
                    onChange={(e) =>
                      setForm({ ...form, leave_opening_balance: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Custom Annual Entitlement Override (optional)
                  </label>
                  <input
                    type="number"
                    value={form.annual_leave_override}
                    onChange={(e) => setForm({ ...form, annual_leave_override: e.target.value })}
                    placeholder={`Auto (${serviceYears >= 5 ? 30 : 21} days)`}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">HR Notes</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {tab === "documents" && (
              <div className="space-y-5">
                <div className="rounded-lg bg-slate-50 p-4 border border-slate-200 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">ID Type</label>
                    <select
                      value={form.id_type}
                      onChange={(e) => setForm({ ...form, id_type: e.target.value as "Iqama" | "National ID" })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Iqama">Iqama (Resident ID)</option>
                      <option value="National ID">Saudi National ID</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      {form.id_type} Number
                    </label>
                    <input
                      value={form.id_number}
                      onChange={(e) => setForm({ ...form, id_number: e.target.value })}
                      placeholder="10-digit ID / Iqama"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      {form.id_type} Expiry Date
                    </label>
                    <input
                      type="date"
                      value={form.id_expiry_date}
                      onChange={(e) => setForm({ ...form, id_expiry_date: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <div className="mt-1">
                      <ExpiryBadge date={form.id_expiry_date} />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Passport Number</label>
                    <input
                      value={form.passport_number}
                      onChange={(e) => setForm({ ...form, passport_number: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Passport Expiry Date</label>
                    <input
                      type="date"
                      value={form.passport_expiry_date}
                      onChange={(e) => setForm({ ...form, passport_expiry_date: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <div className="mt-1">
                      <ExpiryBadge date={form.passport_expiry_date} />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">Contract Type</label>
                    <select
                      value={form.contract_type}
                      onChange={(e) =>
                        setForm({ ...form, contract_type: e.target.value as Employee["contract_type"] })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="Limited">Limited (Fixed Term)</option>
                      <option value="Unlimited">Unlimited</option>
                      <option value="Part-Time">Part-Time</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Qiwa Contract Reference</label>
                    <input
                      value={form.qiwa_contract_id}
                      onChange={(e) => setForm({ ...form, qiwa_contract_id: e.target.value })}
                      placeholder="QW-..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Contract Start Date</label>
                    <input
                      type="date"
                      value={form.contract_start_date}
                      onChange={(e) => setForm({ ...form, contract_start_date: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Contract Expiry Date</label>
                    <input
                      type="date"
                      value={form.contract_expiry_date}
                      onChange={(e) => setForm({ ...form, contract_expiry_date: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <div className="mt-1">
                      <ExpiryBadge date={form.contract_expiry_date} />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">GOSI Number</label>
                    <input
                      value={form.gosi_number}
                      onChange={(e) => setForm({ ...form, gosi_number: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">GOSI Status</label>
                    <select
                      value={form.gosi_status}
                      onChange={(e) => setForm({ ...form, gosi_status: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="Registered">Registered</option>
                      <option value="Pending">Pending</option>
                      <option value="Exempt">Exempt</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Medical Insurance Class
                    </label>
                    <input
                      value={form.medical_insurance_class}
                      onChange={(e) => setForm({ ...form, medical_insurance_class: e.target.value })}
                      placeholder="VIP / Class A / Class B"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Medical Insurance Expiry
                    </label>
                    <input
                      type="date"
                      value={form.medical_insurance_expiry}
                      onChange={(e) =>
                        setForm({ ...form, medical_insurance_expiry: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Bank Name (WPS)</label>
                    <input
                      value={form.bank_name}
                      onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                      placeholder="Al Rajhi / SNB / Riyad Bank"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">IBAN (Mudad/WPS)</label>
                    <input
                      value={form.iban}
                      onChange={(e) => setForm({ ...form, iban: e.target.value })}
                      placeholder="SA..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>

                {/* Baladiya Card (Municipal Health Certificate) */}
                <div className="rounded-lg bg-teal-50/50 p-4 border border-teal-200 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-teal-900">
                    Baladiya Card (Municipal Health Certificate)
                  </h4>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Baladiya Card No.
                      </label>
                      <input
                        value={form.baladiya_card_number}
                        onChange={(e) =>
                          setForm({ ...form, baladiya_card_number: e.target.value })
                        }
                        placeholder="Card / Cert No."
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Issue Date</label>
                      <input
                        type="date"
                        value={form.baladiya_issue_date}
                        onChange={(e) =>
                          setForm({ ...form, baladiya_issue_date: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Expiry Date</label>
                      <input
                        type="date"
                        value={form.baladiya_expiry_date}
                        onChange={(e) =>
                          setForm({ ...form, baladiya_expiry_date: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <div className="mt-1">
                        <ExpiryBadge date={form.baladiya_expiry_date} />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Municipality</label>
                      <input
                        value={form.baladiya_municipality}
                        onChange={(e) =>
                          setForm({ ...form, baladiya_municipality: e.target.value })
                        }
                        placeholder="e.g. Riyadh Baladiya"
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === "compensation" && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Basic (SAR)</label>
                    <input
                      type="number"
                      value={form.basic_salary}
                      onChange={(e) => setForm({ ...form, basic_salary: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Housing (SAR)</label>
                    <input
                      type="number"
                      value={form.housing_allowance}
                      onChange={(e) =>
                        setForm({ ...form, housing_allowance: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Transport (SAR)</label>
                    <input
                      type="number"
                      value={form.transport_allowance}
                      onChange={(e) =>
                        setForm({ ...form, transport_allowance: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Food (SAR)</label>
                    <input
                      type="number"
                      value={form.food_allowance}
                      onChange={(e) => setForm({ ...form, food_allowance: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Other (SAR)</label>
                    <input
                      type="number"
                      value={form.other_allowance}
                      onChange={(e) => setForm({ ...form, other_allowance: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Deductions (SAR)</label>
                    <input
                      type="number"
                      value={form.deductions}
                      onChange={(e) => setForm({ ...form, deductions: Number(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Salary Payment Mode</label>
                  <select
                    value={form.salary_payment_mode}
                    onChange={(e) => setForm({ ...form, salary_payment_mode: e.target.value })}
                    className="mt-1 w-full sm:w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="WPS Bank Transfer">WPS Bank Transfer (Mudad)</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Monthly Salary & GOSI Breakdown
                    </h4>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-slate-600">Gross Monthly Salary</dt>
                        <dd className="font-semibold text-slate-900">{formatSAR(compSummary.gross)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-600">GOSI Contributory Wage</dt>
                        <dd className="text-slate-800">{formatSAR(compSummary.gosi.contributoryWage)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-600">
                          Employee GOSI ({form.is_saudi ? "9.75%" : "0%"})
                        </dt>
                        <dd className="text-rose-700">-{formatSAR(compSummary.gosi.employeeShare)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-600">
                          Employer GOSI ({form.is_saudi ? "11.75%" : "2%"})
                        </dt>
                        <dd className="text-slate-800">{formatSAR(compSummary.gosi.employerShare)}</dd>
                      </div>
                      {compSummary.deductions > 0 && (
                        <div className="flex justify-between">
                          <dt className="text-slate-600">Other Deductions</dt>
                          <dd className="text-rose-700">-{formatSAR(compSummary.deductions)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-slate-200 pt-2">
                        <dt className="font-medium text-slate-800">Estimated Net Take-Home</dt>
                        <dd className="font-semibold text-teal-800">
                          {formatSAR(compSummary.net)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-teal-50/50 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                      Saudi Labor Law EOSB (Gratuity) Estimate
                    </h4>
                    <p className="mt-1 text-xs text-slate-600">
                      Based on {serviceYears} years of service from {form.joining_date}
                    </p>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div>
                        <div className="flex justify-between">
                          <dt className="text-slate-700">Employer Termination / Contract End</dt>
                          <dd className="font-semibold text-slate-900">
                            {formatSAR(compSummary.eosbTermination.payableAward)}
                          </dd>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {compSummary.eosbTermination.multiplierNote}
                        </p>
                      </div>
                      <div className="border-t border-teal-200/70 pt-2">
                        <div className="flex justify-between">
                          <dt className="text-slate-700">Employee Resignation</dt>
                          <dd className="font-semibold text-teal-900">
                            {formatSAR(compSummary.eosbResignation.payableAward)}
                          </dd>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {compSummary.eosbResignation.multiplierNote}
                        </p>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>
            )}

            {tab === "leaves" && employee && leaveSummary && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="grid grid-cols-4 gap-5 text-center sm:text-left">
                    <div>
                      <p className="text-[11px] uppercase text-slate-500">Entitlement</p>
                      <p className="text-lg font-semibold text-slate-900">{leaveSummary.entitlement}d</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-slate-500">Opening</p>
                      <p className="text-lg font-semibold text-slate-900">{leaveSummary.opening}d</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-slate-500">Annual Used</p>
                      <p className="text-lg font-semibold text-amber-700">{leaveSummary.annualUsed}d</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-slate-500">Remaining</p>
                      <p className="text-lg font-semibold text-teal-700">{leaveSummary.remaining}d</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAddLeave(employee.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Record Leave
                  </button>
                </div>

                {empLeaves.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No leave records found for {employee.name}.
                  </p>
                ) : (
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2">Type</th>
                          <th className="px-3 py-2">Dates</th>
                          <th className="px-3 py-2">Days</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {empLeaves.map((lv) => (
                          <tr key={lv.id}>
                            <td className="px-3 py-2 font-medium text-slate-800">{lv.leave_type}</td>
                            <td className="px-3 py-2 text-slate-600">
                              {lv.start_date} → {lv.end_date}
                            </td>
                            <td className="px-3 py-2 font-medium">{lv.days}d</td>
                            <td className="px-3 py-2">
                              <StatusBadge status={lv.status} />
                            </td>
                            <td className="px-3 py-2 text-xs text-slate-500">{lv.remarks || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === "performance" && employee && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Performance Appraisals &amp; Store KPIs
                    </p>
                    <p className="text-xs text-slate-500">
                      Track overall rating (1–5), attendance %, sales target achievement %, and
                      customer service score.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAddPerformance(employee.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800"
                  >
                    <Award className="h-3.5 w-3.5" />
                    Add Review
                  </button>
                </div>

                {empReviews.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No performance reviews recorded yet for {employee.name}.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {empReviews.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-semibold text-slate-900">
                            {r.review_period} · {r.review_date}
                          </div>
                          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-semibold text-teal-800">
                            Rating: {r.rating} / 5
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-slate-600">
                          <div>Attendance: <strong>{r.attendance_score}%</strong></div>
                          <div>Sales Target: <strong>{r.sales_target_pct}%</strong></div>
                          <div>Service: <strong>{r.customer_service_score}/5</strong></div>
                        </div>
                        {(r.strengths || r.improvements || r.remarks) && (
                          <div className="border-t border-slate-100 pt-2 text-slate-600 space-y-0.5">
                            {r.strengths && <div><strong>Strengths:</strong> {r.strengths}</div>}
                            {r.improvements && <div><strong>Improve:</strong> {r.improvements}</div>}
                            {r.remarks && <div><strong>Remarks:</strong> {r.remarks}</div>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <div>
              {!isNew && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Employee
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : isNew ? "Create Employee" : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
