import path from "node:path";
import * as XLSX from "xlsx";
import { getDb } from "../src/lib/db";
import {
  clearAllEmployeesAndLeaves,
  createEmployee,
  createLeave,
  listEmployees,
  listLeaves,
  listStores,
  updateEmployee,
} from "../src/lib/hr-service";
import { getAnnualLeaveEntitlement } from "../src/lib/saudi-hr";
import type { Employee } from "../src/lib/types";

function toIsoDate(val: unknown): string | null {
  if (val === null || val === undefined || val === "") return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getUTCFullYear();
    const m = String(val.getUTCMonth() + 1).padStart(2, "0");
    const d = String(val.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof val === "number" && val > 20000 && val < 90000) {
    const p = XLSX.SSF.parse_date_code(val);
    if (p?.y && p?.m && p?.d) {
      return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
    }
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return null;
}

function normTokens(name: string): string[] {
  return name
    .toUpperCase()
    .replace(/RASHEEDUL/g, "RASHEDUL")
    .replace(/BILLLAH/g, "BILLAH")
    .replace(/AL QAHTANI/g, "ALQAHTANI")
    .replace(/[^A-Z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function matchEmployeeByName(rawName: string, employees: Employee[]): Employee | undefined {
  const q = normTokens(rawName);
  if (q.length === 0) return undefined;
  let best: Employee | undefined;
  let bestScore = 0;

  for (const emp of employees) {
    const t = normTokens(emp.name);
    let hits = 0;
    for (const qt of q) {
      if (t.some((et) => et === qt || (qt.length >= 4 && et.includes(qt)) || (et.length >= 4 && qt.includes(et)))) {
        hits++;
      }
    }
    const score = hits / q.length;
    if (hits >= 2 && score > bestScore) {
      bestScore = score;
      best = emp;
    } else if (q.length === 1 && hits === 1 && !best) {
      bestScore = 0.5;
      best = emp;
    }
  }
  return best;
}

function detectSaudiByName(name: string): boolean {
  const u = name.toUpperCase();
  return [
    "ALQAHTANI",
    "AL QAHTANI",
    "ALSHAMMARY",
    "ALMUQEET",
    "BATHEL",
    "NAJRANI",
    "RABIAH",
    "ABU RADHAH",
  ].some((k) => u.includes(k));
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parse2026Leaves(row: unknown[]): Array<{
  start_date: string;
  end_date: string;
  days: number;
  remarks: string;
}> {
  const duration = Number(row[19]) || 0;
  const note = String(row[21] ?? "").trim();
  const nonEmptyMonths: Array<{ month: number; raw: string }> = [];

  for (let m = 0; m < 12; m++) {
    const cell = row[7 + m];
    if (cell !== "" && cell !== null && cell !== undefined) {
      nonEmptyMonths.push({ month: m + 1, raw: String(cell).trim() });
    }
  }

  if (duration <= 0 && nonEmptyMonths.length === 0) return [];

  // Pattern A: exactly 2 single day numbers across 2 months (start day -> end day)
  if (
    nonEmptyMonths.length === 2 &&
    /^\d{1,2}$/.test(nonEmptyMonths[0].raw) &&
    /^\d{1,2}$/.test(nonEmptyMonths[1].raw)
  ) {
    const m1 = nonEmptyMonths[0];
    const m2 = nonEmptyMonths[1];
    return [
      {
        start_date: `2026-${pad2(m1.month)}-${pad2(Number(m1.raw))}`,
        end_date: `2026-${pad2(m2.month)}-${pad2(Number(m2.raw))}`,
        days: duration > 0 ? duration : 1,
        remarks: note || "2026 Vacation Plan",
      },
    ];
  }

  // Pattern B: single day number in 1 month (e.g. Feb:16 Dur:47, or Apr:30 Dur:1)
  if (nonEmptyMonths.length === 1 && /^\d{1,2}$/.test(nonEmptyMonths[0].raw)) {
    const m1 = nonEmptyMonths[0];
    const endDay = Number(m1.raw);
    const endDate = new Date(Date.UTC(2026, m1.month - 1, endDay));
    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - Math.max(0, duration - 1));
    if (startDate.getUTCFullYear() < 2026) {
      startDate.setUTCFullYear(2026);
      startDate.setUTCMonth(0);
      startDate.setUTCDate(1);
    }
    return [
      {
        start_date: startDate.toISOString().slice(0, 10),
        end_date: endDate.toISOString().slice(0, 10),
        days: duration > 0 ? duration : 1,
        remarks: note || "2026 Vacation Plan",
      },
    ];
  }

  // Pattern C: ranges / comma lists / "X Days" per month
  const entries: Array<{ start_date: string; end_date: string; days: number; remarks: string }> = [];
  for (const mc of nonEmptyMonths) {
    const mm = pad2(mc.month);
    const rangeMatch = mc.raw.match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
    if (rangeMatch) {
      const d1 = Number(rangeMatch[1]);
      const d2 = Number(rangeMatch[2]);
      entries.push({
        start_date: `2026-${mm}-${pad2(d1)}`,
        end_date: `2026-${mm}-${pad2(d2)}`,
        days: Math.max(1, d2 - d1 + 1),
        remarks: note || `2026 ${mc.raw}`,
      });
      continue;
    }

    const daysWordMatch = mc.raw.match(/^(\d+)\s*days?$/i);
    if (daysWordMatch) {
      const dCount = Number(daysWordMatch[1]);
      entries.push({
        start_date: `2026-${mm}-01`,
        end_date: `2026-${mm}-${pad2(Math.min(28, dCount))}`,
        days: dCount,
        remarks: note || `${dCount} days`,
      });
      continue;
    }

    const commaNums = mc.raw
      .split(",")
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 31);
    if (commaNums.length > 0) {
      entries.push({
        start_date: `2026-${mm}-${pad2(Math.min(...commaNums))}`,
        end_date: `2026-${mm}-${pad2(Math.max(...commaNums))}`,
        days: commaNums.length,
        remarks: note || `Days: ${mc.raw}`,
      });
    }
  }

  // Handle single-day boundary cells paired with ranges (e.g. EMP 1030 Sep:26 Oct:6)
  if (entries.length === 0 && duration > 0) {
    entries.push({
      start_date: "2026-01-01",
      end_date: "2026-01-01",
      days: duration,
      remarks: note || "2026 Vacation Plan",
    });
  } else if (duration > 0 && entries.length > 0) {
    const sum = entries.reduce((acc, e) => acc + e.days, 0);
    if (sum !== duration) {
      const diff = duration - sum;
      // Add remaining days from single-day boundary months if present (e.g. EMP 1030 Sep:26 -> Oct:6)
      const singleMonths = nonEmptyMonths.filter((m) => /^\d{1,2}$/.test(m.raw));
      if (singleMonths.length === 2 && diff > 0) {
        entries.push({
          start_date: `2026-${pad2(singleMonths[0].month)}-${pad2(Number(singleMonths[0].raw))}`,
          end_date: `2026-${pad2(singleMonths[1].month)}-${pad2(Number(singleMonths[1].raw))}`,
          days: diff,
          remarks: note || "2026 Vacation Plan",
        });
      } else {
        entries[entries.length - 1].days = Math.max(1, entries[entries.length - 1].days + diff);
      }
    }
  }

  return entries;
}

async function main() {
  await getDb();
  await clearAllEmployeesAndLeaves();

  const stores = await listStores();
  const storeByName = new Map(stores.map((s) => [s.name.toLowerCase(), s.id]));
  const defaultStoreId = storeByName.get("store 1") || stores[0].id;
  const defaultDeptId = 4; // Store Operations (default; Store Associates / Kitchen Workers)

  // Step 1: Load 51 employees from Vacation Plan.xlsx -> sheet "2026"
  const vpPath = path.join(process.cwd(), "Vacation Plan.xlsx");
  const vpWb = XLSX.readFile(vpPath, { cellDates: true });
  const s26 = XLSX.utils.sheet_to_json<unknown[]>(vpWb.Sheets["2026"], {
    header: 1,
    defval: "",
  });

  const createdEmps: Employee[] = [];
  for (let r = 3; r < s26.length; r++) {
    const row = s26[r];
    const empNo = String(row[0] ?? "").trim();
    const name = String(row[1] ?? "").trim();
    if (!empNo || !name) continue;

    const doj = toIsoDate(row[2]) || "2024-01-01";
    const isSaudi = detectSaudiByName(name);
    const vacBalJan2026 = Number(row[5]) || 0;
    const entitlement = getAnnualLeaveEntitlement(doj, null, new Date("2026-12-05T00:00:00Z"));
    const openingBalance = Number((vacBalJan2026 - entitlement).toFixed(2));
    const notes = String(row[21] ?? "").trim();

    const emp = await createEmployee({
      emp_no: empNo,
      name,
      nationality: isSaudi ? "Saudi Arabia" : "Expatriate",
      is_saudi: isSaudi ? 1 : 0,
      job_title: "Store Staff",
      home_store_id: defaultStoreId,
      home_department_id: defaultDeptId,
      current_store_id: defaultStoreId,
      current_department_id: defaultDeptId,
      joining_date: doj,
      status: "Active",
      id_type: isSaudi ? "National ID" : "Iqama",
      leave_opening_balance: openingBalance,
      notes,
    });
    createdEmps.push(emp);

    const leaves = parse2026Leaves(row);
    for (const lv of leaves) {
      await createLeave({
        employee_id: emp.id,
        leave_type: "Annual",
        start_date: lv.start_date,
        end_date: lv.end_date,
        days: lv.days,
        status: "Approved",
        remarks: lv.remarks,
      });
    }
  }

  // Step 2: Enrich from Saud.xlsx (Sheet1 + Salary )
  const saudPath = path.join(process.cwd(), "Saud.xlsx");
  const saudWb = XLSX.readFile(saudPath, { cellDates: true });
  const s1 = XLSX.utils.sheet_to_json<unknown[]>(saudWb.Sheets["Sheet1"], {
    header: 1,
    defval: "",
  });
  const sSal = XLSX.utils.sheet_to_json<unknown[]>(saudWb.Sheets["Salary "], {
    header: 1,
    defval: "",
  });

  // 2A. Baladiya Card Expiry & Store assignments (Sheet1 rows 13..45)
  let currentSectionStore = "";
  for (let r = 13; r <= 45; r++) {
    const row = s1[r] || [];
    const storeCell = String(row[0] ?? "").trim();
    if (storeCell.toLowerCase().startsWith("store")) {
      currentSectionStore = storeCell;
    } else if (r >= 31) {
      currentSectionStore = "";
    }
    const rawName = String(row[1] ?? "").trim();
    if (!rawName || rawName.toLowerCase() === "staff names") continue;

    const matched = matchEmployeeByName(rawName, createdEmps);
    if (!matched) continue;

    const balExpiry = toIsoDate(row[2]);
    const trainExpiry = toIsoDate(row[3]);
    const rem = String(row[4] ?? "").trim();

    const patch: Partial<Employee> = {};
    if (currentSectionStore) {
      const sid = storeByName.get(currentSectionStore.toLowerCase());
      if (sid) {
        patch.home_store_id = sid;
        patch.current_store_id = sid;
      }
    }
    if (balExpiry) {
      patch.baladiya_expiry_date = balExpiry;
      patch.baladiya_card_number = String(row[2]).trim() === "Not Done" ? "Not Done" : "Registered";
    } else if (String(row[2] ?? "").trim().toLowerCase() === "not done") {
      patch.baladiya_card_number = "Not Done";
    }
    const noteParts = [matched.notes];
    if (trainExpiry) noteParts.push(`Baladiya Training Exp: ${trainExpiry}`);
    if (rem) noteParts.push(`Baladiya: ${rem}`);
    patch.notes = noteParts.filter(Boolean).join(" | ");

    const updated = await updateEmployee(matched.id, patch);
    Object.assign(matched, updated);
  }

  // 2B. Detailed employee master rows in Sheet1 (Row 8 & Rows 57..58)
  const byEmpNo = new Map(createdEmps.map((e) => [e.emp_no, e]));
  const emp1001 = byEmpNo.get("1001");
  if (emp1001) {
    const updated = await updateEmployee(emp1001.id, {
      id_number: "2483161556",
      id_expiry_date: "2025-12-28",
      nationality: "Philippines",
      is_saudi: 0,
      id_type: "Iqama",
      job_title: "Kitchen Worker",
      contract_start_date: "2024-12-14",
      contract_expiry_date: "2026-12-12",
      mobile: "0550373949",
      email: "leeryanlixkuppa@gmail.com",
      iban: "SA7505000068203632337000",
      bank_name: "Alinma Bank",
      home_store_id: storeByName.get("store 2") || defaultStoreId,
      current_store_id: storeByName.get("store 2") || defaultStoreId,
    });
    Object.assign(emp1001, updated);
  }

  const emp1002 = byEmpNo.get("1002");
  if (emp1002) {
    const updated = await updateEmployee(emp1002.id, {
      id_number: "2482997109",
      id_expiry_date: "2025-12-28",
      nationality: "Philippines",
      is_saudi: 0,
      id_type: "Iqama",
      job_title: "Kitchen Worker",
      contract_start_date: "2024-12-14",
      contract_expiry_date: "2025-12-13",
      mobile: "0501738254",
      email: "dangerick21@gmail.com",
      iban: "SA2705000068203623403000",
      bank_name: "Alinma Bank",
      home_store_id: storeByName.get("store 1") || defaultStoreId,
      current_store_id: storeByName.get("store 1") || defaultStoreId,
    });
    Object.assign(emp1002, updated);
  }

  // 2C. Qiwa Contract table (Sheet1 rows 62..69)
  for (let r = 62; r <= 69; r++) {
    const row = s1[r] || [];
    const rawName = String(row[1] ?? "").trim();
    const idNo = String(row[2] ?? "").trim();
    const contractId = String(row[3] ?? "").trim();
    const contractStatus = String(row[8] ?? "").trim();
    if (!rawName || contractStatus.toLowerCase() === "terminated") continue;
    const matched = matchEmployeeByName(rawName, createdEmps);
    if (!matched) continue;
    const updated = await updateEmployee(matched.id, {
      id_number: idNo || matched.id_number,
      qiwa_contract_id: contractId || matched.qiwa_contract_id,
    });
    Object.assign(matched, updated);
  }

  // 2D. Nov Payroll / Mudad Salary sheet (Salary  rows 16..21 & 25..30)
  for (let r = 16; r <= 21; r++) {
    const row = sSal[r] || [];
    const rawName = String(row[0] ?? "").trim();
    if (!rawName) continue;
    const matched = matchEmployeeByName(rawName, createdEmps);
    if (!matched) continue;
    const basic = Number(row[1]) || 0;
    const allowance = Number(row[2]) || 0;
    const otCost = Number(row[8]) || 0;
    const otherAdd = Number(row[20]) || 0;
    const finalSal = Number(row[9]) || 0;

    const updated = await updateEmployee(matched.id, {
      basic_salary: basic,
      other_allowance: allowance,
      salary_payment_mode: "WPS Bank Transfer",
      notes: [
        matched.notes,
        finalSal ? `Nov Payroll Final: SAR ${finalSal.toFixed(2)} (OT: ${otCost.toFixed(2)}, Add: ${otherAdd})` : "",
      ]
        .filter(Boolean)
        .join(" | "),
    });
    Object.assign(matched, updated);
  }

  // Also check Row 30 of Salary  (MOHAMMED SAYED KAZEM)
  const row30 = sSal[30] || [];
  if (row30[0]) {
    const m30 = matchEmployeeByName(String(row30[0]), createdEmps);
    if (m30) {
      await updateEmployee(m30.id, {
        basic_salary: Number(row30[3]) || 0,
        other_allowance: Number(row30[4]) || 0,
        salary_payment_mode: "WPS Bank Transfer",
      });
    }
  }

  const finalEmps = await listEmployees();
  const finalLeaves = await listLeaves(2026);
  console.log(`Imported employees: ${finalEmps.length}`);
  console.log(`Imported 2026 leave records: ${finalLeaves.length}`);
  console.log(
    `With Baladiya expiry: ${finalEmps.filter((e) => e.baladiya_expiry_date).length}, With Salary > 0: ${finalEmps.filter((e) => e.basic_salary > 0).length}, With Iqama/ID: ${finalEmps.filter((e) => e.id_number).length}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
