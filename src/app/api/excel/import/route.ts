import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { importExcelRows } from "@/lib/excel-service";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const body = await req.json();
    const result = await importExcelRows(body);
    await logAudit(
      actor.username,
      "Excel Import",
      `${result.createdEmployees} created, ${result.updatedEmployees} updated`,
      `Leaves: ${result.createdLeaves}, ReplaceAll: ${Boolean(body.replaceAll)}`
    );
    return NextResponse.json(result);
  } catch (err) {
    return authErrorResponse(err);
  }
}
