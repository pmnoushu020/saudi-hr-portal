import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireAuth } from "@/lib/auth";
import { inspectExcelWorkbook } from "@/lib/excel-service";

export async function POST(req: NextRequest) {
  try {
    await requireAuth(req, ["Super Admin", "HR Manager"]);
    const formData = await req.formData();
    const file = formData.get("file");
    const sheetName = formData.get("sheetName")?.toString();
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No Excel file uploaded" }, { status: 400 });
    }
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const result = inspectExcelWorkbook(buffer, sheetName);
    return NextResponse.json(result);
  } catch (err) {
    return authErrorResponse(err);
  }
}
