import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { deleteLeave, updateLeaveStatus } from "@/lib/hr-service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const { id } = await context.params;
    const body = await req.json();
    const updated = await updateLeaveStatus(Number(id), body.status);
    await logAudit(actor.username, "Update Leave Status", `Leave #${id}`, `Status: ${body.status}`);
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
    await deleteLeave(Number(id));
    await logAudit(actor.username, "Delete Leave", `Leave #${id}`, "");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
