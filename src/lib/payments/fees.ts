/**
 * ZTL lesson pricing. All money values are whole pesewas (GH₵1 = 100 pesewas)
 * so nothing is lost to floating point.
 */
export const COMMISSION_RATE = 0.15;
export const SERVICE_FEE_RATE = 0.03;
export const MIN_SERVICE_FEE = 200; // GH₵2
export const MIN_HOURLY_RATE_GHS = 10;
export const MAX_HOURLY_RATE_GHS = 2000;
/** Cancelling or moving a class this close to its start costs a penalty. */
export const FREE_CHANGE_HOURS = 3;
/** Share of the lesson kept (student) or taken from earnings (tutor) when late. */
export const LATE_PENALTY_RATE = 0.25;
/** Earnings stay on hold this long after the class ends, for complaints. */
export const PAYOUT_HOLD_HOURS = 24;

export type LessonPrice = {
  lessonAmount: number;
  serviceFee: number;
  totalAmount: number;
  commission: number;
  tutorAmount: number;
};

export function toPesewas(cedis: number) {
  return Math.round(cedis * 100);
}

/** Price of one lesson from the tutor's hourly rate (in cedis). */
export function priceLesson(hourlyRate: number, durationMinutes: number): LessonPrice {
  const lessonAmount = Math.round((toPesewas(hourlyRate) * durationMinutes) / 60);
  const serviceFee = Math.max(MIN_SERVICE_FEE, Math.round(lessonAmount * SERVICE_FEE_RATE));
  const commission = Math.round(lessonAmount * COMMISSION_RATE);
  return {
    lessonAmount,
    serviceFee,
    totalAmount: lessonAmount + serviceFee,
    commission,
    tutorAmount: lessonAmount - commission,
  };
}

/** A tutor charges for lessons only once they have set a price. */
export function tutorCharges(hourlyRate: number | null | undefined) {
  return typeof hourlyRate === "number" && hourlyRate > 0;
}

export function hourlyRateError(value: number) {
  if (!Number.isFinite(value)) return "Enter a price";
  if (value === 0) return null; // 0 means free lessons
  if (value < MIN_HOURLY_RATE_GHS) return `The lowest price is GH₵${MIN_HOURLY_RATE_GHS} an hour`;
  if (value > MAX_HOURLY_RATE_GHS) return `The highest price is GH₵${MAX_HOURLY_RATE_GHS} an hour`;
  if (Math.round(value * 100) !== value * 100) return "Use at most two decimal places";
  return null;
}

export type CancelRefund = {
  /** Pesewas to send back to the student. */
  refundAmount: number;
  /** What the tutor still earns from this payment after the refund. */
  tutorAmount: number;
  /** Taken from the tutor's later payouts. */
  tutorPenalty: number;
  reason: string;
};

/** Is this change inside the penalty window before the class? */
export function isLateChange(scheduledAt: Date, now = new Date()) {
  return scheduledAt.getTime() - now.getTime() < FREE_CHANGE_HOURS * 3_600_000;
}

/** The penalty a tutor pays for a late cancel, late move or no-show. */
export function tutorLatePenalty(tutorAmount: number) {
  return Math.round(tutorAmount * LATE_PENALTY_RATE);
}

/**
 * What happens to a paid lesson when it is cancelled.
 * - Either side, 3+ hours before: full refund, no penalty.
 * - Tutor, later (or no-show): full refund to the student, and 25% of the
 *   tutor's share comes off their next payout.
 * - Student, later but before the start: 75% of the lesson back; the tutor
 *   keeps 25% of their share for holding the slot. The service fee is kept.
 * - Student, after the start: nothing back (a no-show pays in full).
 */
export function cancellationRefund(params: {
  payment: Pick<LessonPrice, "lessonAmount" | "totalAmount" | "tutorAmount"> & {
    scheduledAt: Date;
    refundAmount?: number;
  };
  cancelledBy: "tutor" | "student";
  now?: Date;
}): CancelRefund {
  const { payment, cancelledBy } = params;
  const now = params.now ?? new Date();
  const already = payment.refundAmount ?? 0;
  const left = Math.max(0, payment.totalAmount - already);
  const late = isLateChange(payment.scheduledAt, now);

  if (cancelledBy === "tutor") {
    return {
      refundAmount: left,
      tutorAmount: 0,
      tutorPenalty: late ? tutorLatePenalty(payment.tutorAmount) : 0,
      reason: late ? "Tutor cancelled less than 3 hours before" : "Tutor cancelled the class",
    };
  }
  if (!late) {
    return { refundAmount: left, tutorAmount: 0, tutorPenalty: 0, reason: "Student cancelled 3+ hours before" };
  }
  if (payment.scheduledAt.getTime() > now.getTime()) {
    return {
      refundAmount: Math.min(left, payment.lessonAmount - Math.round(payment.lessonAmount * LATE_PENALTY_RATE)),
      tutorAmount: Math.round(payment.tutorAmount * LATE_PENALTY_RATE),
      tutorPenalty: 0,
      reason: "Student cancelled less than 3 hours before",
    };
  }
  return {
    refundAmount: 0,
    tutorAmount: payment.tutorAmount,
    tutorPenalty: 0,
    reason: "Class had already started",
  };
}

export function payoutReleaseAt(scheduledAt: Date, durationMinutes: number) {
  return new Date(scheduledAt.getTime() + (durationMinutes * 60 + PAYOUT_HOLD_HOURS * 3600) * 1000);
}

/** "GH₵123.45" from pesewas. */
export function formatPesewas(amount: number) {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(amount / 100);
}

/* ── Study-group classes: the tutor sets one price and members split it ── */

export const MIN_GROUP_PRICE_GHS = MIN_HOURLY_RATE_GHS;
export const MAX_GROUP_PRICE_GHS = 20000;

export function groupPriceError(value: number) {
  if (!Number.isFinite(value)) return "Enter a price";
  if (value === 0) return null; // 0 = a free class
  if (value < MIN_GROUP_PRICE_GHS) return `The lowest price for a group class is GH₵${MIN_GROUP_PRICE_GHS}`;
  if (value > MAX_GROUP_PRICE_GHS) return `The highest price for a group class is GH₵${MAX_GROUP_PRICE_GHS}`;
  if (Math.round(value * 100) !== value * 100) return "Use at most two decimal places";
  return null;
}

/** Each member's share of the class price, rounded up to the next pesewa. */
export function groupShareAmount(totalPesewas: number, members: number) {
  return Math.ceil(totalPesewas / Math.max(1, Math.floor(members)));
}

/** What one member pays for their share: same fee and commission as a lesson. */
export function priceGroupShare(shareAmount: number): LessonPrice {
  const lessonAmount = Math.max(0, Math.round(shareAmount));
  const serviceFee = Math.max(MIN_SERVICE_FEE, Math.round(lessonAmount * SERVICE_FEE_RATE));
  const commission = Math.round(lessonAmount * COMMISSION_RATE);
  return {
    lessonAmount,
    serviceFee,
    totalAmount: lessonAmount + serviceFee,
    commission,
    tutorAmount: lessonAmount - commission,
  };
}
