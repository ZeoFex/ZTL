import { NextResponse } from "next/server";
import { z } from "zod";
import { reviewDeletionRequest } from "@/lib/account-deletion";
import { cleanDeletionParts } from "@/lib/account-deletion-rules";
import { requireSuperAdmin } from "@/lib/admin-auth";

const schema = z.object({
  action: z.enum(["approve", "decline"]),
  note: z.string().max(2000).optional(),
  /** Extra things to delete; everything not listed is kept. */
  parts: z.array(z.string()).optional(),
});

/** Approve (remove the person's details, plus any ticked parts) or decline with a note. */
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
    parts: cleanDeletionParts(parsed.data.parts),
    approver: { id: session.user.id!, email: session.user.email, tier: adminTier },
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, status: result.status });
}
