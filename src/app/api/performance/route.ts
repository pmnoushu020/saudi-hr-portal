import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { createPerformanceReview, listPerformanceReviews } from "@/lib/hr-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const empParam = req.nextUrl.searchParams.get("employeeId");
    return NextResponse.json(await listPerformanceReviews(empParam ? Number(empParam) : undefined));
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const body = await req.json();
    const review = await createPerformanceReview(body);
    await logAudit(
      actor.username,
      "Create Performance Review",
      `${review.emp_no} (${review.review_period})`,
      `Rating: ${review.rating}/5`
    );
    return NextResponse.json(review, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
