import { createHmac, timingSafeEqual } from "crypto";

/**
 * How a lesson's time is split. Owner rule (Dec 2026): 1 hour = 40 min
 * teaching, 10 recap, 10 Q&A; 2 hours = 85 teaching, 20 recap, 15 Q&A.
 * Other lengths follow the same pattern, rounded to 5 minutes.
 */
export function lessonSplit(durationMinutes: number) {
  const total = Math.max(15, Math.round(durationMinutes));
  const round5 = (value: number) => Math.round(value / 5) * 5;
  const recap = Math.max(5, round5(total / 6));
  const qa = Math.max(5, round5(5 + total / 12));
  const teach = Math.max(5, total - recap - qa);
  return { teach, recap, qa, total: teach + recap + qa };
}

export type LessonPhase = "before" | "teach" | "recap" | "qa" | "over";

export const PHASE_LABELS: Record<LessonPhase, string> = {
  before: "Starting soon",
  teach: "Teaching",
  recap: "Recap",
  qa: "Questions",
  over: "Time is up",
};

/** Where the lesson is at `now`, and how long is left in that part and in the class. */
export function lessonPhaseAt(start: Date, durationMinutes: number, now: Date) {
  const split = lessonSplit(durationMinutes);
  const elapsed = (now.getTime() - start.getTime()) / 60_000;
  const end = start.getTime() + split.total * 60_000;
  const classLeft = Math.max(0, Math.ceil((end - now.getTime()) / 60_000));
  if (elapsed < 0) return { phase: "before" as const, phaseLeft: Math.ceil(-elapsed), classLeft, split };
  const marks: [LessonPhase, number][] = [
    ["teach", split.teach],
    ["recap", split.teach + split.recap],
    ["qa", split.total],
  ];
  for (const [phase, until] of marks) {
    if (elapsed < until) return { phase, phaseLeft: Math.ceil(until - elapsed), classLeft, split };
  }
  return { phase: "over" as const, phaseLeft: 0, classLeft: 0, split };
}

/** Minutes-left marks when the class gets a heads-up. */
export const CLASS_WARNINGS = [30, 15, 5] as const;

/** The warning to show now, if the class just crossed one of the marks. */
export function dueWarning(classLeft: number, shown: ReadonlySet<number>) {
  return CLASS_WARNINGS.find((mark) => classLeft <= mark && classLeft > 0 && !shown.has(mark)) ?? null;
}

/** "Confirm you will be there" is sent this long before a class. */
export const CONFIRM_LEAD_MS = 60 * 60 * 1000;
/** If the tutor has not confirmed this close to the start, students may cancel for free. */
export const UNCONFIRMED_FREE_CANCEL_MS = 15 * 60 * 1000;

export function tutorMissedConfirm(
  session: { confirmAskedAt: Date | null; tutorConfirmedAt: Date | null; scheduledAt: Date },
  now = new Date()
) {
  if (!session.confirmAskedAt || session.tutorConfirmedAt) return false;
  const lead = session.scheduledAt.getTime() - now.getTime();
  return lead > 0 && lead <= UNCONFIRMED_FREE_CANCEL_MS;
}

function confirmSecret() {
  return process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim() || "ztl-class-confirm";
}

/** Signed token for a one-click "I'll be there" link in an email. */
export function signConfirmToken(sessionId: string, userId: string) {
  return createHmac("sha256", confirmSecret()).update(`confirm:${sessionId}:${userId}`).digest("base64url");
}

export function verifyConfirmToken(sessionId: string, userId: string, token: string) {
  const expected = Buffer.from(signConfirmToken(sessionId, userId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
