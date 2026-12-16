import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { hourlyRateError, priceLesson } from "@/lib/payments/fees";
import { paymentsEnabled } from "@/lib/payments/paystack";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const select = {
  hourlyRate: true,
  payoutMethod: true,
  payoutProvider: true,
  payoutAccountName: true,
  payoutAccountNumber: true,
} as const;

async function tutorId() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "TUTOR") return null;
  return session.user.id;
}

export async function GET() {
  const id = await tutorId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await prisma.tutorProfile.findUnique({ where: { userId: id }, select });
  if (!profile) return NextResponse.json({ error: "Finish your tutor profile first" }, { status: 404 });
  return NextResponse.json({
    enabled: paymentsEnabled(),
    ...profile,
    hourlyRate: profile.hourlyRate ?? 0,
    example: profile.hourlyRate ? priceLesson(profile.hourlyRate, 60) : null,
  });
}

const schema = z
  .object({
    hourlyRate: z.number(),
    payoutMethod: z.enum(["MOMO", "BANK"]).nullable(),
    payoutProvider: z.string().trim().max(60).nullable(),
    payoutAccountName: z.string().trim().max(100).nullable(),
    payoutAccountNumber: z
      .string()
      .trim()
      .max(30)
      .regex(/^[0-9 +-]*$/, "Use digits only for the number")
      .nullable(),
  })
  .partial();

export async function PATCH(request: Request) {
  const id = await tutorId();
  if (!id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  }
  const data = parsed.data;
  if (data.hourlyRate !== undefined) {
    const problem = hourlyRateError(data.hourlyRate);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }
  const profile = await prisma.tutorProfile.findUnique({ where: { userId: id }, select: { id: true } });
  if (!profile) return NextResponse.json({ error: "Finish your tutor profile first" }, { status: 404 });

  const updated = await prisma.tutorProfile.update({
    where: { userId: id },
    data: {
      ...(data.hourlyRate !== undefined ? { hourlyRate: data.hourlyRate || null } : {}),
      ...(data.payoutMethod !== undefined ? { payoutMethod: data.payoutMethod } : {}),
      ...(data.payoutProvider !== undefined ? { payoutProvider: data.payoutProvider || null } : {}),
      ...(data.payoutAccountName !== undefined ? { payoutAccountName: data.payoutAccountName || null } : {}),
      ...(data.payoutAccountNumber !== undefined ? { payoutAccountNumber: data.payoutAccountNumber || null } : {}),
    },
    select,
  });
  return NextResponse.json({ ok: true, ...updated, hourlyRate: updated.hourlyRate ?? 0 });
}
