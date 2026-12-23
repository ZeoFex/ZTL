/** Rules for a request a student sends to every tutor of a subject. */

export const MAX_OPEN_PER_STUDENT = 3;
/** How many tutors get an email about one request. The rest still see it on their list. */
export const MAX_OPEN_REQUEST_EMAILS = 40;

export type OpenRequestStatus = "OPEN" | "TAKEN" | "CANCELLED";
export type OpenRequestShownStatus = OpenRequestStatus | "EXPIRED";

/** An open request whose time has passed: nobody took it in time. */
export function openRequestShownStatus(
  request: { status: OpenRequestStatus; proposedAt: Date },
  now = new Date()
): OpenRequestShownStatus {
  if (request.status === "OPEN" && request.proposedAt.getTime() <= now.getTime()) return "EXPIRED";
  return request.status;
}

export type OpenRequestAction = "take" | "cancel";

/** Who may do what to an open request. Returns an error message, or null when allowed. */
export function openRequestActionError(args: {
  action: OpenRequestAction;
  actorId: string;
  actorRole: string;
  request: { studentId: string; status: OpenRequestStatus; proposedAt: Date };
  now?: Date;
}): string | null {
  const { action, actorId, actorRole, request } = args;
  if (action === "cancel") {
    if (actorId !== request.studentId) return "Only the student can withdraw this request";
    if (request.status !== "OPEN") return "This request is no longer open";
    return null;
  }
  if (actorRole !== "TUTOR") return "Only tutors can take a request";
  if (request.status === "TAKEN") return "Another tutor has already taken this class";
  if (request.status !== "OPEN") return "The student withdrew this request";
  if (request.proposedAt.getTime() <= (args.now ?? new Date()).getTime()) {
    return "This time has already passed";
  }
  return null;
}

/** The subject keys a tutor teaches, from their profile and their lecture subjects. */
export function tutorSubjectKeys(profileSubjects: string[], lectureSubjectKeys: string[], key: (name: string) => string) {
  return new Set([...profileSubjects.map(key), ...lectureSubjectKeys].filter(Boolean));
}
