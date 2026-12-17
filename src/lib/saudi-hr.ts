import type { DocumentAlert, Employee, LeaveRecord } from "./types";

export const SAUDI_HOLIDAYS_2026 = [
  { date: "2026-02-22", name: "Saudi Founding Day", days: 1 },
  { date: "2026-03-20", name: "Eid al-Fitr (Est. Private Sector)", days: 4 },
  { date: "2026-05-27", name: "Eid al-Adha / Arafat Day (Est.)", days: 4 },
  { date: "2026-09-23", name: "Saudi National Day (96th)", days: 1 },
];

export function parseISODate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  const d = new Date(trimmed.length === 10 ? `${trimmed}T00:00:00Z` : trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function diffDays(fromDate: Date, toDate: Date): number {
  const msPerDay = 1000 * 60 * 60 * 24;
  const utcFrom = Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), fromDate.getUTCDate());
  const utcTo = Date.UTC(toDate.getUTCFullYear(), toDate.getUTCMonth(), toDate.getUTCDate());
  return Math.floor((utcTo - utcFrom) / msPerDay);
}

export function calculateInclusiveDays(startDate: string, endDate: string): number {
  const s = parseISODate(startDate);
  const e = parseISODate(endDate);
  if (!s || !e) return 0;
  const days = diffDays(s, e) + 1;
  return days > 0 ? days : 0;
}

export function getServiceYears(joiningDate: string, refDate = new Date()): number {
  const join = parseISODate(joiningDate);
  if (!join) return 0;
  const days = diffDays(join, refDate);
  if (days <= 0) return 0;
  return Number((days / 365.25).toFixed(2));
}

/**
 * Saudi Labor Law Art. 109:
 * - 21 days for < 5 years of continuous service
 * - 30 days for >= 5 years of continuous service
 */
export function getAnnualLeaveEntitlement(
  joiningDate: string,
  overrideDays: number | null | undefined,
  refDate = new Date()
): number {
  if (overrideDays !== null && overrideDays !== undefined && overrideDays > 0) {
    return overrideDays;
  }
  const years = getServiceYears(joiningDate, refDate);
  return years >= 5 ? 30 : 21;
}

export function computeEmployeeLeaveSummary(
  emp: Employee,
  leaves: LeaveRecord[],
  year = 2026
) {
  const entitlement = getAnnualLeaveEntitlement(emp.joining_date, emp.annual_leave_override);
  const opening = emp.leave_opening_balance || 0;
  const yearLeaves = leaves.filter(
    (l) => l.employee_id === emp.id && l.year === year && l.status !== "Rejected"
  );
  const annualUsed = yearLeaves
    .filter((l) => l.leave_type === "Annual")
    .reduce((sum, l) => sum + (l.days || 0), 0);
  const sickUsed = yearLeaves
    .filter((l) => l.leave_type === "Sick")
    .reduce((sum, l) => sum + (l.days || 0), 0);
  const otherUsed = yearLeaves
    .filter((l) => l.leave_type !== "Annual" && l.leave_type !== "Sick")
    .reduce((sum, l) => sum + (l.days || 0), 0);
  const totalAvailable = entitlement + opening;
  const remaining = Number((totalAvailable - annualUsed).toFixed(1));

  return {
    entitlement,
    opening,
    totalAvailable,
    annualUsed,
    sickUsed,
    otherUsed,
    remaining,
  };
}

export function getExpirySeverity(
  expiryDate: string | null | undefined,
  refDate = new Date()
): { daysRemaining: number; severity: "expired" | "critical" | "warning" | "ok" } | null {
  const d = parseISODate(expiryDate);
  if (!d) return null;
  const daysRemaining = diffDays(refDate, d);
  if (daysRemaining < 0) return { daysRemaining, severity: "expired" };
  if (daysRemaining <= 30) return { daysRemaining, severity: "critical" };
  if (daysRemaining <= 90) return { daysRemaining, severity: "warning" };
  return { daysRemaining, severity: "ok" };
}

export function collectDocumentAlerts(employees: Employee[], refDate = new Date()): DocumentAlert[] {
  const alerts: DocumentAlert[] = [];

  for (const emp of employees) {
    if (emp.status === "Resigned" || emp.status === "Terminated") continue;

    const checks: Array<{
      type: DocumentAlert["document_type"];
      number: string;
      expiry: string | null;
    }> = [
      {
        type: "Iqama / National ID",
        number: emp.id_number || "—",
        expiry: emp.id_expiry_date,
      },
      {
        type: "Passport",
        number: emp.passport_number || "—",
        expiry: emp.passport_expiry_date,
      },
      {
        type: "Qiwa Contract",
        number: emp.qiwa_contract_id || emp.contract_type,
        expiry: emp.contract_expiry_date,
      },
      {
        type: "Medical Insurance",
        number: emp.medical_insurance_class || "Standard",
        expiry: emp.medical_insurance_expiry,
      },
      {
        type: "Baladiya Card",
        number: emp.baladiya_card_number || "Health Cert",
        expiry: emp.baladiya_expiry_date,
      },
    ];

    for (const chk of checks) {
      const status = getExpirySeverity(chk.expiry, refDate);
      if (!status || !chk.expiry) continue;
      alerts.push({
        employee_id: emp.id,
        emp_no: emp.emp_no,
        employee_name: emp.name,
        store_name: emp.current_store_name || "Unassigned",
        department_name: emp.current_department_name || "Unassigned",
        document_type: chk.type,
        document_number: chk.number,
        expiry_date: chk.expiry,
        days_remaining: status.daysRemaining,
        severity: status.severity,
      });
    }
  }

  return alerts.sort((a, b) => a.days_remaining - b.days_remaining);
}

export function calculateGrossSalary(
  emp: Pick<
    Employee,
    "basic_salary" | "housing_allowance" | "transport_allowance" | "food_allowance" | "other_allowance"
  >
): number {
  return (
    (emp.basic_salary || 0) +
    (emp.housing_allowance || 0) +
    (emp.transport_allowance || 0) +
    (emp.food_allowance || 0) +
    (emp.other_allowance || 0)
  );
}

export function calculateNetSalary(
  emp: Pick<
    Employee,
    | "basic_salary"
    | "housing_allowance"
    | "transport_allowance"
    | "food_allowance"
    | "other_allowance"
    | "deductions"
    | "is_saudi"
  >
): number {
  const gross = calculateGrossSalary(emp);
  const gosi = calculateGOSI(emp);
  return Number((gross - gosi.employeeShare - (emp.deductions || 0)).toFixed(2));
}

export function calculateGOSI(emp: Pick<Employee, "basic_salary" | "housing_allowance" | "is_saudi">) {
  const contributoryWage = Math.min(45000, (emp.basic_salary || 0) + (emp.housing_allowance || 0));
  if (emp.is_saudi) {
    const employeeShare = Number((contributoryWage * 0.0975).toFixed(2));
    const employerShare = Number((contributoryWage * 0.1175).toFixed(2));
    return {
      contributoryWage,
      employeeShare,
      employerShare,
      total: Number((employeeShare + employerShare).toFixed(2)),
    };
  }
  const employerShare = Number((contributoryWage * 0.02).toFixed(2));
  return {
    contributoryWage,
    employeeShare: 0,
    employerShare,
    total: employerShare,
  };
}

/**
 * Saudi Labor Law Articles 84 & 85 End-of-Service Benefit (EOSB)
 */
export function calculateEOSB(
  grossWage: number,
  yearsOfService: number,
  reason: "termination" | "resignation"
): { fullAward: number; payableAward: number; multiplierNote: string } {
  if (yearsOfService <= 0 || grossWage <= 0) {
    return { fullAward: 0, payableAward: 0, multiplierNote: "0 years of service" };
  }

  const firstFive = Math.min(yearsOfService, 5);
  const afterFive = Math.max(0, yearsOfService - 5);
  const fullAward = firstFive * (grossWage * 0.5) + afterFive * grossWage;

  if (reason === "termination") {
    return {
      fullAward: Number(fullAward.toFixed(2)),
      payableAward: Number(fullAward.toFixed(2)),
      multiplierNote: "Art. 84: 100% (Employer termination / contract completion)",
    };
  }

  let factor = 0;
  let note = "Art. 85: < 2 years resignation (0%)";
  if (yearsOfService >= 10) {
    factor = 1;
    note = "Art. 85: ≥ 10 years resignation (100%)";
  } else if (yearsOfService >= 5) {
    factor = 2 / 3;
    note = "Art. 85: 5–10 years resignation (2/3 of award)";
  } else if (yearsOfService >= 2) {
    factor = 1 / 3;
    note = "Art. 85: 2–5 years resignation (1/3 of award)";
  }

  return {
    fullAward: Number(fullAward.toFixed(2)),
    payableAward: Number((fullAward * factor).toFixed(2)),
    multiplierNote: note,
  };
}
