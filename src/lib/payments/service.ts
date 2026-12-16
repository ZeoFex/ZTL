import type { Payment } from "@/generated/prisma";
import { getAppBaseUrl } from "@/lib/app-url";
import { bookOpenSlot, bookRequestedTime, loadPeople, tutorHasClash, type BookResult } from "@/lib/book-session";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";
import { cancellationRefund, payoutReleaseAt, priceLesson } from "./fees";
import {
  createRefund,
  initializeTransaction,
  newPaymentReference,
  verifyTransaction,
  type PaystackTransaction,
} from "./paystack";

export const PAYMENT_RETURN_PATH = "/student/payments/return";

export async function startCheckout(params: {
  kind: "BOOKING" | "TIME_REQUEST";
  studentId: string;
  studentEmail: string;
  tutorId: string;
  hourlyRate: number;
  subject: string;
  title: string;
  scheduledAt: Date;
  startNow?: boolean;
  durationMinutes: number;
  timeZone?: string | null;
  timeRequestId?: string;
}) {
  const price = priceLesson(params.hourlyRate, params.durationMinutes);
  const reference = newPaymentReference();
  const payment = await prisma.payment.create({
    data: {
      reference,
      kind: params.kind,
      studentId: params.studentId,
      tutorId: params.tutorId,
      timeRequestId: params.timeRequestId ?? null,
      subject: params.subject,
      title: params.title,
      scheduledAt: params.scheduledAt,
      startNow: Boolean(params.startNow),
      durationMinutes: params.durationMinutes,
      timeZone: params.timeZone ?? null,
      ...price,
    },
  });
  try {
    const checkout = await initializeTransaction({
      email: params.studentEmail,
      amount: price.totalAmount,
      reference,
      callbackUrl: `${getAppBaseUrl()}${PAYMENT_RETURN_PATH}`,
      metadata: {
        paymentId: payment.id,
        kind: params.kind,
        subject: params.subject,
        cancel_action: `${getAppBaseUrl()}${PAYMENT_RETURN_PATH}?reference=${reference}`,
      },
    });
    return { payment, checkoutUrl: checkout.authorization_url, price };
  } catch (error) {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED", failureReason: "Could not open Paystack checkout" },
    });
    throw error;
  }
}

/** Give money back through Paystack and record it. Safe to call twice. */
export async function refundPayment(params: {
  payment: Pick<
    Payment,
    "id" | "reference" | "totalAmount" | "refundAmount" | "tutorAmount" | "payoutStatus" | "refundReason" | "refundedAt"
  >;
  amount: number;
  reason: string;
  /** What the tutor still earns afterwards. */
  tutorAmount?: number;
}): Promise<{ ok: true; refunded: number } | { ok: false; error: string }> {
  const { payment, reason } = params;
  const amount = Math.min(params.amount, payment.totalAmount - payment.refundAmount);
  if (amount <= 0) return { ok: true, refunded: 0 };

  const nextRefunded = payment.refundAmount + amount;
  const full = nextRefunded >= payment.totalAmount;
  // Reserve the refund first so two calls cannot refund the same money.
  const claimed = await prisma.payment.updateMany({
    where: { id: payment.id, refundAmount: payment.refundAmount, status: { in: ["PAID", "PARTLY_REFUNDED"] } },
    data: {
      refundAmount: nextRefunded,
      status: full ? "REFUNDED" : "PARTLY_REFUNDED",
      refundReason: reason,
      refundedAt: new Date(),
      failureReason: null,
      ...(params.tutorAmount !== undefined ? { tutorAmount: params.tutorAmount } : {}),
      ...(full || params.tutorAmount === 0 ? { payoutStatus: "NONE" as const } : {}),
    },
  });
  if (claimed.count === 0) return { ok: false, error: "This payment changed. Reload and try again." };

  try {
    await createRefund({ reference: payment.reference, amount, note: `ZTL: ${reason}` });
    return { ok: true, refunded: amount };
  } catch (error) {
    reportError("paystack-refund", error);
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        refundAmount: payment.refundAmount,
        status: payment.refundAmount > 0 ? "PARTLY_REFUNDED" : "PAID",
        tutorAmount: payment.tutorAmount,
        payoutStatus: payment.payoutStatus,
        refundReason: payment.refundReason,
        refundedAt: payment.refundedAt,
        failureReason: `Refund of ${amount} pesewas failed: ${error instanceof Error ? error.message : "unknown"}`,
      },
    });
    return { ok: false, error: "Paystack did not accept the refund. Try again from Payments." };
  }
}

export type ConfirmResult =
  | { state: "paid"; payment: Payment; classroomUrl: string | null }
  | { state: "refunded"; payment: Payment; reason: string }
  | { state: "pending" | "failed"; payment: Payment; reason?: string };

async function bookPaid(payment: Payment): Promise<BookResult> {
  const { student, tutor } = await loadPeople(payment.studentId, payment.tutorId);
  if (!student || !tutor) return { ok: false, error: "Account not found", status: 404 };

  if (payment.kind === "TIME_REQUEST") {
    const timeRequest = payment.timeRequestId
      ? await prisma.sessionTimeRequest.findUnique({ where: { id: payment.timeRequestId } })
      : null;
    if (!timeRequest || timeRequest.status !== "ACCEPTED") {
      return { ok: false, error: "The tutor's acceptance was withdrawn", status: 409 };
    }
    if (timeRequest.sessionId) return { ok: false, error: "This lesson was already paid for", status: 409 };
    if (timeRequest.proposedAt.getTime() < Date.now()) {
      return { ok: false, error: "The lesson time passed before payment arrived", status: 409 };
    }
    if (await tutorHasClash(tutor.id, timeRequest.proposedAt, timeRequest.durationMinutes)) {
      return { ok: false, error: "The tutor booked another class at that time", status: 409 };
    }
    return bookRequestedTime({ timeRequest, student, tutor });
  }

  const scheduledAt = payment.startNow ? new Date() : payment.scheduledAt;
  if (!payment.startNow && payment.scheduledAt.getTime() < Date.now() - 15 * 60_000) {
    return { ok: false, error: "The lesson time passed before payment arrived", status: 409 };
  }
  const result = await bookOpenSlot({
    student,
    tutor,
    title: payment.title,
    subject: payment.subject,
    scheduledAt,
    startNow: payment.startNow,
    timeZone: payment.timeZone,
  });
  if (result.ok && result.alreadyBooked) {
    return { ok: false, error: "You were already booked for this time", status: 409 };
  }
  return result;
}

/**
 * Check a payment with Paystack and, once it is paid, book the class.
 * Called from the webhook and from the page the student returns to, so it
 * must be safe to run twice at the same time.
 */
export async function confirmPayment(reference: string, known?: PaystackTransaction): Promise<ConfirmResult | null> {
  const payment = await prisma.payment.findUnique({ where: { reference } });
  if (!payment) return null;

  if (payment.status !== "PENDING" && payment.status !== "FAILED" && payment.status !== "ABANDONED") {
    return describe(payment);
  }

  const tx = known ?? (await verifyTransaction(reference));
  if (tx.status !== "success") {
    if (tx.status === "failed" || tx.status === "abandoned") {
      const updated = await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: tx.status === "failed" ? "FAILED" : "ABANDONED",
          failureReason: tx.gateway_response ?? null,
        },
      });
      return { state: "failed", payment: updated, reason: tx.gateway_response ?? undefined };
    }
    return { state: "pending", payment };
  }

  if (tx.amount !== payment.totalAmount || tx.currency !== payment.currency) {
    reportError("paystack-amount-mismatch", new Error(`${reference}: got ${tx.amount} ${tx.currency}`));
    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED", failureReason: "Amount did not match. Support will check it." },
    });
    return { state: "failed", payment: updated, reason: updated.failureReason ?? undefined };
  }

  const claimed = await prisma.payment.updateMany({
    where: { id: payment.id, status: { in: ["PENDING", "FAILED", "ABANDONED"] } },
    data: {
      status: "PAID",
      paidAt: tx.paid_at ? new Date(tx.paid_at) : new Date(),
      channel: tx.channel ?? null,
      paystackId: String(tx.id),
      failureReason: null,
    },
  });
  const paid = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
  if (claimed.count === 0) return describe(paid);

  let booked: BookResult;
  try {
    booked = await bookPaid(paid);
  } catch (error) {
    reportError("paid-booking", error);
    booked = { ok: false, error: "We could not book the class", status: 500 };
  }

  if (!booked.ok) {
    const refund = await refundPayment({
      payment: paid,
      amount: paid.totalAmount,
      reason: booked.error,
      tutorAmount: 0,
    });
    const after = await prisma.payment.findUniqueOrThrow({ where: { id: paid.id } });
    if (!refund.ok) {
      return { state: "failed", payment: after, reason: `${booked.error}. Support will refund you.` };
    }
    return { state: "refunded", payment: after, reason: booked.error };
  }

  const done = await prisma.payment.update({
    where: { id: paid.id },
    data: {
      sessionId: booked.sessionId,
      scheduledAt: paid.startNow ? new Date() : paid.scheduledAt,
      payoutStatus: "HELD",
      payoutReleaseAt: payoutReleaseAt(paid.startNow ? new Date() : paid.scheduledAt, paid.durationMinutes),
    },
  });
  return { state: "paid", payment: done, classroomUrl: booked.classroomUrl };
}

async function describe(payment: Payment): Promise<ConfirmResult> {
  if (payment.status === "PAID" && !payment.sessionId) {
    // Another request is still booking the class.
    const stuck = !payment.paidAt || Date.now() - payment.updatedAt.getTime() > 2 * 60_000;
    return stuck
      ? {
          state: "failed",
          payment,
          reason: "We received your payment but could not book the class. Support will book it or refund you",
        }
      : { state: "pending", payment };
  }
  if (payment.status === "PAID" || payment.status === "PARTLY_REFUNDED") {
    const room = payment.sessionId
      ? await prisma.tutoringSession.findUnique({ where: { id: payment.sessionId }, select: { roomId: true } })
      : null;
    return { state: "paid", payment, classroomUrl: room ? `/classroom/${room.roomId}` : null };
  }
  if (payment.status === "REFUNDED") {
    return { state: "refunded", payment, reason: payment.refundReason ?? "Refunded" };
  }
  if (payment.status === "PENDING") return { state: "pending", payment };
  return { state: "failed", payment, reason: payment.failureReason ?? undefined };
}

/**
 * A paid class was cancelled: refund by the cancellation rules.
 * Pass studentId when only one student left a shared class.
 */
export async function refundCancelledClass(params: {
  sessionId: string;
  cancelledBy: "tutor" | "student";
  studentId?: string;
}) {
  const payments = await prisma.payment.findMany({
    where: {
      sessionId: params.sessionId,
      status: { in: ["PAID", "PARTLY_REFUNDED"] },
      ...(params.studentId ? { studentId: params.studentId } : {}),
    },
  });
  const results = [];
  for (const payment of payments) {
    const plan = cancellationRefund({ payment, cancelledBy: params.cancelledBy });
    if (plan.refundAmount <= 0) continue;
    results.push(
      await refundPayment({
        payment,
        amount: plan.refundAmount,
        reason: plan.reason,
        tutorAmount: plan.tutorAmount,
      })
    );
  }
  return results;
}
