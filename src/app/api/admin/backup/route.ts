import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  getAppSettings,
  listAdminUsers,
  logAudit,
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
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const [settings, adminUsers, stores, departments, employees, leaves, transfers, performance] =
      await Promise.all([
        getAppSettings(),
        listAdminUsers(),
        listStores(),
        listDepartments(),
        listEmployees(),
        listLeaves(),
        listTransferHistory(),
        listPerformanceReviews(),
      ]);
    const snapshot = {
      exportedAt: new Date().toISOString(),
      exportedBy: actor.username,
      settings,
      adminUsers,
      stores,
      departments,
      employees,
      leaves,
      transfers,
      performance,
    };
    await logAudit(actor.username, "Download Backup", "Database", "Exported full JSON snapshot");

    return new NextResponse(JSON.stringify(snapshot, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="saudi-hr-backup-${new Date()
          .toISOString()
          .slice(0, 10)}.json"`,
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
