export type TargetFieldKey =
  | "emp_no"
  | "name"
  | "arabic_name"
  | "nationality"
  | "job_title"
  | "store"
  | "department"
  | "joining_date"
  | "status"
  | "mobile"
  | "email"
  | "id_number"
  | "id_expiry_date"
  | "passport_number"
  | "passport_expiry_date"
  | "contract_type"
  | "qiwa_contract_id"
  | "contract_expiry_date"
  | "gosi_number"
  | "medical_insurance_expiry"
  | "baladiya_card_number"
  | "baladiya_issue_date"
  | "baladiya_expiry_date"
  | "baladiya_municipality"
  | "basic_salary"
  | "housing_allowance"
  | "transport_allowance"
  | "food_allowance"
  | "other_allowance"
  | "deductions"
  | "total_salary"
  | "bank_name"
  | "iban"
  | "salary_payment_mode"
  | "annual_leave_override"
  | "leave_opening_balance"
  | "leave_type"
  | "leave_start"
  | "leave_end"
  | "leave_days"
  | "remarks";

export const TARGET_FIELDS: Array<{ key: TargetFieldKey; label: string; required?: boolean }> = [
  { key: "emp_no", label: "Emp No." },
  { key: "name", label: "Employee Name" },
  { key: "arabic_name", label: "Arabic Name" },
  { key: "nationality", label: "Nationality" },
  { key: "job_title", label: "Job Title / Designation" },
  { key: "store", label: "Store / Branch" },
  { key: "department", label: "Department" },
  { key: "joining_date", label: "Joining Date (DOJ)" },
  { key: "status", label: "Status" },
  { key: "mobile", label: "Mobile" },
  { key: "email", label: "Email" },
  { key: "id_number", label: "Iqama / National ID No." },
  { key: "id_expiry_date", label: "Iqama / ID Expiry" },
  { key: "passport_number", label: "Passport No." },
  { key: "passport_expiry_date", label: "Passport Expiry" },
  { key: "contract_type", label: "Contract Type" },
  { key: "qiwa_contract_id", label: "Qiwa Contract ID" },
  { key: "contract_expiry_date", label: "Contract Expiry" },
  { key: "gosi_number", label: "GOSI Number" },
  { key: "medical_insurance_expiry", label: "Medical Insurance Expiry" },
  { key: "baladiya_card_number", label: "Baladiya Card No." },
  { key: "baladiya_issue_date", label: "Baladiya Issue Date" },
  { key: "baladiya_expiry_date", label: "Baladiya Expiry Date" },
  { key: "baladiya_municipality", label: "Baladiya Municipality" },
  { key: "basic_salary", label: "Basic Salary" },
  { key: "housing_allowance", label: "Housing Allowance" },
  { key: "transport_allowance", label: "Transport Allowance" },
  { key: "food_allowance", label: "Food Allowance" },
  { key: "other_allowance", label: "Other Allowance" },
  { key: "deductions", label: "Deductions" },
  { key: "total_salary", label: "Total / Gross Salary" },
  { key: "bank_name", label: "Bank Name" },
  { key: "iban", label: "IBAN" },
  { key: "salary_payment_mode", label: "Payment Mode" },
  { key: "annual_leave_override", label: "Annual Leave Entitlement" },
  { key: "leave_opening_balance", label: "Opening / Carry-Forward Balance" },
  { key: "leave_type", label: "Leave Type" },
  { key: "leave_start", label: "Leave / Vacation Start Date" },
  { key: "leave_end", label: "Leave / Vacation End Date" },
  { key: "leave_days", label: "Leave Days" },
  { key: "remarks", label: "Remarks / Notes" },
];
