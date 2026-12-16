/** Rules for a student asking a tutor for a time outside their open hours. */

export const TIME_REQUEST_MIN_LEAD_MS = 60 * 60 * 1000; // at least 1 hour ahead
export const TIME_REQUEST_MAX_AHEAD_MS = 90 * 24 * 60 * 60 * 1000; // within 90 days
export const MAX_PENDING_PER_TUTOR = 3;
export const TIME_REQUEST_DURATIONS = [30, 45, 60, 90, 120] as const;

export type TimeRequestStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";

export function proposedTimeError(proposedAt: Date, now = new Date()): string | null {
  if (Number.isNaN(proposedAt.getTime())) return "Choose a valid date and time";
  if (proposedAt.getTime() < now.getTime() + TIME_REQUEST_MIN_LEAD_MS) {
    return "Ask for a time at least 1 hour from now";
  }
  if (proposedAt.getTime() > now.getTime() + TIME_REQUEST_MAX_AHEAD_MS) {
    return "Ask for a time within the next 90 days";
  }
  return null;
}

/** A pending request whose time has passed can no longer be accepted. */
export function isExpired(request: { status: TimeRequestStatus; proposedAt: Date }, now = new Date()) {
  return request.status === "PENDING" && request.proposedAt.getTime() <= now.getTime();
}

export type TimeRequestAction = "accept" | "decline" | "cancel";

/** Who may do what to a request. Returns an error message, or null when allowed. */
export function actionError(args: {
  action: TimeRequestAction;
  actorId: string;
  request: { studentId: string; tutorId: string; status: TimeRequestStatus; proposedAt: Date };
  now?: Date;
}): string | null {
  const { action, actorId, request } = args;
  if (request.status !== "PENDING") return "This request has already been answered";
  if (action === "cancel") {
    return actorId === request.studentId ? null : "Only the student can withdraw this request";
  }
  if (actorId !== request.tutorId) return "Only the tutor can answer this request";
  if (action === "accept" && isExpired(request, args.now)) {
    return "This time has already passed. Ask the student for a new time.";
  }
  return null;
}
