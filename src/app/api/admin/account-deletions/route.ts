import { NextResponse } from "next/server";
import { z } from "zod";
import { adminStartDeletion, listDeletionRequests } from "@/lib/account-deletion";
import { requireSuperAdmin } from "@/lib/admin-auth";

const STATUSES = new Set(["PENDING", "APPROVED", "DECLINED", "CANCELLED", "ALL"]);

export async function GET(request: Request) {
  const authResult = await requireSuperAdmin();
  if ("error" in authResult) return authResult.error;
  const status = new URL(request.url).searchParams.get("status") ?? "PENDING";
  if (!STATUSES.has(status)) return NextResponse.json({ error: "Unknown status" }, { status: 400 });
  return NextResponse.json({ requests: await listDeletionRequests(status) });
}

const startSchema = z.object({ userId: z.string().min(1), reason: z.string() });

/** Admin > Users > Delete starts a reviewed deletion with the admin's reason. */
export async function POST(request: Request) {
  const authResult = await requireSuperAdmin();
  if ("error" in authResult) return authResult.error;
  const parsed = startSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a user and write a reason" }, { status: 400 });
  const result = await adminStartDeletion({ ...parsed.data, adminId: authResult.session.user.id! });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ requestId: result.requestId }, { status: 201 });
}
