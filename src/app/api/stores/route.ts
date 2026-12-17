import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, logAudit, requireAuth } from "@/lib/auth";
import { createStore, listStores } from "@/lib/hr-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    return NextResponse.json(await listStores());
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req, ["Super Admin", "HR Manager"]);
    const body = await req.json();
    const store = await createStore(body);
    await logAudit(actor.username, "Create Store", store.name, `Code: ${store.code}`);
    return NextResponse.json(store, { status: 201 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
