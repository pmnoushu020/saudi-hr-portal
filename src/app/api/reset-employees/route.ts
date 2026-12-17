import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { clearAllEmployeesAndLeaves } from "@/lib/hr-service";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin"]);
    await clearAllEmployeesAndLeaves();
    await logAudit(actor.username, "Reset Employees", "Database", "Cleared all employees, leaves & swaps");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
