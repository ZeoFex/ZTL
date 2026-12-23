import { getAppBaseUrl } from "@/lib/app-url";
import { bookRequestedTime } from "@/lib/book-session";
import { sendTimeRequestPayNow } from "@/lib/email/time-request";
import { formatPesewas, priceLesson, tutorCharges } from "@/lib/payments/fees";
import { paymentsEnabled } from "@/lib/payments/paystack";
import { displayUserName } from "@/lib/portal-data";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";
import { routes } from "@/lib/routes";

type Person = {
  id: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
  timeZone: string | null;
};

export type AcceptOutcome =
  | { ok: true; awaitingPayment: true }
  | { ok: true; awaitingPayment: false; sessionId: string; classroomUrl: string }
  | { ok: false; error: string; status: number };

/**
 * After a tutor accepts a time: a paid tutor's student is asked to pay first,
 * otherwise the class is booked now.
 */
export async function finishAcceptedTimeRequest(params: {
  timeRequest: { id: string; subject: string; proposedAt: Date; durationMinutes: number };
  student: Person;
  tutor: Person;
}): Promise<AcceptOutcome> {
  const { timeRequest, student, tutor } = params;
  const profile = await prisma.tutorProfile.findUnique({
    where: { userId: tutor.id },
    select: { hourlyRate: true },
  });
  if (paymentsEnabled() && tutorCharges(profile?.hourlyRate)) {
    const price = priceLesson(profile!.hourlyRate!, timeRequest.durationMinutes);
    try {
      await sendTimeRequestPayNow({
        to: student.email,
        studentName: displayUserName(student),
        tutorName: displayUserName(tutor),
        subject: timeRequest.subject,
        proposedAt: timeRequest.proposedAt,
        timeZone: student.timeZone,
        total: formatPesewas(price.totalAmount),
        payUrl: `${getAppBaseUrl()}${routes.student.classes}`,
      });
    } catch (error) {
      reportError("time-request-email", error);
    }
    return { ok: true, awaitingPayment: true };
  }

  const booked = await bookRequestedTime({ timeRequest, student, tutor });
  if (!booked.ok) return { ok: false, error: booked.error, status: booked.status };
  return { ok: true, awaitingPayment: false, sessionId: booked.sessionId, classroomUrl: booked.classroomUrl };
}
