import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";

// Load MONGODB_URI from .env.local if not set, and ALWAYS isolate tests to saudi_hr_portal_test
const envPath = path.join(process.cwd(), ".env.local");
if (!process.env.MONGODB_URI && fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key] && key !== "MONGODB_DB_NAME") {
      process.env[key] = val;
    }
  }
}
process.env.MONGODB_DB_NAME = "saudi_hr_portal_test";

import { closeDbForTests, getDb, resetDbForTests } from "../src/lib/db";
import {
  clearAllEmployeesAndLeaves,
  createEmployee,
  createPerformanceReview,
  createStore,
  deleteStore,
  getEmployeeById,
  listDepartments,
  listEmployees,
  listLeaves,
  listPerformanceReviews,
  listStores,
  listTransferHistory,
  returnEmployeeHome,
  swapOrTransferEmployee,
  updateStore,
} from "../src/lib/hr-service";
import {
  calculateEOSB,
  calculateGOSI,
  collectDocumentAlerts,
  computeEmployeeLeaveSummary,
  getAnnualLeaveEntitlement,
} from "../src/lib/saudi-hr";
import {
  exportVacationPlanWorkbook,
  importExcelRows,
  inspectExcelWorkbook,
} from "../src/lib/excel-service";
import {
  authenticateUser,
  createAdminUser,
  deleteAdminUser,
  getAdminUserByToken,
  getAppSettings,
  listAdminUsers,
  listAuditLogs,
  updateAdminUser,
  updateAppSettings,
} from "../src/lib/auth";

test.beforeEach(async () => {
  await resetDbForTests();
  await getDb();
});

test.after(async () => {
  await resetDbForTests();
  await closeDbForTests();
});

test("seeds 6 default stores (Store 1..6) and departments with 0 sample employees", async () => {
  const stores = await listStores();
  assert.equal(stores.length, 6);
  assert.deepEqual(
    stores.map((s) => s.name),
    ["Store 1", "Store 2", "Store 3", "Store 4", "Store 5", "Store 6"]
  );
  const depts = await listDepartments();
  assert.ok(depts.length >= 6);
  assert.equal((await listEmployees()).length, 0);
});

test("supports scaling stores up/down, renaming, and updating locations", async () => {
  const s7 = await createStore({
    name: "Store 7",
    city: "Jeddah",
    location: "Tahlia Street",
    manager_name: "Khaled",
  });
  assert.equal(s7.name, "Store 7");
  assert.equal((await listStores()).length, 7);

  // Rename Store 1 & change location
  const updated = await updateStore(1, {
    name: "Riyadh Olaya Flagship",
    location: "Olaya Main Rd",
    city: "Riyadh",
  });
  assert.equal(updated.name, "Riyadh Olaya Flagship");
  assert.equal(updated.location, "Olaya Main Rd");

  // Assign an employee to Store 1 -> deleting should throw protective error
  await createEmployee({
    emp_no: "EMP-STR1",
    name: "Store 1 Staff",
    home_store_id: 1,
    home_department_id: 1,
  });
  await assert.rejects(() => deleteStore(1), /Cannot delete store/);

  // Empty Store 7 can be deleted cleanly
  await deleteStore(s7.id);
  assert.equal((await listStores()).length, 6);
});

test("supports temporary swap, return home, permanent transfer, and two-way swap", async () => {
  const stores = await listStores();
  const depts = await listDepartments();

  const empA = await createEmployee({
    emp_no: "EMP-9001",
    name: "Salman Al-Dosari",
    nationality: "Saudi Arabia",
    home_store_id: stores[0].id,
    home_department_id: depts[0].id,
  });
  const empB = await createEmployee({
    emp_no: "EMP-9002",
    name: "Bilal Ahmed",
    nationality: "Pakistan",
    home_store_id: stores[3].id,
    home_department_id: depts[1].id,
  });

  // Temporary swap for empA -> Store 2, Dept 2
  await swapOrTransferEmployee({
    mode: "temporary",
    employeeId: empA.id,
    toStoreId: stores[1].id,
    toDepartmentId: depts[1].id,
    endDate: "2026-12-25",
    reason: "Holiday cover",
  });
  let fetchedA = (await getEmployeeById(empA.id))!;
  assert.equal(fetchedA.home_store_id, stores[0].id);
  assert.equal(fetchedA.current_store_id, stores[1].id);
  assert.equal(fetchedA.current_department_id, depts[1].id);

  // Return empA home
  await returnEmployeeHome(empA.id);
  fetchedA = (await getEmployeeById(empA.id))!;
  assert.equal(fetchedA.current_store_id, stores[0].id);
  assert.equal(fetchedA.current_department_id, depts[0].id);

  // Two-way temporary swap between empA and empB
  await swapOrTransferEmployee({
    mode: "two_way",
    employeeId: empA.id,
    swapWithEmployeeId: empB.id,
    twoWayPermanent: false,
    reason: "Cross-training",
  });
  fetchedA = (await getEmployeeById(empA.id))!;
  let fetchedB = (await getEmployeeById(empB.id))!;
  assert.equal(fetchedA.current_store_id, stores[3].id);
  assert.equal(fetchedB.current_store_id, stores[0].id);

  // Permanent transfer for empB -> Store 5
  await swapOrTransferEmployee({
    mode: "permanent",
    employeeId: empB.id,
    toStoreId: stores[4].id,
    toDepartmentId: depts[2].id,
    reason: "Branch expansion",
  });
  fetchedB = (await getEmployeeById(empB.id))!;
  assert.equal(fetchedB.home_store_id, stores[4].id);
  assert.equal(fetchedB.current_store_id, stores[4].id);
  assert.ok((await listTransferHistory()).length >= 4);
});

test("computes Saudi Labor Law entitlement, GOSI, EOSB, and document alerts", async () => {
  // < 5 years = 21 days; >= 5 years = 30 days
  assert.equal(getAnnualLeaveEntitlement("2024-01-01", null, new Date("2026-12-05T00:00:00Z")), 21);
  assert.equal(getAnnualLeaveEntitlement("2019-01-01", null, new Date("2026-12-05T00:00:00Z")), 30);

  // GOSI Saudi vs Expat
  const gosiSaudi = calculateGOSI({ basic_salary: 6000, housing_allowance: 1500, is_saudi: 1 });
  assert.equal(gosiSaudi.contributoryWage, 7500);
  assert.equal(gosiSaudi.employeeShare, 731.25);
  assert.equal(gosiSaudi.employerShare, 881.25);

  const gosiExpat = calculateGOSI({ basic_salary: 4000, housing_allowance: 1000, is_saudi: 0 });
  assert.equal(gosiExpat.employeeShare, 0);
  assert.equal(gosiExpat.employerShare, 100);

  // EOSB Art 84 & 85
  const term = calculateEOSB(10000, 6, "termination");
  assert.equal(term.payableAward, 35000); // 5*5000 + 1*10000
  const resMid = calculateEOSB(10000, 6, "resignation");
  assert.equal(resMid.payableAward, Number((35000 * (2 / 3)).toFixed(2)));

  // Document alerts
  await createEmployee({
    emp_no: "EMP-DOC1",
    name: "Test Expat",
    nationality: "India",
    id_type: "Iqama",
    id_number: "2499999999",
    id_expiry_date: "2026-11-28",
    home_store_id: 1,
    home_department_id: 1,
  });
  const alerts = collectDocumentAlerts(await listEmployees(), new Date("2026-12-05T00:00:00Z"));
  assert.ok(alerts.some((a) => a.severity === "expired" || a.severity === "critical"));
  await clearAllEmployeesAndLeaves();
  assert.equal((await listEmployees()).length, 0);
});

test("inspects, imports Vacation Plan.xlsx (sheet 2026), and exports workbook", async () => {
  // Build synthetic Vacation Plan.xlsx with sheet "2026"
  const rows = [
    {
      "Emp No.": "EMP-7701",
      "Employee Name": "Omar Al-Ghamdi",
      Nationality: "Saudi Arabia",
      Store: "Store 2",
      Department: "Sales",
      "Iqama / National ID": "1099887766",
      "ID Expiry": "2029-01-15",
      "Joining Date": "2020-01-01",
      "Annual Leave": 30,
      "Leave Start": "2026-07-01",
      "Leave End": "2026-07-10",
      Aug: 5,
      Remarks: "Summer vacation",
    },
    {
      "Emp No.": "EMP-7702",
      "Employee Name": "Suresh Kumar",
      Nationality: "India",
      Store: "Store 8", // New store auto-created!
      Department: "Warehouse & Stock",
      "Iqama / National ID": "2488776655",
      "ID Expiry": "2027-03-10",
      "Joining Date": "2024-02-01",
      Sep: 15,
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "2026");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

  const inspected = inspectExcelWorkbook(buf);
  assert.equal(inspected.selectedSheet, "2026");
  assert.equal(inspected.suggestedMapping.emp_no, "Emp No.");
  assert.equal(inspected.suggestedMapping.name, "Employee Name");
  assert.equal(inspected.monthColumns.length, 2);

  const result = await importExcelRows({
    rows: inspected.rows,
    mapping: inspected.suggestedMapping,
    monthColumns: inspected.monthColumns,
    year: 2026,
  });

  assert.equal(result.createdEmployees, 2);
  assert.equal(result.createdLeaves, 3); // Omar (Jul 10d + Aug 5d) + Suresh (Sep 15d)

  // Verify Store 8 was auto-created
  assert.ok((await listStores()).some((s) => s.name === "Store 8"));

  // Verify Omar's leave balance
  const omar = (await listEmployees()).find((e) => e.emp_no === "EMP-7701")!;
  const summary = computeEmployeeLeaveSummary(omar, await listLeaves(2026), 2026);
  assert.equal(summary.entitlement, 30);
  assert.equal(summary.annualUsed, 15);
  assert.equal(summary.remaining, 15);

  // Verify export produces readable workbook with 2026 sheet
  const exportBuf = await exportVacationPlanWorkbook(2026);
  const exportedWb = XLSX.read(exportBuf, { type: "buffer" });
  assert.ok(exportedWb.SheetNames.includes("2026"));
  assert.ok(exportedWb.SheetNames.includes("Leave Details"));
  assert.ok(exportedWb.SheetNames.includes("Store Swaps"));
});

test("merges Saud.xlsx salary & baladiya card onto existing employees without clobbering store/DOJ", async () => {
  await createEmployee({
    emp_no: "EMP-501",
    name: "Khalid Al-Mutairi",
    nationality: "Saudi Arabia",
    home_store_id: 2,
    home_department_id: 1,
    joining_date: "2021-05-10",
  });

  const saudRows = [
    {
      "Emp No.": "EMP-501",
      "Employee Name": "Khalid Al-Mutairi",
      "Basic Salary": 4500,
      "Housing Allowance": 1125,
      "Transport Allowance": 450,
      "Food Allowance": 300,
      "Baladiya Card": "BLD-99221",
      "Baladiya Expiry": "2026-12-15",
      Municipality: "Riyadh Municipality",
    },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(saudRows), "Sheet1");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

  const inspected = inspectExcelWorkbook(buf);
  assert.equal(inspected.suggestedMapping.baladiya_card_number, "Baladiya Card");
  assert.equal(inspected.suggestedMapping.baladiya_expiry_date, "Baladiya Expiry");
  assert.equal(inspected.suggestedMapping.food_allowance, "Food Allowance");

  const res = await importExcelRows({
    rows: inspected.rows,
    mapping: inspected.suggestedMapping,
    replaceAll: false,
  });
  assert.equal(res.updatedEmployees, 1);

  const emp = (await listEmployees()).find((e) => e.emp_no === "EMP-501")!;
  assert.equal(emp.home_store_id, 2); // Preserved!
  assert.equal(emp.joining_date, "2021-05-10"); // Preserved!
  assert.equal(emp.basic_salary, 4500);
  assert.equal(emp.food_allowance, 300);
  assert.equal(emp.baladiya_card_number, "BLD-99221");
  assert.equal(emp.baladiya_expiry_date, "2026-12-15");

  const alerts = collectDocumentAlerts([emp], new Date("2026-12-05T00:00:00Z"));
  assert.ok(alerts.some((a) => a.document_type === "Baladiya Card" && a.severity === "critical"));

  const review = await createPerformanceReview({
    employee_id: emp.id,
    review_period: "2026 Q4",
    rating: 4.8,
    attendance_score: 98,
    sales_target_pct: 112,
    customer_service_score: 4.9,
    reviewer_name: "Store 2 Manager",
    strengths: "Top store sales and punctuality",
  });
  assert.equal(review.rating, 4.8);
  assert.equal((await listPerformanceReviews(emp.id)).length, 1);
});

test("authenticates default admin saud123/123456 and enforces admin controls", async () => {
  // Wrong password fails
  await assert.rejects(() => authenticateUser("saud123", "wrong"), /Invalid username or password/);

  // Exact requested credentials succeed
  const { user, token } = await authenticateUser("saud123", "123456");
  assert.equal(user.username, "saud123");
  assert.equal(user.role, "Super Admin");

  const verified = await getAdminUserByToken(token);
  assert.equal(verified?.username, "saud123");

  // Cannot disable the last Super Admin
  await assert.rejects(
    () => updateAdminUser(user.id, { is_active: 0 }),
    /last active Super Admin/
  );

  // Create HR Manager & update password
  const hr = await createAdminUser({
    username: "hr_staff",
    password: "hrpass",
    full_name: "HR Coordinator",
    role: "HR Manager",
  });
  assert.equal((await listAdminUsers()).length, 2);

  await updateAdminUser(hr.id, { password: "newpass99" });
  const hrLogin = await authenticateUser("hr_staff", "newpass99");
  assert.equal(hrLogin.user.role, "HR Manager");

  await deleteAdminUser(hr.id, user.id);
  assert.equal((await listAdminUsers()).length, 1);

  const settings = await updateAppSettings({
    company_name: "ATYPICAL COFFEE",
    doc_alert_window_days: 60,
  });
  assert.equal(settings.company_name, "ATYPICAL COFFEE");
  assert.equal((await getAppSettings()).doc_alert_window_days, 60);
  assert.ok((await listAuditLogs()).length >= 3);
});
