import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, getAppSettings, requireAuth } from "@/lib/auth";
import {
  listDepartments,
  listEmployees,
  listLeaves,
  listPerformanceReviews,
  listStores,
  listTransferHistory,
} from "@/lib/hr-service";
import { collectDocumentAlerts, SAUDI_HOLIDAYS_2026 } from "@/lib/saudi-hr";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const [stores, departments, employees, leaves, transfers, performance, settings] =
      await Promise.all([
        listStores(),
        listDepartments(),
        listEmployees(),
        listLeaves(),
        listTransferHistory(),
        listPerformanceReviews(),
        getAppSettings(),
      ]);
    const alerts = collectDocumentAlerts(employees);

    return NextResponse.json({
      stores,
      departments,
      employees,
      leaves,
      transfers,
      performance,
      alerts,
      holidays: SAUDI_HOLIDAYS_2026,
      settings,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
