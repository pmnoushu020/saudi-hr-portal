import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { deletePerformanceReview } from "@/lib/hr-service";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const { id } = await context.params;
    await deletePerformanceReview(Number(id));
    await logAudit(actor.username, "Delete Performance Review", `Review #${id}`, "");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
