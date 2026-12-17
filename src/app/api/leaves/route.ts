import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { createLeave, listLeaves } from "@/lib/hr-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const yearParam = req.nextUrl.searchParams.get("year");
    const year = yearParam ? Number(yearParam) : undefined;
    return NextResponse.json(await listLeaves(year));
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const body = await req.json();
    const leave = await createLeave(body);
    await logAudit(
      actor.username,
      "Create Leave",
      `${leave.emp_no} (${leave.leave_type})`,
      `${leave.start_date} to ${leave.end_date} (${leave.days}d)`
    );
    return NextResponse.json(leave, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
