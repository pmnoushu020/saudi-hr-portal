import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import {
  listTransferHistory,
  returnEmployeeHome,
  swapOrTransferEmployee,
} from "@/lib/hr-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    return NextResponse.json(await listTransferHistory());
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const body = await req.json();
    if (body.action === "return_home") {
      const emp = await returnEmployeeHome(Number(body.employeeId));
      await logAudit(actor.username, "Return Employee Home", `${emp.emp_no} ${emp.name}`, "");
      return NextResponse.json({ employee: emp });
    }
    const records = await swapOrTransferEmployee(body);
    await logAudit(actor.username, "Store/Dept Swap", `Employee #${body.employeeId}`, `Mode: ${body.mode}`);
    return NextResponse.json({ records }, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
