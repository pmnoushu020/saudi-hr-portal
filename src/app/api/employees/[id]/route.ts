import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { deleteEmployee, getEmployeeById, updateEmployee } from "@/lib/hr-service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth(req);
    const { id } = await context.params;
    const emp = await getEmployeeById(Number(id));
    if (!emp) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(emp);
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const { id } = await context.params;
    const body = await req.json();
    const updated = await updateEmployee(Number(id), body);
    await logAudit(actor.username, "Update Employee", `${updated.emp_no} ${updated.name}`, "");
    return NextResponse.json(updated);
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const { id } = await context.params;
    await deleteEmployee(Number(id));
    await logAudit(actor.username, "Delete Employee", `Employee #${id}`, "");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
