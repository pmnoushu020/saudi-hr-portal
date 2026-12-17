"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Building2,
  CalendarDays,
  CalendarPlus,
  Check,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  calculateGrossSalary,
  calculateNetSalary,
  computeEmployeeLeaveSummary,
} from "@/lib/saudi-hr";
import type {
  AdminUser,
  AppSettings,
  Department,
  DocumentAlert,
  Employee,
  LeaveRecord,
  PerformanceReview,
  Store,
  TransferHistory,
} from "@/lib/types";
import { AdminPanel } from "./AdminPanel";
import { ExpiryBadge, StatusBadge, formatSAR } from "./Badge";
import { EmployeeModal } from "./EmployeeModal";
import { ExcelPanel } from "./ExcelPanel";
import { LeaveModal } from "./LeaveModal";
import { PerformanceModal } from "./PerformanceModal";
import { StoresDepartmentsPanel } from "./StoresDepartmentsPanel";
import { SwapModal } from "./SwapModal";

export interface BootstrapData {
  stores: Store[];
  departments: Department[];
  employees: Employee[];
  leaves: LeaveRecord[];
  transfers: TransferHistory[];
  performance: PerformanceReview[];
  alerts: DocumentAlert[];
  holidays: Array<{ date: string; name: string; days: number }>;
  settings?: AppSettings;
}

type NavTab =
  | "overview"
  | "employees"
  | "vacation"
  | "performance"
  | "swaps"
  | "stores"
  | "excel"
  | "admin";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function HrPortal({
  initialData,
  currentUser,
}: {
  initialData: BootstrapData;
  currentUser: AdminUser;
}) {
  const [data, setData] = useState<BootstrapData>(initialData);
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [storeFilter, setStoreFilter] = useState<string>("all");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [natFilter, setNatFilter] = useState<"all" | "saudi" | "expat">("all");
  const [swappedOnly, setSwappedOnly] = useState(false);

  // Vacation sub-view
  const [vacationView, setVacationView] = useState<"matrix" | "records">("matrix");

  // Modals
  const [editingEmployee, setEditingEmployee] = useState<Employee | null | undefined>(undefined);
  const [swapEmployee, setSwapEmployee] = useState<Employee | null | undefined>(undefined);
  const [leaveEmployeeId, setLeaveEmployeeId] = useState<number | null | undefined>(undefined);
  const [perfEmployeeId, setPerfEmployeeId] = useState<number | null | undefined>(undefined);

  const refreshData = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/bootstrap", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/";
        return;
      }
      if (res.ok) {
        const next = (await res.json()) as BootstrapData;
        setData(next);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  };

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.employees.filter((emp) => {
      if (q) {
        const hay = [
          emp.emp_no,
          emp.name,
          emp.arabic_name,
          emp.id_number,
          emp.passport_number,
          emp.job_title,
          emp.nationality,
          emp.current_store_name,
          emp.current_department_name,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (storeFilter !== "all" && String(emp.current_store_id) !== storeFilter) return false;
      if (deptFilter !== "all" && String(emp.current_department_id) !== deptFilter) return false;
      if (natFilter === "saudi" && !emp.is_saudi) return false;
      if (natFilter === "expat" && emp.is_saudi) return false;
      if (
        swappedOnly &&
        emp.current_store_id === emp.home_store_id &&
        emp.current_department_id === emp.home_department_id
      ) {
        return false;
      }
      return true;
    });
  }, [data.employees, search, storeFilter, deptFilter, natFilter, swappedOnly]);

  const activeEmployees = useMemo(
    () => data.employees.filter((e) => e.status !== "Resigned" && e.status !== "Terminated"),
    [data.employees]
  );

  const swappedEmployees = useMemo(
    () =>
      activeEmployees.filter(
        (e) =>
          e.current_store_id !== e.home_store_id ||
          e.current_department_id !== e.home_department_id
      ),
    [activeEmployees]
  );

  const urgentAlerts = useMemo(
    () => data.alerts.filter((a) => a.severity === "expired" || a.severity === "critical" || a.severity === "warning"),
    [data.alerts]
  );

  const returnEmployeeHome = async (employeeId: number) => {
    const res = await fetch("/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "return_home", employeeId }),
    });
    if (res.ok) refreshData();
  };

  const updateLeaveStatus = async (id: number, status: LeaveRecord["status"]) => {
    const res = await fetch(`/api/leaves/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) refreshData();
  };

  const removeLeave = async (id: number) => {
    if (!window.confirm("Delete this leave record?")) return;
    const res = await fetch(`/api/leaves/${id}`, { method: "DELETE" });
    if (res.ok) refreshData();
  };

  const removePerformance = async (id: number) => {
    if (!window.confirm("Delete this performance review?")) return;
    const res = await fetch(`/api/performance/${id}`, { method: "DELETE" });
    if (res.ok) refreshData();
  };

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "overview", label: "Overview & Compliance", icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: "employees",
      label: "Employee Portal",
      icon: <Users className="h-4 w-4" />,
      badge: activeEmployees.length,
    },
    {
      id: "vacation",
      label: "2026 Vacation Plan",
      icon: <CalendarDays className="h-4 w-4" />,
      badge: data.leaves.length,
    },
    {
      id: "performance",
      label: "Performance & KPIs",
      icon: <Award className="h-4 w-4" />,
      badge: data.performance.length || undefined,
    },
    {
      id: "swaps",
      label: "Store & Dept Swaps",
      icon: <ArrowLeftRight className="h-4 w-4" />,
      badge: swappedEmployees.length || undefined,
    },
    {
      id: "stores",
      label: "Stores & Departments",
      icon: <Building2 className="h-4 w-4" />,
      badge: data.stores.filter((s) => s.is_active).length,
    },
    { id: "excel", label: "Excel Import / Export", icon: <FileSpreadsheet className="h-4 w-4" /> },
    { id: "admin", label: "Admin Control", icon: <ShieldCheck className="h-4 w-4" /> },
  ];

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-slate-200 bg-slate-900 text-slate-100 lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600 text-xs font-bold text-white">
                SA
              </span>
              <h1 className="text-sm font-semibold tracking-tight text-white">Saudi HR Portal</h1>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              {data.settings?.company_name || "Saudi HR Portal"} ·{" "}
              {data.stores.filter((s) => s.is_active).length} Stores
            </p>
          </div>
        </div>

        <nav className="flex overflow-x-auto p-3 gap-1 lg:flex-col">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center justify-between whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                activeTab === item.id
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span
                  className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    activeTab === item.id
                      ? "bg-teal-700 text-white"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="hidden lg:block p-4 mt-auto border-t border-slate-800 text-xs text-slate-400 space-y-2">
          <div className="flex items-center justify-between">
            <span>Saudi Nationals</span>
            <strong className="text-slate-200">
              {activeEmployees.filter((e) => e.is_saudi === 1).length}
            </strong>
          </div>
          <div className="flex items-center justify-between">
            <span>Expatriates (Iqama)</span>
            <strong className="text-slate-200">
              {activeEmployees.filter((e) => e.is_saudi === 0).length}
            </strong>
          </div>
          <div className="flex items-center justify-between">
            <span>Doc Alerts (≤90d)</span>
            <strong className={urgentAlerts.length ? "text-amber-400" : "text-emerald-400"}>
              {urgentAlerts.length}
            </strong>
          </div>
          <div className="pt-3 mt-2 border-t border-slate-800 flex items-center justify-between">
            <div className="min-w-0">
              <div className="truncate font-semibold text-white">{currentUser.username}</div>
              <div className="text-[10px] text-slate-400">{currentUser.role}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-6 py-3.5 backdrop-blur-xs">
          <div className="flex items-center gap-3 flex-1 min-w-[240px] max-w-md">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (activeTab === "overview") setActiveTab("employees");
                }}
                placeholder="Search Emp No., Name, Iqama, Passport, Store..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
              />
            </div>
            {refreshing && <span className="text-xs text-slate-400">Syncing...</span>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSwapEmployee(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Swap Store / Dept
            </button>
            <button
              type="button"
              onClick={() => setLeaveEmployeeId(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Add Leave
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("excel")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-teal-700" />
              Import Excel
            </button>
            <button
              type="button"
              onClick={() => setEditingEmployee(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Employee
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="lg:hidden inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 space-y-6">
          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* KPI Row */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Active Workforce</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{activeEmployees.length}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {activeEmployees.filter((e) => e.is_saudi === 1).length} Saudi ·{" "}
                    {activeEmployees.filter((e) => e.is_saudi === 0).length} Expat
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Active Stores</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {data.stores.filter((s) => s.is_active).length}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("stores")}
                    className="mt-1 text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    Add / rename stores →
                  </button>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Active Store Swaps</p>
                  <p className="mt-1 text-2xl font-bold text-amber-700">{swappedEmployees.length}</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("swaps")}
                    className="mt-1 text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    View working locations →
                  </button>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Document Alerts (≤90d)</p>
                  <p className="mt-1 text-2xl font-bold text-rose-700">{urgentAlerts.length}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Iqama, Baladiya, Passport, Qiwa, Insurance
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">2026 Leave Records</p>
                  <p className="mt-1 text-2xl font-bold text-teal-800">{data.leaves.length}</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("vacation")}
                    className="mt-1 text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    Open 2026 matrix →
                  </button>
                </div>
              </div>

              {/* Store Deployment Snapshot */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Store Deployment & Current Working Locations
                    </h2>
                    <p className="text-xs text-slate-500">
                      Shows where each employee is currently working (including temporary swaps).
                      Click any store to filter the directory.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {data.stores
                    .filter((s) => s.is_active)
                    .map((store) => {
                      const workingHere = activeEmployees.filter(
                        (e) => e.current_store_id === store.id
                      );
                      const swappedIn = workingHere.filter((e) => e.home_store_id !== store.id);
                      const swappedOut = activeEmployees.filter(
                        (e) => e.home_store_id === store.id && e.current_store_id !== store.id
                      );
                      return (
                        <div
                          key={store.id}
                          onClick={() => {
                            setStoreFilter(String(store.id));
                            setActiveTab("employees");
                          }}
                          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-teal-500"
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold text-slate-900">{store.name}</h3>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-mono text-slate-500">
                                  {store.code}
                                </span>
                              </div>
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                                <MapPin className="h-3 w-3" />
                                {store.city}
                                {store.location ? ` · ${store.location}` : ""}
                              </p>
                            </div>
                            <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                              {workingHere.length} Working
                            </span>
                          </div>
                          <div className="mt-3 space-y-1 text-xs text-slate-600">
                            {workingHere.slice(0, 4).map((e) => (
                              <div key={e.id} className="flex items-center justify-between">
                                <span className="truncate">
                                  <span className="font-mono text-[11px] text-slate-400">
                                    {e.emp_no}
                                  </span>{" "}
                                  {e.name}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {e.current_department_name}
                                  {e.home_store_id !== store.id && (
                                    <span className="ml-1 text-amber-700 font-medium">
                                      (from {e.home_store_name})
                                    </span>
                                  )}
                                </span>
                              </div>
                            ))}
                            {workingHere.length === 0 && (
                              <p className="text-slate-400 italic">No staff currently assigned</p>
                            )}
                          </div>
                          {(swappedIn.length > 0 || swappedOut.length > 0) && (
                            <div className="mt-3 flex gap-2 border-t border-slate-100 pt-2 text-[11px]">
                              {swappedIn.length > 0 && (
                                <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">
                                  +{swappedIn.length} swapped in
                                </span>
                              )}
                              {swappedOut.length > 0 && (
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                                  {swappedOut.length} swapped out
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </section>

              {/* Document Expiry & Holidays Row */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                <div className="xl:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-rose-600" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        Saudi Document Expiry Watchlist (Iqama, Baladiya, Passport, Qiwa, Insurance)
                      </h3>
                    </div>
                    <span className="text-xs text-slate-500">{urgentAlerts.length} action(s)</span>
                  </div>
                  {urgentAlerts.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500">
                      All active employee documents are valid beyond 90 days.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                          <tr>
                            <th className="px-3 py-2">Emp No.</th>
                            <th className="px-3 py-2">Employee</th>
                            <th className="px-3 py-2">Working Store</th>
                            <th className="px-3 py-2">Document</th>
                            <th className="px-3 py-2">Doc No.</th>
                            <th className="px-3 py-2">Expiry</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {urgentAlerts.slice(0, 8).map((a, idx) => (
                            <tr
                              key={`${a.employee_id}-${a.document_type}-${idx}`}
                              onClick={() => {
                                const emp = data.employees.find((e) => e.id === a.employee_id);
                                if (emp) setEditingEmployee(emp);
                              }}
                              className="cursor-pointer hover:bg-slate-50"
                            >
                              <td className="px-3 py-2 font-mono text-slate-600">{a.emp_no}</td>
                              <td className="px-3 py-2 font-medium text-slate-900">
                                {a.employee_name}
                              </td>
                              <td className="px-3 py-2 text-slate-600">{a.store_name}</td>
                              <td className="px-3 py-2 text-slate-700">{a.document_type}</td>
                              <td className="px-3 py-2 font-mono text-slate-500">
                                {a.document_number}
                              </td>
                              <td className="px-3 py-2">
                                <ExpiryBadge date={a.expiry_date} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">
                    2026 Saudi Official Holidays
                  </h3>
                  <div className="space-y-2.5">
                    {data.holidays.map((h) => (
                      <div
                        key={h.date}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-medium text-slate-900">{h.name}</div>
                          <div className="text-slate-500">{h.date}</div>
                        </div>
                        <span className="rounded-md bg-teal-50 px-2 py-0.5 font-semibold text-teal-800">
                          {h.days}d
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* EMPLOYEE PORTAL TAB */}
          {activeTab === "employees" && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={storeFilter}
                    onChange={(e) => setStoreFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="all">All Working Stores</option>
                    {data.stores.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.name} ({s.working_employee_count ?? 0})
                      </option>
                    ))}
                  </select>
                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="all">All Departments</option>
                    {data.departments.map((d) => (
                      <option key={d.id} value={String(d.id)}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={natFilter}
                    onChange={(e) => setNatFilter(e.target.value as "all" | "saudi" | "expat")}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="all">All Nationalities</option>
                    <option value="saudi">Saudi Nationals</option>
                    <option value="expat">Expatriates (Iqama)</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={swappedOnly}
                      onChange={(e) => setSwappedOnly(e.target.checked)}
                      className="rounded border-slate-300 text-teal-700"
                    />
                    Swapped Store/Dept Only
                  </label>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>
                    Showing <strong>{filteredEmployees.length}</strong> of {data.employees.length}{" "}
                    employees
                  </span>
                  {(storeFilter !== "all" || deptFilter !== "all" || natFilter !== "all" || swappedOnly || search) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStoreFilter("all");
                        setDeptFilter("all");
                        setNatFilter("all");
                        setSwappedOnly(false);
                        setSearch("");
                      }}
                      className="rounded bg-slate-100 px-2 py-1 text-slate-700 hover:bg-slate-200"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {/* Employee Master Table */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Emp No.</th>
                      <th className="px-4 py-3">Employee Name & Role</th>
                      <th className="px-4 py-3">Working Store & Dept</th>
                      <th className="px-4 py-3">Iqama / National ID</th>
                      <th className="px-4 py-3">Baladiya & Passport</th>
                      <th className="px-4 py-3">Salary (SAR)</th>
                      <th className="px-4 py-3">2026 Leave Balance</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEmployees.map((emp) => {
                      const isSwapped =
                        emp.current_store_id !== emp.home_store_id ||
                        emp.current_department_id !== emp.home_department_id;
                      const leaveSum = computeEmployeeLeaveSummary(emp, data.leaves, 2026);
                      const grossSal = calculateGrossSalary(emp);
                      const netSal = calculateNetSalary(emp);
                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {emp.emp_no}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setEditingEmployee(emp)}
                              className="text-left group"
                            >
                              <div className="font-semibold text-slate-900 group-hover:text-teal-700">
                                {emp.name}
                              </div>
                              <div className="text-xs text-slate-500">
                                {emp.job_title} · {emp.nationality}
                              </div>
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">
                              {emp.current_store_name}{" "}
                              <span className="text-slate-400">·</span>{" "}
                              <span className="text-slate-700">{emp.current_department_name}</span>
                            </div>
                            {isSwapped && (
                              <div className="mt-1 flex items-center gap-1.5">
                                <span className="inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                                  Swapped (Home: {emp.home_store_name} · {emp.home_department_name})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => returnEmployeeHome(emp.id)}
                                  title="Return to Home Store"
                                  className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Return
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="font-mono text-slate-800">
                              {emp.id_type}: {emp.id_number || "—"}
                            </div>
                            <div className="mt-1">
                              <ExpiryBadge date={emp.id_expiry_date} />
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="text-slate-700">
                              Baladiya:{" "}
                              <span className="font-mono">{emp.baladiya_card_number || "—"}</span>
                            </div>
                            <div className="mt-1">
                              <ExpiryBadge date={emp.baladiya_expiry_date} />
                            </div>
                            <div className="mt-1 text-[11px] text-slate-500">
                              PP: <span className="font-mono">{emp.passport_number || "—"}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap">
                            <div className="font-semibold text-slate-900">
                              {grossSal > 0 ? formatSAR(grossSal) : "—"}
                            </div>
                            {grossSal > 0 && (
                              <div className="text-[11px] text-slate-500">
                                Net: {formatSAR(netSal)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap">
                            <div className="font-semibold text-teal-800">
                              {leaveSum.remaining}d remaining
                            </div>
                            <div className="text-slate-500">
                              {leaveSum.annualUsed}d used / {leaveSum.totalAvailable}d avail
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <StatusBadge status={emp.status} />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                            <button
                              type="button"
                              onClick={() => setSwapEmployee(emp)}
                              title="Swap Store or Department"
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-amber-50 hover:border-amber-300"
                            >
                              Swap
                            </button>
                            <button
                              type="button"
                              onClick={() => setLeaveEmployeeId(emp.id)}
                              title="Add Leave"
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-teal-50 hover:border-teal-300"
                            >
                              Leave
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingEmployee(emp)}
                              className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
                            >
                              Profile
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredEmployees.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                          No employees match your filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2026 VACATION PLAN TAB */}
          {activeTab === "vacation" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setVacationView("matrix")}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                      vacationView === "matrix"
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    2026 Annual Vacation Matrix (Jan–Dec)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVacationView("records")}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                      vacationView === "records"
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Leave Requests & Details ({data.leaves.length})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={storeFilter}
                    onChange={(e) => setStoreFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="all">All Stores</option>
                    {data.stores.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <a
                    href="/api/excel/export?year=2026"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export 2026 Excel
                  </a>
                  <button
                    type="button"
                    onClick={() => setLeaveEmployeeId(null)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Record Leave
                  </button>
                </div>
              </div>

              {vacationView === "matrix" ? (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                      <tr>
                        <th className="sticky left-0 bg-slate-50 px-3 py-3">Emp No.</th>
                        <th className="px-3 py-3">Employee Name</th>
                        <th className="px-3 py-3">Working Store</th>
                        <th className="px-3 py-3 text-center">Quota</th>
                        <th className="px-3 py-3 text-center">Open</th>
                        <th className="px-3 py-3 text-center">Used</th>
                        <th className="px-3 py-3 text-center">Bal</th>
                        {MONTHS.map((m) => (
                          <th key={m} className="px-2.5 py-3 text-center">
                            {m}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredEmployees.map((emp) => {
                        const sum = computeEmployeeLeaveSummary(emp, data.leaves, 2026);
                        const empLeaves = data.leaves.filter(
                          (l) => l.employee_id === emp.id && l.year === 2026 && l.status !== "Rejected"
                        );
                        const monthMap = new Array<number>(12).fill(0);
                        for (const lv of empLeaves) {
                          const mIdx = Number(lv.start_date.slice(5, 7)) - 1;
                          if (mIdx >= 0 && mIdx < 12) monthMap[mIdx] += lv.days;
                        }
                        return (
                          <tr key={emp.id} className="hover:bg-slate-50/70">
                            <td className="sticky left-0 bg-white px-3 py-2.5 font-mono font-semibold text-slate-700 whitespace-nowrap">
                              {emp.emp_no}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setEditingEmployee(emp)}
                                className="font-medium text-slate-900 hover:text-teal-700"
                              >
                                {emp.name}
                              </button>
                            </td>
                            <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                              {emp.current_store_name}
                            </td>
                            <td className="px-3 py-2.5 text-center">{sum.entitlement}</td>
                            <td className="px-3 py-2.5 text-center text-slate-500">{sum.opening}</td>
                            <td className="px-3 py-2.5 text-center font-medium text-amber-700">
                              {sum.annualUsed}
                            </td>
                            <td className="px-3 py-2.5 text-center font-bold text-teal-800">
                              {sum.remaining}
                            </td>
                            {monthMap.map((days, idx) => (
                              <td key={idx} className="px-1.5 py-2 text-center">
                                {days > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setLeaveEmployeeId(emp.id)}
                                    className="inline-flex min-w-[28px] items-center justify-center rounded-md bg-teal-100 px-1.5 py-0.5 font-semibold text-teal-900 hover:bg-teal-200"
                                  >
                                    {days}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setLeaveEmployeeId(emp.id)}
                                    className="text-slate-300 hover:text-teal-700"
                                    title={`Add leave for ${emp.name}`}
                                  >
                                    ·
                                  </button>
                                )}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Emp No.</th>
                        <th className="px-4 py-3">Employee</th>
                        <th className="px-4 py-3">Store · Dept</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Dates</th>
                        <th className="px-4 py-3">Days</th>
                        <th className="px-4 py-3">Travel / Reliever</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.leaves.map((lv) => (
                        <tr key={lv.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-700">
                            {lv.emp_no}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            {lv.employee_name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {lv.current_store_name} · {lv.current_department_name}
                          </td>
                          <td className="px-4 py-3 font-medium">{lv.leave_type}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {lv.start_date} → {lv.end_date}
                          </td>
                          <td className="px-4 py-3 font-semibold">{lv.days}d</td>
                          <td className="px-4 py-3 text-slate-600">
                            <div className="flex flex-wrap gap-1">
                              {lv.exit_reentry_required === 1 && (
                                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                                  Exit/Re-Entry
                                </span>
                              )}
                              {lv.ticket_provided === 1 && (
                                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                                  Ticket
                                </span>
                              )}
                              {lv.reliever_emp_no && (
                                <span className="text-[11px] text-slate-500">
                                  Cover: {lv.reliever_emp_no}
                                </span>
                              )}
                            </div>
                            {lv.remarks && (
                              <div className="mt-0.5 text-[11px] text-slate-400">{lv.remarks}</div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={lv.status} />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                            {lv.status === "Pending" && (
                              <button
                                type="button"
                                onClick={() => updateLeaveStatus(lv.id, "Approved")}
                                title="Approve"
                                className="rounded p-1 text-emerald-700 hover:bg-emerald-50"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                            )}
                            {lv.status === "Approved" && (
                              <button
                                type="button"
                                onClick={() => updateLeaveStatus(lv.id, "Completed")}
                                className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                              >
                                Mark Completed
                              </button>
                            )}
                            {lv.status !== "Rejected" && (
                              <button
                                type="button"
                                onClick={() => updateLeaveStatus(lv.id, "Rejected")}
                                title="Reject"
                                className="rounded p-1 text-amber-700 hover:bg-amber-50"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeLeave(lv.id)}
                              title="Delete"
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SWAPS & TRANSFERS TAB */}
          {activeTab === "swaps" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Store & Department Swaps / Transfers
                  </h2>
                  <p className="text-xs text-slate-500">
                    Even for rare store or department swaps, HR can track exactly which store an
                    employee is currently working at and return them home in one click.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSwapEmployee(null)}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  New Swap / Transfer
                </button>
              </div>

              {/* Active Swaps */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-800">
                  Currently Swapped Staff ({swappedEmployees.length})
                </h3>
                {swappedEmployees.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                    All employees are currently working at their Home Store and Home Department.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {swappedEmployees.map((emp) => (
                      <div
                        key={emp.id}
                        className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 p-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-700">
                              {emp.emp_no}
                            </span>
                            <span className="font-semibold text-slate-900">{emp.name}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-700">
                            Home: <strong>{emp.home_store_name}</strong> ({emp.home_department_name})
                            {" → "}
                            Working at:{" "}
                            <strong className="text-amber-900">
                              {emp.current_store_name} ({emp.current_department_name})
                            </strong>
                          </p>
                          {(emp.swap_until_date || emp.swap_reason) && (
                            <p className="mt-1 text-[11px] text-slate-500">
                              {emp.swap_until_date ? `Until ${emp.swap_until_date}` : "Open-ended"}
                              {emp.swap_reason ? ` · ${emp.swap_reason}` : ""}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => returnEmployeeHome(emp.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Return Home
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Transfer History Log */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-800">
                  Swap & Transfer Audit Log ({data.transfers.length})
                </h3>
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Effective Date</th>
                        <th className="px-4 py-3">Employee</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">From</th>
                        <th className="px-4 py-3">To</th>
                        <th className="px-4 py-3">End Date</th>
                        <th className="px-4 py-3">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.transfers.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 whitespace-nowrap font-medium">
                            {t.effective_date}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-slate-500">{t.emp_no}</span>{" "}
                            <span className="font-semibold text-slate-900">{t.employee_name}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                              {t.transfer_type}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {t.from_store_name} · {t.from_department_name}
                          </td>
                          <td className="px-4 py-3 font-medium text-teal-800">
                            {t.to_store_name} · {t.to_department_name}
                          </td>
                          <td className="px-4 py-3 text-slate-500">{t.end_date || "—"}</td>
                          <td className="px-4 py-3 text-slate-600">{t.reason || "—"}</td>
                        </tr>
                      ))}
                      {data.transfers.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                            No store swaps or transfers recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PERFORMANCE TAB */}
          {activeTab === "performance" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Employee Performance &amp; Store KPIs
                  </h2>
                  <p className="text-xs text-slate-500">
                    Track appraisal ratings (1–5), attendance %, sales target achievement %, and
                    customer service scores across Store 1–6.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPerfEmployeeId(null)}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  <Award className="h-4 w-4" />
                  Add Performance Review
                </button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Period</th>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Store · Dept</th>
                      <th className="px-4 py-3">Overall Rating</th>
                      <th className="px-4 py-3">Attendance</th>
                      <th className="px-4 py-3">Sales Target</th>
                      <th className="px-4 py-3">Service</th>
                      <th className="px-4 py-3">Reviewer &amp; Notes</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.performance.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium whitespace-nowrap">
                          {p.review_period}
                          <div className="text-[11px] text-slate-400">{p.review_date}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-slate-500">{p.emp_no}</span>{" "}
                          <span className="font-semibold text-slate-900">{p.employee_name}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {p.current_store_name} · {p.current_department_name}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-semibold text-teal-800">
                            {p.rating} / 5
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium">{p.attendance_score}%</td>
                        <td className="px-4 py-3 font-medium">{p.sales_target_pct}%</td>
                        <td className="px-4 py-3 font-medium">{p.customer_service_score} / 5</td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>{p.reviewer_name}</div>
                          {p.remarks && <div className="text-[11px] text-slate-400">{p.remarks}</div>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => removePerformance(p.id)}
                            title="Delete review"
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {data.performance.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                          No performance reviews recorded yet. Click &ldquo;Add Performance
                          Review&rdquo; to evaluate an employee.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STORES & DEPARTMENTS TAB */}
          {activeTab === "stores" && (
            <StoresDepartmentsPanel
              stores={data.stores}
              departments={data.departments}
              onRefresh={refreshData}
            />
          )}

          {/* EXCEL TAB */}
          {activeTab === "excel" && <ExcelPanel onImported={refreshData} />}

          {/* ADMIN CONTROL TAB */}
          {activeTab === "admin" && (
            <AdminPanel currentUser={currentUser} onRefreshApp={refreshData} />
          )}
        </main>
      </div>

      {/* Modals */}
      {editingEmployee !== undefined && (
        <EmployeeModal
          employee={editingEmployee}
          stores={data.stores}
          departments={data.departments}
          leaves={data.leaves}
          performanceReviews={data.performance}
          onClose={() => setEditingEmployee(undefined)}
          onSaved={refreshData}
          onOpenSwap={(emp) => {
            setEditingEmployee(undefined);
            setSwapEmployee(emp);
          }}
          onOpenAddLeave={(empId) => {
            setEditingEmployee(undefined);
            setLeaveEmployeeId(empId);
          }}
          onOpenAddPerformance={(empId) => {
            setEditingEmployee(undefined);
            setPerfEmployeeId(empId);
          }}
        />
      )}

      {swapEmployee !== undefined && (
        <SwapModal
          initialEmployee={swapEmployee}
          employees={data.employees}
          stores={data.stores}
          departments={data.departments}
          onClose={() => setSwapEmployee(undefined)}
          onSuccess={refreshData}
        />
      )}

      {leaveEmployeeId !== undefined && (
        <LeaveModal
          initialEmployeeId={leaveEmployeeId}
          employees={data.employees}
          onClose={() => setLeaveEmployeeId(undefined)}
          onSuccess={refreshData}
        />
      )}

      {perfEmployeeId !== undefined && (
        <PerformanceModal
          initialEmployeeId={perfEmployeeId}
          employees={data.employees}
          onClose={() => setPerfEmployeeId(undefined)}
          onSuccess={refreshData}
        />
      )}
    </div>
  );
}
