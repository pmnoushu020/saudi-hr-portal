import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireAuth, updateAppSettings } from "@/lib/auth";

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin"]);
    const body = await req.json();
    const settings = await updateAppSettings(body, actor.username);
    return NextResponse.json(settings);
  } catch (err) {
    return authErrorResponse(err);
  }
}
