import { NextResponse } from "next/server";
import { listDeletionRequests } from "@/lib/account-deletion";
import { requireSuperAdmin } from "@/lib/admin-auth";

const STATUSES = new Set(["PENDING", "APPROVED", "DECLINED", "CANCELLED", "ALL"]);

export async function GET(request: Request) {
  const authResult = await requireSuperAdmin();
  if ("error" in authResult) return authResult.error;
  const status = new URL(request.url).searchParams.get("status") ?? "PENDING";
  if (!STATUSES.has(status)) return NextResponse.json({ error: "Unknown status" }, { status: 400 });
  return NextResponse.json({ requests: await listDeletionRequests(status) });
}
