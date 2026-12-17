import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { deleteDepartment, updateDepartment } from "@/lib/hr-service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const { id } = await context.params;
    const body = await req.json();
    const updated = await updateDepartment(Number(id), body);
    await logAudit(actor.username, "Update Department", updated.name, `ID #${id}`);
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
    await deleteDepartment(Number(id));
    await logAudit(actor.username, "Delete Department", `Dept #${id}`, "");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
