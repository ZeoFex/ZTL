import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { sendGroupPriceCounter } from "@/lib/email/study-group";
import { groupPriceError, priceGroupShare, toPesewas } from "@/lib/payments/fees";
import { PaystackError, paymentsEnabled } from "@/lib/payments/paystack";
import { startCheckout } from "@/lib/payments/service";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";
import { groupMembership } from "@/lib/study-groups";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("pay") }),
  z.object({
    action: z.literal("counter"),
    priceGhs: z.number().positive(),
    note: z.string().trim().max(500).optional(),
  }),
]);

/**
 * A member acts on a priced group class: pay their share, or ask the tutor
 * for a different price (only before anyone has paid).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; inviteId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only group members can do this" }, { status: 403 });
  }
  const userId = session.user.id;
  const { id, inviteId } = await params;
  const access = await groupMembership(id, userId);
  if (!access || !access.isMember) {
    return NextResponse.json({ error: "Join this group with its code first" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const invite = await prisma.studyGroupTutorInvite.findFirst({
    where: { id: inviteId, groupId: id },
    include: {
      tutor: { select: { name: true, email: true } },
      group: { select: { name: true } },
    },
  });
  if (!invite) return NextResponse.json({ error: "Invite not found" }, { status: 404 });
  if (invite.status !== "ACCEPTED" || !invite.tutoringSessionId || !invite.shareAmount) {
    return NextResponse.json({ error: "There is nothing to pay for this class" }, { status: 409 });
  }
  const classSession = await prisma.tutoringSession.findUnique({
    where: { id: invite.tutoringSessionId },
    select: { id: true, status: true, scheduledAt: true, participants: { select: { studentId: true } } },
  });
  if (!classSession || (classSession.status !== "SCHEDULED" && classSession.status !== "ACTIVE")) {
    return NextResponse.json({ error: "This class is no longer running" }, { status: 409 });
  }

  if (parsed.data.action === "counter") {
    const error = groupPriceError(parsed.data.priceGhs);
    if (error) return NextResponse.json({ error }, { status: 400 });
    const paidCount = await prisma.payment.count({
      where: { groupInviteId: invite.id, status: { in: ["PAID", "PARTLY_REFUNDED"] } },
    });
    if (paidCount > 0 || classSession.participants.length > 0) {
      return NextResponse.json(
        { error: "Someone has already paid, so the price can't change now" },
        { status: 409 }
      );
    }
    const counterPrice = toPesewas(parsed.data.priceGhs);
    // Reopen the invite for the tutor and take the unpaid class off the calendar.
    const reopened = await prisma.studyGroupTutorInvite.updateMany({
      where: { id: invite.id, status: "ACCEPTED", tutoringSessionId: classSession.id },
      data: {
        status: "PENDING",
        tutoringSessionId: null,
        priceTotal: null,
        shareAmount: null,
        shareCount: null,
        counterPrice,
        counterNote: parsed.data.note || null,
        respondedAt: null,
      },
    });
    if (reopened.count !== 1) {
      return NextResponse.json({ error: "This class changed. Reload and try again." }, { status: 409 });
    }
    await prisma.tutoringSession.update({ where: { id: classSession.id }, data: { status: "CANCELLED" } });
    await prisma.payment.updateMany({
      where: { groupInviteId: invite.id, status: "PENDING" },
      data: { status: "ABANDONED" },
    });
    const asker = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    await sendGroupPriceCounter({
      to: invite.tutor.email,
      tutorName: invite.tutor.name ?? "there",
      groupName: invite.group.name,
      askedBy: asker?.name ?? "A member",
      counterPrice,
      note: parsed.data.note,
    }).catch((err: unknown) => console.error("[study-group] counter email failed", err));
    return NextResponse.json({ ok: true });
  }

  // Pay my share.
  if (classSession.participants.some((row) => row.studentId === userId)) {
    return NextResponse.json({ error: "You have already paid for this class" }, { status: 409 });
  }
  if (classSession.scheduledAt.getTime() < Date.now() - 15 * 60_000) {
    return NextResponse.json({ error: "This class has already started" }, { status: 409 });
  }
  if (!paymentsEnabled()) {
    return NextResponse.json({ error: "Payments are not switched on yet" }, { status: 409 });
  }
  const student = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, timeZone: true },
  });
  if (!student) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  await prisma.payment.updateMany({
    where: { groupInviteId: invite.id, studentId: userId, status: "PENDING" },
    data: { status: "ABANDONED" },
  });
  try {
    const checkout = await startCheckout({
      kind: "GROUP_SHARE",
      studentId: userId,
      studentEmail: student.email,
      tutorId: invite.tutorId,
      hourlyRate: 0,
      price: priceGroupShare(invite.shareAmount),
      subject: invite.subject,
      title: `${invite.group.name}: ${invite.subject} with ${invite.tutor.name ?? "your tutor"}`,
      scheduledAt: classSession.scheduledAt,
      durationMinutes: invite.durationMinutes,
      timeZone: student.timeZone,
      groupInviteId: invite.id,
    });
    return NextResponse.json({ checkoutUrl: checkout.checkoutUrl, reference: checkout.payment.reference });
  } catch (error) {
    reportError("paystack-checkout", error);
    const message =
      error instanceof PaystackError ? "Payment could not start. Please try again." : "Could not start payment";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
