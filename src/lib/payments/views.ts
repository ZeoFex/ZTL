import type { Payment } from "@/generated/prisma";
import { displayUserName } from "@/lib/portal-data";
import { prisma } from "@/lib/prisma";

/** What a student or admin sees for a payment's state. */
export function paymentLabel(payment: Pick<Payment, "status" | "createdAt">, now = new Date()) {
  switch (payment.status) {
    case "PAID":
      return "Paid";
    case "PARTLY_REFUNDED":
      return "Partly refunded";
    case "REFUNDED":
      return "Refunded";
    case "FAILED":
      return "Failed";
    case "ABANDONED":
      return "Not completed";
    default:
      return now.getTime() - payment.createdAt.getTime() > 60 * 60_000 ? "Not completed" : "Waiting for payment";
  }
}

/** Where a tutor's share stands. */
export function payoutLabel(
  payment: Pick<Payment, "payoutStatus" | "payoutReleaseAt" | "tutorAmount">,
  now = new Date()
) {
  if (payment.payoutStatus === "PAID_OUT") return "Paid out";
  if (payment.payoutStatus === "NONE" || payment.tutorAmount <= 0) return "No payout";
  if (payment.payoutReleaseAt && payment.payoutReleaseAt.getTime() <= now.getTime()) return "Ready to pay";
  return "On hold";
}

export function tutorTotals(payments: Pick<Payment, "payoutStatus" | "payoutReleaseAt" | "tutorAmount">[], now = new Date()) {
  const totals = { onHold: 0, ready: 0, paidOut: 0 };
  for (const payment of payments) {
    const label = payoutLabel(payment, now);
    if (label === "On hold") totals.onHold += payment.tutorAmount;
    else if (label === "Ready to pay") totals.ready += payment.tutorAmount;
    else if (label === "Paid out") totals.paidOut += payment.tutorAmount;
  }
  return totals;
}

export async function namesFor(ids: string[]) {
  const people = await prisma.user.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: { id: true, name: true, firstName: true, lastName: true, email: true },
  });
  return new Map(people.map((person) => [person.id, displayUserName(person)]));
}

export function serializePayment(payment: Payment, names: Map<string, string>, now = new Date()) {
  return {
    id: payment.id,
    reference: payment.reference,
    kind: payment.kind,
    status: payment.status,
    label: paymentLabel(payment, now),
    subject: payment.subject,
    title: payment.title,
    scheduledAt: payment.scheduledAt.toISOString(),
    durationMinutes: payment.durationMinutes,
    createdAt: payment.createdAt.toISOString(),
    paidAt: payment.paidAt?.toISOString() ?? null,
    studentName: names.get(payment.studentId) ?? "Student",
    tutorName: names.get(payment.tutorId) ?? "Tutor",
    lessonAmount: payment.lessonAmount,
    serviceFee: payment.serviceFee,
    totalAmount: payment.totalAmount,
    commission: payment.commission,
    tutorAmount: payment.tutorAmount,
    refundAmount: payment.refundAmount,
    refundReason: payment.refundReason,
    channel: payment.channel,
    failureReason: payment.failureReason,
    hasClass: Boolean(payment.sessionId),
    payoutStatus: payment.payoutStatus,
    payoutLabel: payoutLabel(payment, now),
    payoutReleaseAt: payment.payoutReleaseAt?.toISOString() ?? null,
    paidOutAt: payment.paidOutAt?.toISOString() ?? null,
  };
}

export type PaymentView = ReturnType<typeof serializePayment>;
