import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { DOWNLOAD_DAYS } from "@/lib/library";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  action: z.enum(["approve", "decline"]),
  note: z.string().trim().max(500).optional(),
  days: z.number().int().min(1).max(90).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await requireSuperAdmin();
  if ("error" in result) return result.error;
  const reviewerId = result.session.user?.id ?? null;
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { action, note, days } = parsed.data;
  const now = new Date();
  const updated = await prisma.libraryDownloadRequest.updateMany({
    where: { id, status: "PENDING" },
    data:
      action === "approve"
        ? {
            status: "APPROVED",
            reviewNote: note || null,
            reviewedById: reviewerId,
            reviewedAt: now,
            expiresAt: new Date(now.getTime() + (days ?? DOWNLOAD_DAYS) * 86_400_000),
          }
        : { status: "DECLINED", reviewNote: note || null, reviewedById: reviewerId, reviewedAt: now },
  });
  if (updated.count === 0) {
    return NextResponse.json({ error: "Only waiting requests can be reviewed" }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
