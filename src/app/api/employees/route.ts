import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { createEmployee, listEmployees } from "@/lib/hr-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    return NextResponse.json(await listEmployees());
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const body = await req.json();
    const emp = await createEmployee(body);
    await logAudit(actor.username, "Create Employee", `${emp.emp_no} ${emp.name}`, "");
    return NextResponse.json(emp, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
