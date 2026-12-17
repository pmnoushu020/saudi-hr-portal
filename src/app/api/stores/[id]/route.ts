import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { deleteStore, updateStore } from "@/lib/hr-service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const { id } = await context.params;
    const body = await req.json();
    const updated = await updateStore(Number(id), body);
    await logAudit(actor.username, "Update Store", updated.name, `ID #${id}`);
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
    await deleteStore(Number(id));
    await logAudit(actor.username, "Delete Store", `Store #${id}`, "");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
