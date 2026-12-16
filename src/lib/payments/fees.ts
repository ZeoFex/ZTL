/**
 * ZTL lesson pricing. All money values are whole pesewas (GH₵1 = 100 pesewas)
 * so nothing is lost to floating point.
 */
export const COMMISSION_RATE = 0.15;
export const SERVICE_FEE_RATE = 0.03;
export const MIN_SERVICE_FEE = 200; // GH₵2
export const MIN_HOURLY_RATE_GHS = 10;
export const MAX_HOURLY_RATE_GHS = 2000;
/** A student who cancels this close to the class gets half the lesson back. */
export const FREE_CANCEL_HOURS = 12;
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
  /** What the tutor still earns after the refund. */
  tutorAmount: number;
  reason: string;
};

/**
 * What happens to a paid lesson when it is cancelled.
 * - Tutor cancels: full refund, including the service fee.
 * - Student cancels 12+ hours ahead: full refund.
 * - Student cancels later: half the lesson back; the tutor keeps half their share.
 * - After the class started: nothing back (support can still refund by hand).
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
  if (cancelledBy === "tutor") {
    return { refundAmount: left, tutorAmount: 0, reason: "Tutor cancelled the class" };
  }
  const hoursLeft = (payment.scheduledAt.getTime() - now.getTime()) / 3_600_000;
  if (hoursLeft >= FREE_CANCEL_HOURS) {
    return { refundAmount: left, tutorAmount: 0, reason: "Student cancelled 12+ hours before" };
  }
  if (hoursLeft > 0) {
    return {
      refundAmount: Math.min(left, Math.round(payment.lessonAmount / 2)),
      tutorAmount: Math.round(payment.tutorAmount / 2),
      reason: "Student cancelled less than 12 hours before",
    };
  }
  return { refundAmount: 0, tutorAmount: payment.tutorAmount, reason: "Class had already started" };
}

export function payoutReleaseAt(scheduledAt: Date, durationMinutes: number) {
  return new Date(scheduledAt.getTime() + (durationMinutes * 60 + PAYOUT_HOLD_HOURS * 3600) * 1000);
}

/** "GH₵123.45" from pesewas. */
export function formatPesewas(amount: number) {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(amount / 100);
}
