import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { tutorLatePenalty } from "@/lib/payments/fees";
import { markPayoutSent, refundPayment } from "@/lib/payments/service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("refund"),
    /** Pesewas; leave out for everything that is left. */
    amount: z.number().int().positive().optional(),
    reason: z.string().trim().min(3).max(200),
    /** Leave the tutor nothing (e.g. tutor did not show up). */
    clearTutorShare: z.boolean().optional(),
  }),
  z.object({
    /** The tutor never opened the class: full refund and the late penalty. */
    action: z.literal("tutor-no-show"),
  }),
  z.object({
    action: z.literal("mark-paid-out"),
    note: z.string().trim().max(200).optional(),
  }),
]);

/** Admin refunds a payment or records that the tutor was paid. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireSuperAdmin();
  if ("error" in admin) return admin.error;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { id } = await params;
  const payment = await prisma.payment.findUnique({ where: { id } });
  if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });

  if (parsed.data.action === "refund") {
    if (payment.status !== "PAID" && payment.status !== "PARTLY_REFUNDED") {
      return NextResponse.json({ error: "Only paid payments can be refunded" }, { status: 409 });
    }
    if (payment.payoutStatus === "PAID_OUT") {
      return NextResponse.json(
        { error: "The tutor was already paid for this lesson. Recover it from the tutor first." },
        { status: 409 }
      );
    }
    const left = payment.totalAmount - payment.refundAmount;
    const amount = parsed.data.amount ?? left;
    if (amount > left) {
      return NextResponse.json({ error: "That is more than what is left on this payment" }, { status: 400 });
    }
    // The tutor's share shrinks in step with the refund.
    const tutorAmount = parsed.data.clearTutorShare
      ? 0
      : Math.max(0, Math.round((payment.tutorAmount * (left - amount)) / left));
    const result = await refundPayment({ payment, amount, reason: parsed.data.reason, tutorAmount });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
    return NextResponse.json({ ok: true, refunded: result.refunded });
  }

  if (parsed.data.action === "tutor-no-show") {
    if (payment.status !== "PAID" && payment.status !== "PARTLY_REFUNDED") {
      return NextResponse.json({ error: "Only paid payments can be refunded" }, { status: 409 });
    }
    if (payment.classHeldAt) {
      return NextResponse.json({ error: "The tutor opened this class, so it was not a no-show" }, { status: 409 });
    }
    const result = await refundPayment({
      payment,
      amount: payment.totalAmount - payment.refundAmount,
      reason: "Tutor did not show up",
      tutorAmount: 0,
      tutorPenalty: tutorLatePenalty(payment.tutorAmount),
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 });
    return NextResponse.json({ ok: true, refunded: result.refunded });
  }

  const sent = await markPayoutSent(id, parsed.data.note || null);
  if (!sent.ok) return NextResponse.json({ error: sent.error }, { status: 409 });
  return NextResponse.json(sent);
}
