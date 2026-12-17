import * as XLSX from "xlsx";
import {
  clearAllEmployeesAndLeaves,
  createDepartment,
  createEmployee,
  createLeave,
  createStore,
  listDepartments,
  listEmployees,
  listLeaves,
  listStores,
  listTransferHistory,
  updateEmployee,
} from "./hr-service";
import { calculateGrossSalary, calculateNetSalary, computeEmployeeLeaveSummary } from "./saudi-hr";
import type { Employee, LeaveType } from "./types";

import { TARGET_FIELDS, type TargetFieldKey } from "./excel-fields";

export { TARGET_FIELDS, type TargetFieldKey };

const HEADER_ALIASES: Record<TargetFieldKey, string[]> = {
  emp_no: ["emp no", "empno", "employee no", "emp id", "employee id", "staff id", "id no", "badge", "code"],
  name: ["employee name", "emp name", "full name", "staff name", "name"],
  arabic_name: ["arabic name", "name arabic"],
  nationality: ["nationality", "nat", "country"],
  job_title: ["job title", "designation", "position", "role", "title", "occupation", "profession"],
  store: ["store", "branch", "location", "outlet", "shop", "site", "work location"],
  department: ["department", "dept", "section", "division"],
  joining_date: ["joining date", "join date", "doj", "date of join", "hire date", "start date"],
  status: ["status", "emp status", "employment status"],
  mobile: ["mobile", "phone", "contact", "tel", "cell"],
  email: ["email", "e-mail", "mail"],
  id_number: ["iqama", "iqama no", "iqama number", "national id", "id number", "resident id", "saudi id"],
  id_expiry_date: ["iqama expiry", "iqama exp", "id expiry", "id exp", "iqama end"],
  passport_number: ["passport", "passport no", "passport number", "pp no"],
  passport_expiry_date: ["passport expiry", "passport exp", "pp expiry", "pp exp"],
  contract_type: ["contract type"],
  qiwa_contract_id: ["qiwa", "qiwa id", "contract id", "contract no"],
  contract_expiry_date: ["contract expiry", "contract end", "contract exp"],
  gosi_number: ["gosi", "gosi no", "gosi number"],
  medical_insurance_expiry: ["insurance expiry", "medical expiry", "insurance exp"],
  baladiya_card_number: ["baladiya", "baladiya no", "baladiya number", "baladiya card", "health card", "health cert", "health certificate", "municipality card"],
  baladiya_issue_date: ["baladiya issue", "health card issue", "issue date"],
  baladiya_expiry_date: ["baladiya expiry", "baladiya exp", "health card expiry", "health expiry", "card expiry"],
  baladiya_municipality: ["municipality", "baladiya city", "baladiya branch"],
  basic_salary: ["basic", "basic salary", "basic pay"],
  housing_allowance: ["housing", "housing allowance", "hra"],
  transport_allowance: ["transport", "transport allowance", "ta"],
  food_allowance: ["food", "food allowance", "meal allowance"],
  other_allowance: ["other allowance", "allowance", "other"],
  deductions: ["deduction", "deductions", "loan", "advance"],
  total_salary: ["total salary", "gross salary", "salary", "net salary", "monthly salary", "package"],
  bank_name: ["bank", "bank name"],
  iban: ["iban", "account no", "bank account"],
  salary_payment_mode: ["payment mode", "pay mode", "wps", "salary mode"],
  annual_leave_override: ["entitlement", "annual entitlement", "annual leave", "leave quota", "eligible days"],
  leave_opening_balance: ["opening balance", "balance", "leave balance", "remaining", "carry forward", "cf"],
  leave_type: ["leave type", "vacation type", "type of leave"],
  leave_start: ["leave start", "vacation start", "start date", "from date", "from", "leave from", "departure"],
  leave_end: ["leave end", "vacation end", "end date", "to date", "to", "leave to", "return date"],
  leave_days: ["leave days", "days", "total days", "duration", "vacation days", "no of days"],
  remarks: ["remarks", "notes", "comment", "comments", "reason"],
};

const MONTH_NAMES = [
  "jan", "feb", "mar", "apr", "may", "jun",
  "jul", "aug", "sep", "oct", "nov", "dec",
];

function normalizeHeader(h: unknown): string {
  return String(h ?? "")
    .toLowerCase()
    .replace(/[._\-:/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectMonthColumn(header: string): number | null {
  const norm = normalizeHeader(header);
  for (let i = 0; i < MONTH_NAMES.length; i++) {
    const m = MONTH_NAMES[i];
    if (
      norm === m ||
      norm.startsWith(`${m} `) ||
      norm.startsWith(
        [
          "january",
          "february",
          "march",
          "april",
          "may",
          "june",
          "july",
          "august",
          "september",
          "october",
          "november",
          "december",
        ][i]
      )
    ) {
      return i + 1;
    }
  }
  return null;
}

function suggestField(header: string): TargetFieldKey | "" {
  const norm = normalizeHeader(header);
  if (!norm) return "";
  // Exact match first
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as Array<[TargetFieldKey, string[]]>) {
    if (aliases.some((a) => norm === a)) return field;
  }
  // Substring match
  for (const [field, aliases] of Object.entries(HEADER_ALIASES) as Array<[TargetFieldKey, string[]]>) {
    if (aliases.some((a) => norm.includes(a))) return field;
  }
  return "";
}

export function normalizeExcelDate(val: unknown): string | null {
  if (val === null || val === undefined || val === "") return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getUTCFullYear();
    const m = String(val.getUTCMonth() + 1).padStart(2, "0");
    const d = String(val.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof val === "number" && val > 20000 && val < 90000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }
  const str = String(val).trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  const d = new Date(str);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return null;
}

export function inspectExcelWorkbook(buffer: Buffer, requestedSheet?: string) {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const sheetNames = wb.SheetNames;
  if (sheetNames.length === 0) {
    throw new Error("Excel workbook has no sheets");
  }

  const defaultSheet =
    requestedSheet && sheetNames.includes(requestedSheet)
      ? requestedSheet
      : sheetNames.find((s) => s.trim() === "2026") || sheetNames[0];

  const ws = wb.Sheets[defaultSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });

  // Find likely header row in top 10 rows
  let headerRowIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < Math.min(10, matrix.length); i++) {
    const row = matrix[i] || [];
    let score = 0;
    for (const cell of row) {
      const s = String(cell ?? "").trim();
      if (!s) continue;
      if (suggestField(s)) score += 2;
      if (detectMonthColumn(s)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = i;
    }
  }

  const rawHeaders = (matrix[headerRowIdx] || []).map((c, idx) => {
    const txt = String(c ?? "").trim();
    return txt || `Column ${idx + 1}`;
  });

  // Deduplicate header names
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const cnt = (seen.get(h) || 0) + 1;
    seen.set(h, cnt);
    return cnt > 1 ? `${h} (${cnt})` : h;
  });

  const rows: Record<string, unknown>[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const arr = matrix[r] || [];
    const hasValue = arr.some((v) => String(v ?? "").trim() !== "");
    if (!hasValue) continue;
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      const val = arr[idx];
      if (val instanceof Date) {
        obj[h] = normalizeExcelDate(val);
      } else {
        obj[h] = val ?? "";
      }
    });
    rows.push(obj);
  }

  const suggestedMapping: Partial<Record<TargetFieldKey, string>> = {};
  const monthColumns: Array<{ header: string; month: number }> = [];

  for (const h of headers) {
    const m = detectMonthColumn(h);
    if (m) {
      monthColumns.push({ header: h, month: m });
      continue;
    }
    const suggested = suggestField(h);
    if (suggested && !suggestedMapping[suggested]) {
      suggestedMapping[suggested] = h;
    }
  }

  return {
    sheetNames,
    selectedSheet: defaultSheet,
    headerRowIndex: headerRowIdx + 1,
    headers,
    suggestedMapping,
    monthColumns,
    totalRows: rows.length,
    rows,
  };
}

export async function importExcelRows(input: {
  rows: Record<string, unknown>[];
  mapping: Partial<Record<TargetFieldKey, string>>;
  monthColumns?: Array<{ header: string; month: number }>;
  year?: number;
  defaultStoreId?: number;
  defaultDeptId?: number;
  replaceAll?: boolean;
}) {
  if (input.replaceAll) {
    await clearAllEmployeesAndLeaves();
  }
  const year = input.year || 2026;
  const [stores, depts, existingEmps] = await Promise.all([
    listStores(),
    listDepartments(),
    listEmployees(),
  ]);
  const storeMap = new Map(stores.map((s) => [s.name.toLowerCase(), s.id]));
  const deptMap = new Map(depts.map((d) => [d.name.toLowerCase(), d.id]));
  const existingByEmpNo = new Map(existingEmps.map((e) => [e.emp_no.toLowerCase(), e]));
  const existingByName = new Map(existingEmps.map((e) => [e.name.trim().toLowerCase(), e]));

  const fallbackStoreId = input.defaultStoreId || stores[0]?.id || 1;
  const fallbackDeptId = input.defaultDeptId || depts[0]?.id || 1;

  let createdEmployees = 0;
  let updatedEmployees = 0;
  let createdLeaves = 0;
  let skippedRows = 0;
  const errors: string[] = [];

  const hasField = (field: TargetFieldKey) => Boolean(input.mapping[field]);
  const getVal = (row: Record<string, unknown>, field: TargetFieldKey): unknown => {
    const col = input.mapping[field];
    return col ? row[col] : undefined;
  };
  const parseMoney = (v: unknown): number => {
    if (typeof v === "number") return Number.isFinite(v) ? v : 0;
    const cleaned = String(v ?? "").replace(/[^\d.\-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  };

  const resolveStoreId = async (rawStore: unknown): Promise<number> => {
    const s = String(rawStore ?? "").trim();
    if (!s) return fallbackStoreId;
    const key = s.toLowerCase();
    if (storeMap.has(key)) return storeMap.get(key)!;
    // Also match "1" -> "Store 1"
    if (/^\d+$/.test(s)) {
      const storeNameKey = `store ${s}`;
      if (storeMap.has(storeNameKey)) return storeMap.get(storeNameKey)!;
    }
    const created = await createStore({ name: s });
    storeMap.set(created.name.toLowerCase(), created.id);
    return created.id;
  };

  const resolveDeptId = async (rawDept: unknown): Promise<number> => {
    const d = String(rawDept ?? "").trim();
    if (!d) return fallbackDeptId;
    const key = d.toLowerCase();
    if (deptMap.has(key)) return deptMap.get(key)!;
    const created = await createDepartment({ name: d });
    deptMap.set(created.name.toLowerCase(), created.id);
    return created.id;
  };

  for (let idx = 0; idx < input.rows.length; idx++) {
      const row = input.rows[idx];
      let empNo = String(getVal(row, "emp_no") ?? "").trim();
      const name = String(getVal(row, "name") ?? "").trim();

      if (!empNo && !name) {
        skippedRows++;
        continue;
      }

      let emp = empNo
        ? existingByEmpNo.get(empNo.toLowerCase())
        : existingByName.get(name.toLowerCase());
      if (!emp && name) {
        emp = existingByName.get(name.toLowerCase());
      }

      if (!emp && (!empNo || !name)) {
        skippedRows++;
        errors.push(`Row ${idx + 1}: Missing Emp No. or Employee Name for new employee`);
        continue;
      }

      const rawBasic = parseMoney(getVal(row, "basic_salary"));
      const rawTotal = parseMoney(getVal(row, "total_salary"));
      const basicSalary =
        hasField("basic_salary")
          ? rawBasic
          : hasField("total_salary") && !hasField("housing_allowance") && !hasField("transport_allowance")
            ? rawTotal
            : undefined;

      if (emp) {
        // Merge only mapped fields onto existing employee so secondary sheets (e.g. Saud.xlsx) don't clobber store/dept/DOJ
        const patch: Partial<Employee> = {};
        if (hasField("name") && name) patch.name = name;
        if (hasField("arabic_name")) patch.arabic_name = String(getVal(row, "arabic_name") ?? "").trim();
        if (hasField("nationality")) {
          const nat = String(getVal(row, "nationality") ?? "").trim();
          if (nat) {
            patch.nationality = nat;
            patch.is_saudi = nat.toLowerCase().includes("saudi") ? 1 : 0;
          }
        }
        if (hasField("job_title")) {
          const jt = String(getVal(row, "job_title") ?? "").trim();
          if (jt) patch.job_title = jt;
        }
        if (hasField("store")) {
          const rawS = String(getVal(row, "store") ?? "").trim();
          if (rawS) {
            const sid = await resolveStoreId(rawS);
            patch.home_store_id = sid;
            if (emp.current_store_id === emp.home_store_id) patch.current_store_id = sid;
          }
        }
        if (hasField("department")) {
          const rawD = String(getVal(row, "department") ?? "").trim();
          if (rawD) {
            const did = await resolveDeptId(rawD);
            patch.home_department_id = did;
            if (emp.current_department_id === emp.home_department_id) patch.current_department_id = did;
          }
        }
        if (hasField("joining_date")) {
          const doj = normalizeExcelDate(getVal(row, "joining_date"));
          if (doj) patch.joining_date = doj;
        }
        if (hasField("status")) {
          const st = String(getVal(row, "status") ?? "").trim() as Employee["status"];
          if (st) patch.status = st;
        }
        if (hasField("mobile")) patch.mobile = String(getVal(row, "mobile") ?? "").trim();
        if (hasField("email")) patch.email = String(getVal(row, "email") ?? "").trim();
        if (hasField("id_number")) patch.id_number = String(getVal(row, "id_number") ?? "").trim();
        if (hasField("id_expiry_date")) patch.id_expiry_date = normalizeExcelDate(getVal(row, "id_expiry_date"));
        if (hasField("passport_number")) patch.passport_number = String(getVal(row, "passport_number") ?? "").trim();
        if (hasField("passport_expiry_date")) patch.passport_expiry_date = normalizeExcelDate(getVal(row, "passport_expiry_date"));
        if (hasField("contract_type")) {
          const ct = String(getVal(row, "contract_type") ?? "").trim() as Employee["contract_type"];
          if (ct) patch.contract_type = ct;
        }
        if (hasField("qiwa_contract_id")) patch.qiwa_contract_id = String(getVal(row, "qiwa_contract_id") ?? "").trim();
        if (hasField("contract_expiry_date")) patch.contract_expiry_date = normalizeExcelDate(getVal(row, "contract_expiry_date"));
        if (hasField("gosi_number")) patch.gosi_number = String(getVal(row, "gosi_number") ?? "").trim();
        if (hasField("medical_insurance_expiry")) patch.medical_insurance_expiry = normalizeExcelDate(getVal(row, "medical_insurance_expiry"));
        if (hasField("baladiya_card_number")) patch.baladiya_card_number = String(getVal(row, "baladiya_card_number") ?? "").trim();
        if (hasField("baladiya_issue_date")) patch.baladiya_issue_date = normalizeExcelDate(getVal(row, "baladiya_issue_date"));
        if (hasField("baladiya_expiry_date")) patch.baladiya_expiry_date = normalizeExcelDate(getVal(row, "baladiya_expiry_date"));
        if (hasField("baladiya_municipality")) patch.baladiya_municipality = String(getVal(row, "baladiya_municipality") ?? "").trim();
        if (basicSalary !== undefined) patch.basic_salary = basicSalary;
        if (hasField("housing_allowance")) patch.housing_allowance = parseMoney(getVal(row, "housing_allowance"));
        if (hasField("transport_allowance")) patch.transport_allowance = parseMoney(getVal(row, "transport_allowance"));
        if (hasField("food_allowance")) patch.food_allowance = parseMoney(getVal(row, "food_allowance"));
        if (hasField("other_allowance")) patch.other_allowance = parseMoney(getVal(row, "other_allowance"));
        if (hasField("deductions")) patch.deductions = parseMoney(getVal(row, "deductions"));
        if (hasField("bank_name")) patch.bank_name = String(getVal(row, "bank_name") ?? "").trim();
        if (hasField("iban")) patch.iban = String(getVal(row, "iban") ?? "").trim();
        if (hasField("salary_payment_mode")) {
          const pm = String(getVal(row, "salary_payment_mode") ?? "").trim();
          if (pm) patch.salary_payment_mode = pm;
        }
        if (hasField("annual_leave_override")) {
          patch.annual_leave_override = getVal(row, "annual_leave_override")
            ? Number(getVal(row, "annual_leave_override")) || null
            : null;
        }
        if (hasField("leave_opening_balance")) {
          patch.leave_opening_balance = parseMoney(getVal(row, "leave_opening_balance"));
        }
        if (hasField("remarks")) {
          const rem = String(getVal(row, "remarks") ?? "").trim();
          if (rem) patch.notes = rem;
        }

        emp = await updateEmployee(emp.id, patch);
        existingByEmpNo.set(emp.emp_no.toLowerCase(), emp);
        existingByName.set(emp.name.trim().toLowerCase(), emp);
        updatedEmployees++;
      } else {
        const storeId = await resolveStoreId(getVal(row, "store"));
        const deptId = await resolveDeptId(getVal(row, "department"));
        const nationality = String(getVal(row, "nationality") ?? "").trim() || "Saudi Arabia";
        const isSaudi = nationality.toLowerCase().includes("saudi") ? 1 : 0;

        emp = await createEmployee({
          emp_no: empNo,
          name,
          arabic_name: String(getVal(row, "arabic_name") ?? "").trim(),
          nationality,
          is_saudi: isSaudi,
          job_title: String(getVal(row, "job_title") ?? "").trim() || "Store Associate",
          home_store_id: storeId,
          home_department_id: deptId,
          current_store_id: storeId,
          current_department_id: deptId,
          joining_date: normalizeExcelDate(getVal(row, "joining_date")) || "2024-01-01",
          status: (String(getVal(row, "status") ?? "").trim() as "Active") || "Active",
          mobile: String(getVal(row, "mobile") ?? "").trim(),
          email: String(getVal(row, "email") ?? "").trim(),
          id_type: (isSaudi ? "National ID" : "Iqama") as "National ID" | "Iqama",
          id_number: String(getVal(row, "id_number") ?? "").trim(),
          id_expiry_date: normalizeExcelDate(getVal(row, "id_expiry_date")),
          passport_number: String(getVal(row, "passport_number") ?? "").trim(),
          passport_expiry_date: normalizeExcelDate(getVal(row, "passport_expiry_date")),
          contract_type: (String(getVal(row, "contract_type") ?? "").trim() as "Limited") || "Limited",
          qiwa_contract_id: String(getVal(row, "qiwa_contract_id") ?? "").trim(),
          contract_expiry_date: normalizeExcelDate(getVal(row, "contract_expiry_date")),
          gosi_number: String(getVal(row, "gosi_number") ?? "").trim(),
          medical_insurance_expiry: normalizeExcelDate(getVal(row, "medical_insurance_expiry")),
          baladiya_card_number: String(getVal(row, "baladiya_card_number") ?? "").trim(),
          baladiya_issue_date: normalizeExcelDate(getVal(row, "baladiya_issue_date")),
          baladiya_expiry_date: normalizeExcelDate(getVal(row, "baladiya_expiry_date")),
          baladiya_municipality: String(getVal(row, "baladiya_municipality") ?? "").trim(),
          basic_salary: basicSalary ?? 0,
          housing_allowance: parseMoney(getVal(row, "housing_allowance")),
          transport_allowance: parseMoney(getVal(row, "transport_allowance")),
          food_allowance: parseMoney(getVal(row, "food_allowance")),
          other_allowance: parseMoney(getVal(row, "other_allowance")),
          deductions: parseMoney(getVal(row, "deductions")),
          bank_name: String(getVal(row, "bank_name") ?? "").trim(),
          iban: String(getVal(row, "iban") ?? "").trim(),
          salary_payment_mode: String(getVal(row, "salary_payment_mode") ?? "").trim() || "WPS Bank Transfer",
          annual_leave_override: getVal(row, "annual_leave_override")
            ? Number(getVal(row, "annual_leave_override")) || null
            : null,
          leave_opening_balance: parseMoney(getVal(row, "leave_opening_balance")),
          notes: String(getVal(row, "remarks") ?? "").trim(),
        });
        existingByEmpNo.set(emp.emp_no.toLowerCase(), emp);
        existingByName.set(emp.name.trim().toLowerCase(), emp);
        createdEmployees++;
      }

      // Check explicit leave dates
      const leaveStart = normalizeExcelDate(getVal(row, "leave_start"));
      const leaveEnd = normalizeExcelDate(getVal(row, "leave_end"));
      const rawLeaveDays = Number(getVal(row, "leave_days")) || 0;
      const rawLeaveType = (String(getVal(row, "leave_type") ?? "").trim() || "Annual") as LeaveType;
      const remarks = String(getVal(row, "remarks") ?? "").trim();

      if (leaveStart && leaveEnd) {
        await createLeave({
          employee_id: emp.id,
          leave_type: rawLeaveType,
          start_date: leaveStart,
          end_date: leaveEnd,
          days: rawLeaveDays > 0 ? rawLeaveDays : undefined,
          status: "Approved",
          remarks: remarks || "Imported from Excel",
        });
        createdLeaves++;
      } else if (leaveStart && rawLeaveDays > 0) {
        const s = new Date(`${leaveStart}T00:00:00Z`);
        s.setUTCDate(s.getUTCDate() + rawLeaveDays - 1);
        const endIso = s.toISOString().slice(0, 10);
        await createLeave({
          employee_id: emp.id,
          leave_type: rawLeaveType,
          start_date: leaveStart,
          end_date: endIso,
          days: rawLeaveDays,
          status: "Approved",
          remarks: remarks || "Imported from Excel",
        });
        createdLeaves++;
      }

      // Check monthly vacation cells (Jan..Dec)
      if (input.monthColumns && input.monthColumns.length > 0) {
        for (const mc of input.monthColumns) {
          const cellVal = String(row[mc.header] ?? "").trim();
          if (!cellVal || cellVal === "0" || cellVal === "-") continue;
          const numMatch = cellVal.match(/(\d+(?:\.\d+)?)/);
          if (!numMatch) continue;
          const days = Number(numMatch[1]);
          if (days <= 0 || days > 31) continue;
          const mm = String(mc.month).padStart(2, "0");
          const startD = `${year}-${mm}-01`;
          const endDay = Math.min(28, Math.max(1, Math.round(days)));
          const endD = `${year}-${mm}-${String(endDay).padStart(2, "0")}`;
          await createLeave({
            employee_id: emp.id,
            leave_type: cellVal.toLowerCase().includes("sick") ? "Sick" : "Annual",
            start_date: startD,
            end_date: endD,
            days,
            status: "Approved",
            remarks: `Imported from ${mc.header} (${cellVal})`,
          });
          createdLeaves++;
        }
      }
    }

  return {
    createdEmployees,
    updatedEmployees,
    createdLeaves,
    skippedRows,
    errors,
  };
}

export async function exportVacationPlanWorkbook(year = 2026): Promise<Buffer> {
  const [employees, leaves, transfers] = await Promise.all([
    listEmployees(),
    listLeaves(year),
    listTransferHistory(),
  ]);

  const mainRows = employees.map((emp) => {
    const summary = computeEmployeeLeaveSummary(emp, leaves, year);
    const empLeaves = leaves.filter((l) => l.employee_id === emp.id && l.status !== "Rejected");
    const monthTotals: Record<string, number> = {};
    const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    for (const m of monthLabels) monthTotals[m] = 0;

    for (const lv of empLeaves) {
      const mIdx = Number(lv.start_date.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        monthTotals[monthLabels[mIdx]] += lv.days;
      }
    }

    const leaveDatesText = empLeaves
      .map((l) => `${l.leave_type}: ${l.start_date} to ${l.end_date} (${l.days}d)`)
      .join(" | ");

    return {
      "Emp No.": emp.emp_no,
      "Employee Name": emp.name,
      "Arabic Name": emp.arabic_name,
      Nationality: emp.nationality,
      "Job Title": emp.job_title,
      "Home Store": emp.home_store_name || "",
      "Current Working Store": emp.current_store_name || "",
      Department: emp.current_department_name || "",
      "Joining Date": emp.joining_date,
      Status: emp.status,
      "ID Type": emp.id_type,
      "Iqama / National ID": emp.id_number,
      "ID Expiry Date": emp.id_expiry_date || "",
      "Passport No.": emp.passport_number,
      "Passport Expiry": emp.passport_expiry_date || "",
      "Contract Type": emp.contract_type,
      "Qiwa Contract ID": emp.qiwa_contract_id,
      "Contract Expiry": emp.contract_expiry_date || "",
      "GOSI No.": emp.gosi_number,
      "Baladiya Card No.": emp.baladiya_card_number,
      "Baladiya Issue Date": emp.baladiya_issue_date || "",
      "Baladiya Expiry": emp.baladiya_expiry_date || "",
      "Baladiya Municipality": emp.baladiya_municipality,
      "Basic Salary (SAR)": emp.basic_salary,
      "Housing (SAR)": emp.housing_allowance,
      "Transport (SAR)": emp.transport_allowance,
      "Food (SAR)": emp.food_allowance,
      "Other (SAR)": emp.other_allowance,
      "Deductions (SAR)": emp.deductions,
      "Gross Salary (SAR)": calculateGrossSalary(emp),
      "Net Salary (SAR)": calculateNetSalary(emp),
      "Bank Name": emp.bank_name,
      IBAN: emp.iban,
      "Annual Entitlement": summary.entitlement,
      "Opening Balance": summary.opening,
      "Annual Used": summary.annualUsed,
      "Remaining Balance": summary.remaining,
      ...monthTotals,
      "Leave Details": leaveDatesText,
    };
  });

  const leaveRows = leaves.map((l) => ({
    "Emp No.": l.emp_no || "",
    "Employee Name": l.employee_name || "",
    Store: l.current_store_name || "",
    Department: l.current_department_name || "",
    "Leave Type": l.leave_type,
    "Start Date": l.start_date,
    "End Date": l.end_date,
    Days: l.days,
    Status: l.status,
    "Exit/Re-Entry": l.exit_reentry_required ? "Yes" : "No",
    "Ticket Provided": l.ticket_provided ? "Yes" : "No",
    "Reliever Emp No.": l.reliever_emp_no,
    Remarks: l.remarks,
  }));

  const transferRows = transfers.map((t) => ({
    "Emp No.": t.emp_no || "",
    "Employee Name": t.employee_name || "",
    Type: t.transfer_type,
    "From Store": t.from_store_name || "",
    "To Store": t.to_store_name || "",
    "From Department": t.from_department_name || "",
    "To Department": t.to_department_name || "",
    "Effective Date": t.effective_date,
    "End Date": t.end_date || "",
    "Active Swap": t.is_active_swap ? "Yes" : "No",
    Reason: t.reason,
  }));

  const wb = XLSX.utils.book_new();
  const wsMain = XLSX.utils.json_to_sheet(mainRows);
  XLSX.utils.book_append_sheet(wb, wsMain, String(year));

  const wsLeaves = XLSX.utils.json_to_sheet(leaveRows.length ? leaveRows : [{ Info: "No leaves recorded" }]);
  XLSX.utils.book_append_sheet(wb, wsLeaves, "Leave Details");

  const wsSwaps = XLSX.utils.json_to_sheet(
    transferRows.length ? transferRows : [{ Info: "No store swaps recorded" }]
  );
  XLSX.utils.book_append_sheet(wb, wsSwaps, "Store Swaps");

  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
