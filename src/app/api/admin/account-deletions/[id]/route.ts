import { NextResponse } from "next/server";
import { z } from "zod";
import { reviewDeletionRequest } from "@/lib/account-deletion";
import { requireSuperAdmin } from "@/lib/admin-auth";

const schema = z.object({
  action: z.enum(["approve", "decline"]),
  note: z.string().max(2000).optional(),
});

/** Approve (permanently delete the account) or decline with a note. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authResult = await requireSuperAdmin();
  if ("error" in authResult) return authResult.error;
  const { session, adminTier } = authResult;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose approve or decline" }, { status: 400 });

  const { id } = await params;
  const result = await reviewDeletionRequest({
    requestId: id,
    action: parsed.data.action,
    note: parsed.data.note,
    approver: { id: session.user.id!, email: session.user.email, tier: adminTier },
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, status: result.status });
}
