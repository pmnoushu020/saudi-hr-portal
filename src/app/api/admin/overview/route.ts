import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  getAppSettings,
  listAdminUsers,
  listAuditLogs,
  requireAuth,
} from "@/lib/auth";
import {
  listDepartments,
  listEmployees,
  listLeaves,
  listPerformanceReviews,
  listStores,
  listTransferHistory,
} from "@/lib/hr-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const [adminUsers, settings, auditLogs, employees, stores, departments, leaves, transfers, performance] =
      await Promise.all([
        listAdminUsers(),
        getAppSettings(),
        listAuditLogs(100),
        listEmployees(),
        listStores(),
        listDepartments(),
        listLeaves(),
        listTransferHistory(),
        listPerformanceReviews(),
      ]);
    const stats = {
      employees: employees.length,
      stores: stores.length,
      departments: departments.length,
      leaves: leaves.length,
      transfers: transfers.length,
      performance: performance.length,
    };
    return NextResponse.json({ adminUsers, settings, auditLogs, stats });
  } catch (err) {
    return authErrorResponse(err);
  }
}
