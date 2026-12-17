import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  deleteAdminUser,
  requireAuth,
  updateAdminUser,
} from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(req, ["Super Admin"]);
    const { id } = await context.params;
    const body = await req.json();
    const updated = await updateAdminUser(Number(id), body, actor.username);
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
    const actor = await requireAuth(req, ["Super Admin"]);
    const { id } = await context.params;
    await deleteAdminUser(Number(id), actor.id, actor.username);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
