import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { createDepartment, listDepartments } from "@/lib/hr-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    return NextResponse.json(await listDepartments());
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const body = await req.json();
    const dept = await createDepartment(body);
    await logAudit(actor.username, "Create Department", dept.name, `Code: ${dept.code}`);
    return NextResponse.json(dept, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
