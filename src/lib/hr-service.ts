import { getDb, nextSeqId, nowTimestamp, stripMongoId, stripMongoIds } from "./db";
import { calculateInclusiveDays } from "./saudi-hr";
import type {
  Department,
  Employee,
  LeaveRecord,
  LeaveStatus,
  LeaveType,
  PerformanceReview,
  Store,
  TransferHistory,
} from "./types";

async function getLookupMaps() {
  const db = await getDb();
  const [stores, departments] = await Promise.all([
    db.collection<Store>("stores").find({}, { projection: { _id: 0 } }).toArray(),
    db.collection<Department>("departments").find({}, { projection: { _id: 0 } }).toArray(),
  ]);
  return {
    storeNameById: new Map(stores.map((s) => [s.id, s.name])),
    deptNameById: new Map(departments.map((d) => [d.id, d.name])),
  };
}

function hydrateEmployee(
  emp: Employee,
  storeNameById: Map<number, string>,
  deptNameById: Map<number, string>
): Employee {
  return {
    ...emp,
    home_store_name: storeNameById.get(emp.home_store_id) || "",
    home_department_name: deptNameById.get(emp.home_department_id) || "",
    current_store_name: storeNameById.get(emp.current_store_id) || "",
    current_department_name: deptNameById.get(emp.current_department_id) || "",
  };
}

export async function listStores(): Promise<Store[]> {
  const db = await getDb();
  const [stores, activeEmps] = await Promise.all([
    db
      .collection<Store>("stores")
      .find({}, { projection: { _id: 0 } })
      .sort({ is_active: -1, id: 1 })
      .toArray(),
    db
      .collection<Pick<Employee, "home_store_id" | "current_store_id">>("employees")
      .find(
        { status: { $nin: ["Resigned", "Terminated"] } },
        { projection: { _id: 0, home_store_id: 1, current_store_id: 1 } }
      )
      .toArray(),
  ]);

  const homeCounts = new Map<number, number>();
  const workingCounts = new Map<number, number>();
  for (const e of activeEmps) {
    homeCounts.set(e.home_store_id, (homeCounts.get(e.home_store_id) || 0) + 1);
    workingCounts.set(e.current_store_id, (workingCounts.get(e.current_store_id) || 0) + 1);
  }

  return stripMongoIds(stores).map((s) => ({
    ...s,
    active_employee_count: homeCounts.get(s.id) || 0,
    working_employee_count: workingCounts.get(s.id) || 0,
  }));
}

export async function createStore(input: {
  code?: string;
  name: string;
  location?: string;
  city?: string;
  manager_name?: string;
}): Promise<Store> {
  const db = await getDb();
  const name = input.name.trim();
  if (!name) throw new Error("Store name is required");

  const count = await db.collection("stores").countDocuments();
  const code = (input.code?.trim() || `STR-${String(count + 1).padStart(2, "0")}`).toUpperCase();
  const id = await nextSeqId(db, "stores");
  const now = nowTimestamp();

  const doc: Store = {
    id,
    code,
    name,
    location: input.location?.trim() || "",
    city: input.city?.trim() || "Saudi Arabia",
    manager_name: input.manager_name?.trim() || "",
    is_active: 1,
    created_at: now,
    updated_at: now,
  };
  await db.collection("stores").insertOne({ ...doc });
  return doc;
}

export async function updateStore(
  id: number,
  input: Partial<{
    code: string;
    name: string;
    location: string;
    city: string;
    manager_name: string;
    is_active: number;
  }>
): Promise<Store> {
  const db = await getDb();
  const existing = await db
    .collection<Store>("stores")
    .findOne({ id }, { projection: { _id: 0 } });
  if (!existing) throw new Error("Store not found");

  const patch = {
    code: input.code !== undefined ? input.code.trim() : existing.code,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    location: input.location !== undefined ? input.location.trim() : existing.location,
    city: input.city !== undefined ? input.city.trim() : existing.city,
    manager_name:
      input.manager_name !== undefined ? input.manager_name.trim() : existing.manager_name,
    is_active: input.is_active !== undefined ? (input.is_active ? 1 : 0) : existing.is_active,
    updated_at: nowTimestamp(),
  };

  await db.collection("stores").updateOne({ id }, { $set: patch });
  const updated = await db
    .collection<Store>("stores")
    .findOne({ id }, { projection: { _id: 0 } });
  return stripMongoId(updated)!;
}

export async function deleteStore(id: number): Promise<void> {
  const db = await getDb();
  const usage = await db.collection("employees").countDocuments({
    $or: [{ home_store_id: id }, { current_store_id: id }],
  });
  if (usage > 0) {
    throw new Error(
      `Cannot delete store because ${usage} employee(s) are assigned to it. Transfer them or deactivate the store instead.`
    );
  }
  const hist = await db.collection("transfer_history").countDocuments({
    $or: [{ from_store_id: id }, { to_store_id: id }],
  });
  if (hist > 0) {
    throw new Error(
      "Cannot delete store because it has historical transfer records. You can deactivate it instead."
    );
  }
  await db.collection("stores").deleteOne({ id });
}

export async function listDepartments(): Promise<Department[]> {
  const db = await getDb();
  const [depts, activeEmps] = await Promise.all([
    db
      .collection<Department>("departments")
      .find({}, { projection: { _id: 0 } })
      .sort({ is_active: -1, id: 1 })
      .toArray(),
    db
      .collection<Pick<Employee, "current_department_id">>("employees")
      .find(
        { status: { $nin: ["Resigned", "Terminated"] } },
        { projection: { _id: 0, current_department_id: 1 } }
      )
      .toArray(),
  ]);

  const counts = new Map<number, number>();
  for (const e of activeEmps) {
    counts.set(e.current_department_id, (counts.get(e.current_department_id) || 0) + 1);
  }

  return stripMongoIds(depts).map((d) => ({
    ...d,
    employee_count: counts.get(d.id) || 0,
  }));
}

export async function createDepartment(input: {
  code?: string;
  name: string;
  description?: string;
}): Promise<Department> {
  const db = await getDb();
  const name = input.name.trim();
  if (!name) throw new Error("Department name is required");

  const count = await db.collection("departments").countDocuments();
  const code = (input.code?.trim() || `DEPT-${String(count + 1).padStart(2, "0")}`).toUpperCase();
  const id = await nextSeqId(db, "departments");

  const doc: Department = {
    id,
    code,
    name,
    description: input.description?.trim() || "",
    is_active: 1,
    created_at: nowTimestamp(),
  };
  await db.collection("departments").insertOne({ ...doc });
  return doc;
}

export async function updateDepartment(
  id: number,
  input: Partial<{ code: string; name: string; description: string; is_active: number }>
): Promise<Department> {
  const db = await getDb();
  const existing = await db
    .collection<Department>("departments")
    .findOne({ id }, { projection: { _id: 0 } });
  if (!existing) throw new Error("Department not found");

  const patch = {
    code: input.code !== undefined ? input.code.trim() : existing.code,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    description:
      input.description !== undefined ? input.description.trim() : existing.description,
    is_active: input.is_active !== undefined ? (input.is_active ? 1 : 0) : existing.is_active,
  };

  await db.collection("departments").updateOne({ id }, { $set: patch });
  const updated = await db
    .collection<Department>("departments")
    .findOne({ id }, { projection: { _id: 0 } });
  return stripMongoId(updated)!;
}

export async function deleteDepartment(id: number): Promise<void> {
  const db = await getDb();
  const usage = await db.collection("employees").countDocuments({
    $or: [{ home_department_id: id }, { current_department_id: id }],
  });
  if (usage > 0) {
    throw new Error(
      `Cannot delete department because ${usage} employee(s) are assigned to it. Transfer them or deactivate it instead.`
    );
  }
  const hist = await db.collection("transfer_history").countDocuments({
    $or: [{ from_department_id: id }, { to_department_id: id }],
  });
  if (hist > 0) {
    throw new Error(
      "Cannot delete department because it has historical transfer records. You can deactivate it instead."
    );
  }
  await db.collection("departments").deleteOne({ id });
}

export async function listEmployees(): Promise<Employee[]> {
  const db = await getDb();
  const [rows, maps] = await Promise.all([
    db
      .collection<Employee>("employees")
      .find({}, { projection: { _id: 0 } })
      .sort({ emp_no: 1 })
      .toArray(),
    getLookupMaps(),
  ]);
  return stripMongoIds(rows).map((e) =>
    hydrateEmployee(e, maps.storeNameById, maps.deptNameById)
  );
}

export async function getEmployeeById(id: number): Promise<Employee | null> {
  const db = await getDb();
  const [row, maps] = await Promise.all([
    db.collection<Employee>("employees").findOne({ id }, { projection: { _id: 0 } }),
    getLookupMaps(),
  ]);
  if (!row) return null;
  return hydrateEmployee(stripMongoId(row)!, maps.storeNameById, maps.deptNameById);
}

export async function createEmployee(
  input: Partial<Employee> & { emp_no: string; name: string }
): Promise<Employee> {
  const db = await getDb();
  const empNo = input.emp_no.trim();
  const name = input.name.trim();
  if (!empNo || !name) throw new Error("Employee No. and Name are required");

  const homeStoreId = Number(input.home_store_id || 1);
  const homeDeptId = Number(input.home_department_id || 1);
  const currentStoreId = Number(input.current_store_id || homeStoreId);
  const currentDeptId = Number(input.current_department_id || homeDeptId);
  const nationality = input.nationality?.trim() || "Saudi Arabia";
  const isSaudi =
    input.is_saudi !== undefined
      ? Number(Boolean(input.is_saudi))
      : nationality.toLowerCase().includes("saudi")
        ? 1
        : 0;
  const idType = input.id_type || (isSaudi ? "National ID" : "Iqama");

  const id = await nextSeqId(db, "employees");
  const now = nowTimestamp();

  const doc: Employee = {
    id,
    emp_no: empNo,
    name,
    arabic_name: input.arabic_name?.trim() || "",
    nationality,
    is_saudi: isSaudi,
    gender: input.gender || "Male",
    mobile: input.mobile?.trim() || "",
    email: input.email?.trim() || "",
    emergency_contact: input.emergency_contact?.trim() || "",
    job_title: input.job_title?.trim() || "Store Associate",
    home_store_id: homeStoreId,
    home_department_id: homeDeptId,
    current_store_id: currentStoreId,
    current_department_id: currentDeptId,
    swap_until_date: input.swap_until_date || null,
    swap_reason: input.swap_reason || null,
    joining_date: input.joining_date || new Date().toISOString().slice(0, 10),
    status: input.status || "Active",
    id_type: idType,
    id_number: input.id_number?.trim() || "",
    id_expiry_date: input.id_expiry_date || null,
    passport_number: input.passport_number?.trim() || "",
    passport_expiry_date: input.passport_expiry_date || null,
    contract_type: input.contract_type || "Limited",
    qiwa_contract_id: input.qiwa_contract_id?.trim() || "",
    contract_start_date: input.contract_start_date || null,
    contract_expiry_date: input.contract_expiry_date || null,
    gosi_number: input.gosi_number?.trim() || "",
    gosi_status: input.gosi_status || "Registered",
    medical_insurance_class: input.medical_insurance_class || "Class B",
    medical_insurance_expiry: input.medical_insurance_expiry || null,
    baladiya_card_number: input.baladiya_card_number?.trim() || "",
    baladiya_issue_date: input.baladiya_issue_date || null,
    baladiya_expiry_date: input.baladiya_expiry_date || null,
    baladiya_municipality: input.baladiya_municipality?.trim() || "",
    bank_name: input.bank_name?.trim() || "",
    iban: input.iban?.trim() || "",
    salary_payment_mode: input.salary_payment_mode?.trim() || "WPS Bank Transfer",
    basic_salary: Number(input.basic_salary || 0),
    housing_allowance: Number(input.housing_allowance || 0),
    transport_allowance: Number(input.transport_allowance || 0),
    food_allowance: Number(input.food_allowance || 0),
    other_allowance: Number(input.other_allowance || 0),
    deductions: Number(input.deductions || 0),
    annual_leave_override:
      input.annual_leave_override !== undefined && input.annual_leave_override !== null
        ? Number(input.annual_leave_override)
        : null,
    leave_opening_balance: Number(input.leave_opening_balance || 0),
    notes: input.notes?.trim() || "",
    created_at: now,
    updated_at: now,
  };

  await db.collection("employees").insertOne({ ...doc });
  return (await getEmployeeById(id))!;
}

export async function updateEmployee(id: number, input: Partial<Employee>): Promise<Employee> {
  const db = await getDb();
  const existing = await getEmployeeById(id);
  if (!existing) throw new Error("Employee not found");

  const nationality =
    input.nationality !== undefined ? input.nationality.trim() : existing.nationality;
  const isSaudi =
    input.is_saudi !== undefined
      ? Number(Boolean(input.is_saudi))
      : input.nationality !== undefined
        ? nationality.toLowerCase().includes("saudi")
          ? 1
          : 0
        : existing.is_saudi;

  const patch = {
    emp_no: input.emp_no !== undefined ? input.emp_no.trim() : existing.emp_no,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    arabic_name: input.arabic_name !== undefined ? input.arabic_name.trim() : existing.arabic_name,
    nationality,
    is_saudi: isSaudi,
    gender: input.gender !== undefined ? input.gender : existing.gender,
    mobile: input.mobile !== undefined ? input.mobile.trim() : existing.mobile,
    email: input.email !== undefined ? input.email.trim() : existing.email,
    emergency_contact:
      input.emergency_contact !== undefined
        ? input.emergency_contact.trim()
        : existing.emergency_contact,
    job_title: input.job_title !== undefined ? input.job_title.trim() : existing.job_title,
    home_store_id:
      input.home_store_id !== undefined ? Number(input.home_store_id) : existing.home_store_id,
    home_department_id:
      input.home_department_id !== undefined
        ? Number(input.home_department_id)
        : existing.home_department_id,
    current_store_id:
      input.current_store_id !== undefined
        ? Number(input.current_store_id)
        : existing.current_store_id,
    current_department_id:
      input.current_department_id !== undefined
        ? Number(input.current_department_id)
        : existing.current_department_id,
    joining_date: input.joining_date !== undefined ? input.joining_date : existing.joining_date,
    status: input.status !== undefined ? input.status : existing.status,
    id_type: input.id_type !== undefined ? input.id_type : existing.id_type,
    id_number: input.id_number !== undefined ? input.id_number.trim() : existing.id_number,
    id_expiry_date:
      input.id_expiry_date !== undefined ? input.id_expiry_date || null : existing.id_expiry_date,
    passport_number:
      input.passport_number !== undefined ? input.passport_number.trim() : existing.passport_number,
    passport_expiry_date:
      input.passport_expiry_date !== undefined
        ? input.passport_expiry_date || null
        : existing.passport_expiry_date,
    contract_type: input.contract_type !== undefined ? input.contract_type : existing.contract_type,
    qiwa_contract_id:
      input.qiwa_contract_id !== undefined
        ? input.qiwa_contract_id.trim()
        : existing.qiwa_contract_id,
    contract_start_date:
      input.contract_start_date !== undefined
        ? input.contract_start_date || null
        : existing.contract_start_date,
    contract_expiry_date:
      input.contract_expiry_date !== undefined
        ? input.contract_expiry_date || null
        : existing.contract_expiry_date,
    gosi_number: input.gosi_number !== undefined ? input.gosi_number.trim() : existing.gosi_number,
    gosi_status: input.gosi_status !== undefined ? input.gosi_status : existing.gosi_status,
    medical_insurance_class:
      input.medical_insurance_class !== undefined
        ? input.medical_insurance_class
        : existing.medical_insurance_class,
    medical_insurance_expiry:
      input.medical_insurance_expiry !== undefined
        ? input.medical_insurance_expiry || null
        : existing.medical_insurance_expiry,
    baladiya_card_number:
      input.baladiya_card_number !== undefined
        ? input.baladiya_card_number.trim()
        : existing.baladiya_card_number,
    baladiya_issue_date:
      input.baladiya_issue_date !== undefined
        ? input.baladiya_issue_date || null
        : existing.baladiya_issue_date,
    baladiya_expiry_date:
      input.baladiya_expiry_date !== undefined
        ? input.baladiya_expiry_date || null
        : existing.baladiya_expiry_date,
    baladiya_municipality:
      input.baladiya_municipality !== undefined
        ? input.baladiya_municipality.trim()
        : existing.baladiya_municipality,
    bank_name: input.bank_name !== undefined ? input.bank_name.trim() : existing.bank_name,
    iban: input.iban !== undefined ? input.iban.trim() : existing.iban,
    salary_payment_mode:
      input.salary_payment_mode !== undefined
        ? input.salary_payment_mode.trim()
        : existing.salary_payment_mode,
    basic_salary:
      input.basic_salary !== undefined ? Number(input.basic_salary) : existing.basic_salary,
    housing_allowance:
      input.housing_allowance !== undefined
        ? Number(input.housing_allowance)
        : existing.housing_allowance,
    transport_allowance:
      input.transport_allowance !== undefined
        ? Number(input.transport_allowance)
        : existing.transport_allowance,
    food_allowance:
      input.food_allowance !== undefined ? Number(input.food_allowance) : existing.food_allowance,
    other_allowance:
      input.other_allowance !== undefined ? Number(input.other_allowance) : existing.other_allowance,
    deductions: input.deductions !== undefined ? Number(input.deductions) : existing.deductions,
    annual_leave_override:
      input.annual_leave_override !== undefined
        ? input.annual_leave_override === null
          ? null
          : Number(input.annual_leave_override)
        : existing.annual_leave_override,
    leave_opening_balance:
      input.leave_opening_balance !== undefined
        ? Number(input.leave_opening_balance)
        : existing.leave_opening_balance,
    notes: input.notes !== undefined ? input.notes.trim() : existing.notes,
    updated_at: nowTimestamp(),
  };

  await db.collection("employees").updateOne({ id }, { $set: patch });
  return (await getEmployeeById(id))!;
}

export async function deleteEmployee(id: number): Promise<void> {
  const db = await getDb();
  await Promise.all([
    db.collection("performance_reviews").deleteMany({ employee_id: id }),
    db.collection("leave_records").deleteMany({ employee_id: id }),
    db.collection("transfer_history").deleteMany({ employee_id: id }),
    db.collection("employees").deleteOne({ id }),
  ]);
}

export async function swapOrTransferEmployee(input: {
  mode: "temporary" | "permanent" | "two_way";
  employeeId: number;
  toStoreId?: number;
  toDepartmentId?: number;
  swapWithEmployeeId?: number;
  twoWayPermanent?: boolean;
  effectiveDate?: string;
  endDate?: string | null;
  reason?: string;
}): Promise<TransferHistory[]> {
  const db = await getDb();
  const empA = await getEmployeeById(input.employeeId);
  if (!empA) throw new Error("Employee not found");

  const effectiveDate = input.effectiveDate || new Date().toISOString().slice(0, 10);
  const reason = input.reason?.trim() || "";
  const now = nowTimestamp();
  const insertedIds: number[] = [];

  if (input.mode === "two_way") {
    if (!input.swapWithEmployeeId || input.swapWithEmployeeId === input.employeeId) {
      throw new Error("Please select a second distinct employee to swap with");
    }
    const empB = await getEmployeeById(input.swapWithEmployeeId);
    if (!empB) throw new Error("Target swap employee not found");

    const aFromStore = empA.current_store_id;
    const aFromDept = empA.current_department_id;
    const bFromStore = empB.current_store_id;
    const bFromDept = empB.current_department_id;

    const isPerm = Boolean(input.twoWayPermanent);
    const isActiveSwap = isPerm ? 0 : 1;

    if (isPerm) {
      await db.collection("employees").updateOne(
        { id: empA.id },
        {
          $set: {
            home_store_id: bFromStore,
            home_department_id: bFromDept,
            current_store_id: bFromStore,
            current_department_id: bFromDept,
            swap_until_date: null,
            swap_reason: null,
            updated_at: now,
          },
        }
      );
      await db.collection("employees").updateOne(
        { id: empB.id },
        {
          $set: {
            home_store_id: aFromStore,
            home_department_id: aFromDept,
            current_store_id: aFromStore,
            current_department_id: aFromDept,
            swap_until_date: null,
            swap_reason: null,
            updated_at: now,
          },
        }
      );
      await db
        .collection("transfer_history")
        .updateMany({ employee_id: { $in: [empA.id, empB.id] } }, { $set: { is_active_swap: 0 } });
    } else {
      await db.collection("employees").updateOne(
        { id: empA.id },
        {
          $set: {
            current_store_id: bFromStore,
            current_department_id: bFromDept,
            swap_until_date: input.endDate || null,
            swap_reason: reason || `Swapped with ${empB.name}`,
            updated_at: now,
          },
        }
      );
      await db.collection("employees").updateOne(
        { id: empB.id },
        {
          $set: {
            current_store_id: aFromStore,
            current_department_id: aFromDept,
            swap_until_date: input.endDate || null,
            swap_reason: reason || `Swapped with ${empA.name}`,
            updated_at: now,
          },
        }
      );
    }

    const id1 = await nextSeqId(db, "transfer_history");
    const id2 = await nextSeqId(db, "transfer_history");
    await db.collection("transfer_history").insertMany([
      {
        id: id1,
        employee_id: empA.id,
        transfer_type: "Two-Way Swap",
        from_store_id: aFromStore,
        to_store_id: bFromStore,
        from_department_id: aFromDept,
        to_department_id: bFromDept,
        effective_date: effectiveDate,
        end_date: isPerm ? null : input.endDate || null,
        reason: reason || `Swapped with ${empB.emp_no} (${empB.name})`,
        is_active_swap: isActiveSwap,
        created_by: "HR Admin",
        created_at: now,
      },
      {
        id: id2,
        employee_id: empB.id,
        transfer_type: "Two-Way Swap",
        from_store_id: bFromStore,
        to_store_id: aFromStore,
        from_department_id: bFromDept,
        to_department_id: aFromDept,
        effective_date: effectiveDate,
        end_date: isPerm ? null : input.endDate || null,
        reason: reason || `Swapped with ${empA.emp_no} (${empA.name})`,
        is_active_swap: isActiveSwap,
        created_by: "HR Admin",
        created_at: now,
      },
    ]);
    insertedIds.push(id1, id2);
  } else {
    const targetStoreId = Number(input.toStoreId || empA.current_store_id);
    const targetDeptId = Number(input.toDepartmentId || empA.current_department_id);

    if (input.mode === "permanent") {
      await db.collection("employees").updateOne(
        { id: empA.id },
        {
          $set: {
            home_store_id: targetStoreId,
            home_department_id: targetDeptId,
            current_store_id: targetStoreId,
            current_department_id: targetDeptId,
            swap_until_date: null,
            swap_reason: null,
            updated_at: now,
          },
        }
      );
      await db
        .collection("transfer_history")
        .updateMany({ employee_id: empA.id }, { $set: { is_active_swap: 0 } });

      const id1 = await nextSeqId(db, "transfer_history");
      await db.collection("transfer_history").insertOne({
        id: id1,
        employee_id: empA.id,
        transfer_type: "Permanent Transfer",
        from_store_id: empA.current_store_id,
        to_store_id: targetStoreId,
        from_department_id: empA.current_department_id,
        to_department_id: targetDeptId,
        effective_date: effectiveDate,
        end_date: null,
        reason: reason || "Permanent store/department transfer",
        is_active_swap: 0,
        created_by: "HR Admin",
        created_at: now,
      });
      insertedIds.push(id1);
    } else {
      await db
        .collection("transfer_history")
        .updateMany({ employee_id: empA.id }, { $set: { is_active_swap: 0 } });

      await db.collection("employees").updateOne(
        { id: empA.id },
        {
          $set: {
            current_store_id: targetStoreId,
            current_department_id: targetDeptId,
            swap_until_date: input.endDate || null,
            swap_reason: reason || "Temporary store/department swap",
            updated_at: now,
          },
        }
      );

      const id1 = await nextSeqId(db, "transfer_history");
      await db.collection("transfer_history").insertOne({
        id: id1,
        employee_id: empA.id,
        transfer_type: "Temporary Swap",
        from_store_id: empA.current_store_id,
        to_store_id: targetStoreId,
        from_department_id: empA.current_department_id,
        to_department_id: targetDeptId,
        effective_date: effectiveDate,
        end_date: input.endDate || null,
        reason: reason || "Temporary store/department swap",
        is_active_swap: 1,
        created_by: "HR Admin",
        created_at: now,
      });
      insertedIds.push(id1);
    }
  }

  const history = await listTransferHistory();
  return history.filter((t) => insertedIds.includes(t.id));
}

export async function returnEmployeeHome(employeeId: number): Promise<Employee> {
  const db = await getDb();
  const emp = await getEmployeeById(employeeId);
  if (!emp) throw new Error("Employee not found");

  const now = nowTimestamp();
  await db.collection("employees").updateOne(
    { id: employeeId },
    {
      $set: {
        current_store_id: emp.home_store_id,
        current_department_id: emp.home_department_id,
        swap_until_date: null,
        swap_reason: null,
        updated_at: now,
      },
    }
  );
  await db
    .collection("transfer_history")
    .updateMany({ employee_id: employeeId }, { $set: { is_active_swap: 0 } });

  if (
    emp.current_store_id !== emp.home_store_id ||
    emp.current_department_id !== emp.home_department_id
  ) {
    const id = await nextSeqId(db, "transfer_history");
    await db.collection("transfer_history").insertOne({
      id,
      employee_id: employeeId,
      transfer_type: "Temporary Swap",
      from_store_id: emp.current_store_id,
      to_store_id: emp.home_store_id,
      from_department_id: emp.current_department_id,
      to_department_id: emp.home_department_id,
      effective_date: new Date().toISOString().slice(0, 10),
      end_date: null,
      reason: "Returned to home store & department",
      is_active_swap: 0,
      created_by: "HR Admin",
      created_at: now,
    });
  }

  return (await getEmployeeById(employeeId))!;
}

export async function listTransferHistory(): Promise<TransferHistory[]> {
  const db = await getDb();
  const [transfers, employees, maps] = await Promise.all([
    db
      .collection<TransferHistory>("transfer_history")
      .find({}, { projection: { _id: 0 } })
      .sort({ id: -1 })
      .toArray(),
    db
      .collection<Pick<Employee, "id" | "emp_no" | "name">>("employees")
      .find({}, { projection: { _id: 0, id: 1, emp_no: 1, name: 1 } })
      .toArray(),
    getLookupMaps(),
  ]);

  const empById = new Map(employees.map((e) => [e.id, e]));
  return stripMongoIds(transfers).map((t) => {
    const emp = empById.get(t.employee_id);
    return {
      ...t,
      emp_no: emp?.emp_no || "",
      employee_name: emp?.name || "",
      from_store_name: maps.storeNameById.get(t.from_store_id) || "",
      to_store_name: maps.storeNameById.get(t.to_store_id) || "",
      from_department_name: maps.deptNameById.get(t.from_department_id) || "",
      to_department_name: maps.deptNameById.get(t.to_department_id) || "",
    };
  });
}

export async function listLeaves(year?: number): Promise<LeaveRecord[]> {
  const db = await getDb();
  const query = year ? { year } : {};
  const [leaves, employees, maps] = await Promise.all([
    db
      .collection<LeaveRecord>("leave_records")
      .find(query, { projection: { _id: 0 } })
      .sort({ start_date: -1, id: -1 })
      .toArray(),
    db
      .collection<Pick<Employee, "id" | "emp_no" | "name" | "current_store_id" | "current_department_id">>(
        "employees"
      )
      .find(
        {},
        {
          projection: {
            _id: 0,
            id: 1,
            emp_no: 1,
            name: 1,
            current_store_id: 1,
            current_department_id: 1,
          },
        }
      )
      .toArray(),
    getLookupMaps(),
  ]);

  const empById = new Map(employees.map((e) => [e.id, e]));
  return stripMongoIds(leaves).map((l) => {
    const emp = empById.get(l.employee_id);
    return {
      ...l,
      emp_no: emp?.emp_no || "",
      employee_name: emp?.name || "",
      current_store_name: emp ? maps.storeNameById.get(emp.current_store_id) || "" : "",
      current_department_name: emp ? maps.deptNameById.get(emp.current_department_id) || "" : "",
    };
  });
}

export async function createLeave(input: {
  employee_id: number;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days?: number;
  status?: LeaveStatus;
  exit_reentry_required?: number | boolean;
  ticket_provided?: number | boolean;
  reliever_emp_no?: string;
  remarks?: string;
}): Promise<LeaveRecord> {
  const db = await getDb();
  const emp = await getEmployeeById(input.employee_id);
  if (!emp) throw new Error("Employee not found");
  const computedDays =
    input.days && input.days > 0
      ? input.days
      : calculateInclusiveDays(input.start_date, input.end_date);
  if (computedDays <= 0) throw new Error("End date must be on or after start date");

  const year = Number(input.start_date.slice(0, 4)) || 2026;
  const id = await nextSeqId(db, "leave_records");
  const doc: LeaveRecord = {
    id,
    employee_id: input.employee_id,
    leave_type: input.leave_type || "Annual",
    start_date: input.start_date,
    end_date: input.end_date,
    days: computedDays,
    status: input.status || "Approved",
    exit_reentry_required: input.exit_reentry_required ? 1 : 0,
    ticket_provided: input.ticket_provided ? 1 : 0,
    reliever_emp_no: input.reliever_emp_no?.trim() || "",
    remarks: input.remarks?.trim() || "",
    year,
    created_at: nowTimestamp(),
  };

  await db.collection("leave_records").insertOne({ ...doc });
  return {
    ...doc,
    emp_no: emp.emp_no,
    employee_name: emp.name,
    current_store_name: emp.current_store_name || "",
    current_department_name: emp.current_department_name || "",
  };
}

export async function updateLeaveStatus(id: number, status: LeaveStatus): Promise<LeaveRecord> {
  const db = await getDb();
  const existing = await db
    .collection<LeaveRecord>("leave_records")
    .findOne({ id }, { projection: { _id: 0 } });
  if (!existing) throw new Error("Leave record not found");

  await db.collection("leave_records").updateOne({ id }, { $set: { status } });
  const emp = await getEmployeeById(existing.employee_id);
  return {
    ...stripMongoId(existing)!,
    status,
    emp_no: emp?.emp_no || "",
    employee_name: emp?.name || "",
    current_store_name: emp?.current_store_name || "",
    current_department_name: emp?.current_department_name || "",
  };
}

export async function deleteLeave(id: number): Promise<void> {
  const db = await getDb();
  await db.collection("leave_records").deleteOne({ id });
}

export async function clearAllEmployeesAndLeaves(): Promise<void> {
  const db = await getDb();
  await Promise.all([
    db.collection("performance_reviews").deleteMany({}),
    db.collection("leave_records").deleteMany({}),
    db.collection("transfer_history").deleteMany({}),
    db.collection("employees").deleteMany({}),
  ]);
}

export async function listPerformanceReviews(
  employeeId?: number
): Promise<PerformanceReview[]> {
  const db = await getDb();
  const query = employeeId ? { employee_id: employeeId } : {};
  const [reviews, employees, maps] = await Promise.all([
    db
      .collection<PerformanceReview>("performance_reviews")
      .find(query, { projection: { _id: 0 } })
      .sort({ review_date: -1, id: -1 })
      .toArray(),
    db
      .collection<Pick<Employee, "id" | "emp_no" | "name" | "current_store_id" | "current_department_id">>(
        "employees"
      )
      .find(
        {},
        {
          projection: {
            _id: 0,
            id: 1,
            emp_no: 1,
            name: 1,
            current_store_id: 1,
            current_department_id: 1,
          },
        }
      )
      .toArray(),
    getLookupMaps(),
  ]);

  const empById = new Map(employees.map((e) => [e.id, e]));
  return stripMongoIds(reviews).map((r) => {
    const emp = empById.get(r.employee_id);
    return {
      ...r,
      emp_no: emp?.emp_no || "",
      employee_name: emp?.name || "",
      current_store_name: emp ? maps.storeNameById.get(emp.current_store_id) || "" : "",
      current_department_name: emp ? maps.deptNameById.get(emp.current_department_id) || "" : "",
    };
  });
}

export async function createPerformanceReview(input: {
  employee_id: number;
  review_period?: string;
  review_date?: string;
  rating: number;
  attendance_score?: number;
  sales_target_pct?: number;
  customer_service_score?: number;
  reviewer_name?: string;
  strengths?: string;
  improvements?: string;
  remarks?: string;
}): Promise<PerformanceReview> {
  const db = await getDb();
  const emp = await getEmployeeById(input.employee_id);
  if (!emp) throw new Error("Employee not found");

  const id = await nextSeqId(db, "performance_reviews");
  const doc: PerformanceReview = {
    id,
    employee_id: input.employee_id,
    review_period: input.review_period?.trim() || "2026 Q4",
    review_date: input.review_date || new Date().toISOString().slice(0, 10),
    rating: Math.min(5, Math.max(1, Number(input.rating) || 4)),
    attendance_score: Math.min(100, Math.max(0, Number(input.attendance_score ?? 95))),
    sales_target_pct: Math.max(0, Number(input.sales_target_pct ?? 100)),
    customer_service_score: Math.min(
      5,
      Math.max(1, Number(input.customer_service_score ?? 4))
    ),
    reviewer_name: input.reviewer_name?.trim() || "Store Manager",
    strengths: input.strengths?.trim() || "",
    improvements: input.improvements?.trim() || "",
    remarks: input.remarks?.trim() || "",
    created_at: nowTimestamp(),
  };

  await db.collection("performance_reviews").insertOne({ ...doc });
  return {
    ...doc,
    emp_no: emp.emp_no,
    employee_name: emp.name,
    current_store_name: emp.current_store_name || "",
    current_department_name: emp.current_department_name || "",
  };
}

export async function deletePerformanceReview(id: number): Promise<void> {
  const db = await getDb();
  await db.collection("performance_reviews").deleteOne({ id });
}
