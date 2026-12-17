export type EmploymentStatus =
  | "Active"
  | "On Leave"
  | "Probation"
  | "Resigned"
  | "Terminated";

export type IdType = "Iqama" | "National ID";

export type ContractType = "Limited" | "Unlimited" | "Part-Time";

export type LeaveType =
  | "Annual"
  | "Sick"
  | "Hajj"
  | "Unpaid"
  | "Marriage"
  | "Bereavement"
  | "Maternity"
  | "Paternity"
  | "Emergency";

export type LeaveStatus = "Approved" | "Pending" | "Rejected" | "Completed";

export type TransferType = "Temporary Swap" | "Permanent Transfer" | "Two-Way Swap";

export interface Store {
  id: number;
  code: string;
  name: string;
  location: string;
  city: string;
  manager_name: string;
  is_active: number;
  created_at: string;
  updated_at: string;
  active_employee_count?: number;
  working_employee_count?: number;
}

export interface Department {
  id: number;
  code: string;
  name: string;
  description: string;
  is_active: number;
  created_at: string;
  employee_count?: number;
}

export interface Employee {
  id: number;
  emp_no: string;
  name: string;
  arabic_name: string;
  nationality: string;
  is_saudi: number;
  gender: string;
  mobile: string;
  email: string;
  emergency_contact: string;
  job_title: string;
  home_store_id: number;
  home_department_id: number;
  current_store_id: number;
  current_department_id: number;
  swap_until_date: string | null;
  swap_reason: string | null;
  joining_date: string;
  status: EmploymentStatus;
  id_type: IdType;
  id_number: string;
  id_expiry_date: string | null;
  passport_number: string;
  passport_expiry_date: string | null;
  contract_type: ContractType;
  qiwa_contract_id: string;
  contract_start_date: string | null;
  contract_expiry_date: string | null;
  gosi_number: string;
  gosi_status: string;
  medical_insurance_class: string;
  medical_insurance_expiry: string | null;
  baladiya_card_number: string;
  baladiya_issue_date: string | null;
  baladiya_expiry_date: string | null;
  baladiya_municipality: string;
  bank_name: string;
  iban: string;
  salary_payment_mode: string;
  basic_salary: number;
  housing_allowance: number;
  transport_allowance: number;
  food_allowance: number;
  other_allowance: number;
  deductions: number;
  annual_leave_override: number | null;
  leave_opening_balance: number;
  notes: string;
  created_at: string;
  updated_at: string;
  // Joined fields
  home_store_name?: string;
  home_department_name?: string;
  current_store_name?: string;
  current_department_name?: string;
}

export interface LeaveRecord {
  id: number;
  employee_id: number;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days: number;
  status: LeaveStatus;
  exit_reentry_required: number;
  ticket_provided: number;
  reliever_emp_no: string;
  remarks: string;
  year: number;
  created_at: string;
  // Joined fields
  emp_no?: string;
  employee_name?: string;
  current_store_name?: string;
  current_department_name?: string;
}

export interface TransferHistory {
  id: number;
  employee_id: number;
  transfer_type: TransferType;
  from_store_id: number;
  to_store_id: number;
  from_department_id: number;
  to_department_id: number;
  effective_date: string;
  end_date: string | null;
  reason: string;
  is_active_swap: number;
  created_by: string;
  created_at: string;
  // Joined fields
  emp_no?: string;
  employee_name?: string;
  from_store_name?: string;
  to_store_name?: string;
  from_department_name?: string;
  to_department_name?: string;
}

export interface DocumentAlert {
  employee_id: number;
  emp_no: string;
  employee_name: string;
  store_name: string;
  department_name: string;
  document_type:
    | "Iqama / National ID"
    | "Passport"
    | "Qiwa Contract"
    | "Medical Insurance"
    | "Baladiya Card";
  document_number: string;
  expiry_date: string;
  days_remaining: number;
  severity: "expired" | "critical" | "warning" | "ok";
}

export interface PerformanceReview {
  id: number;
  employee_id: number;
  review_period: string;
  review_date: string;
  rating: number;
  attendance_score: number;
  sales_target_pct: number;
  customer_service_score: number;
  reviewer_name: string;
  strengths: string;
  improvements: string;
  remarks: string;
  created_at: string;
  // Joined fields
  emp_no?: string;
  employee_name?: string;
  current_store_name?: string;
  current_department_name?: string;
}

export type AdminRole = "Super Admin" | "HR Manager" | "Store Viewer";

export interface AdminUser {
  id: number;
  username: string;
  full_name: string;
  role: AdminRole;
  is_active: number;
  last_login_at: string | null;
  created_at: string;
}

export interface AppSettings {
  company_name: string;
  default_plan_year: number;
  doc_alert_window_days: number;
  allow_store_swaps: boolean;
}

export interface AuditLog {
  id: number;
  actor: string;
  action: string;
  target: string;
  details: string;
  created_at: string;
}
