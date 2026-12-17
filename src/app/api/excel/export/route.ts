import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { exportVacationPlanWorkbook } from "@/lib/excel-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth(req);
    const yearParam = req.nextUrl.searchParams.get("year");
    const year = yearParam ? Number(yearParam) : 2026;
    const buffer = await exportVacationPlanWorkbook(year);
    await logAudit(actor.username, "Excel Export", `Vacation-Plan-${year}.xlsx`, "");
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Vacation-Plan-${year}.xlsx"`,
      },
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
