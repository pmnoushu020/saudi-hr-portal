import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  createAdminUser,
  listAdminUsers,
  requireAuth,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, ["Super Admin", "HR Manager"]);
    return NextResponse.json(await listAdminUsers());
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin"]);
    const body = await req.json();
    const created = await createAdminUser(body, actor.username);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
