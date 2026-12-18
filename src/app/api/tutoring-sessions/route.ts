import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { isKnownTimeZone } from "@/lib/availability";
import { assertHourIsOpen, openHourIsFull } from "@/lib/booking-hours";
import { bookOpenSlot } from "@/lib/book-session";
import { tutorTeachesSubject } from "@/lib/lectures";
import { tutorCharges } from "@/lib/payments/fees";
import { PaystackError, paymentsEnabled } from "@/lib/payments/paystack";
import { startCheckout } from "@/lib/payments/service";
import { listPortalSessionsForUser } from "@/lib/portal-data";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";
import { sendDueSessionReminders } from "@/lib/session-reminders";

const createSchema = z.object({
  tutorId: z.string().min(1),
  title: z.string().min(1).optional(),
  subject: z.string().min(1).optional(),
  scheduledAt: z.string().datetime(),
  timeZone: z.string().min(1).optional(),
  /** When true, session is bookable for the classroom immediately. */
  startNow: z.boolean().optional(),
});

/** Book a tutoring session, or start Paystack checkout when the tutor charges. */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "STUDENT" && session.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Only students can book sessions" },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const data = createSchema.parse(body);

    const [tutor, student] = await Promise.all([
      prisma.user.findFirst({
        where: { id: data.tutorId, role: "TUTOR" },
        include: { tutorProfile: true },
      }),
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          id: true,
          email: true,
          name: true,
          firstName: true,
          middleName: true,
          lastName: true,
        },
      }),
    ]);

    if (!tutor) {
      return NextResponse.json({ error: "Tutor not found" }, { status: 404 });
    }

    if (!student?.email) {
      return NextResponse.json({ error: "Student account not found" }, { status: 404 });
    }

    if (tutor.tutorProfile?.verificationStatus !== "APPROVED") {
      return NextResponse.json(
        { error: "This tutor is not available for sessions yet" },
        { status: 400 }
      );
    }

    const scheduledAt = data.startNow ? new Date() : new Date(data.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      return NextResponse.json({ error: "Choose a valid time" }, { status: 400 });
    }

    const studentTimeZone =
      data.timeZone && isKnownTimeZone(data.timeZone) ? data.timeZone : "UTC";
    await prisma.user.update({
      where: { id: session.user.id },
      data: { timeZone: studentTimeZone },
    });

    const openHour = await assertHourIsOpen({
      tutorId: tutor.id,
      scheduledAt,
      startNow: data.startNow,
    });
    if ("error" in openHour) {
      return NextResponse.json({ error: openHour.error }, { status: openHour.status });
    }

    if (
      await openHourIsFull({
        tutorId: tutor.id,
        studentId: session.user.id,
        scheduledAt,
        startNow: data.startNow,
      })
    ) {
      return NextResponse.json(
        { error: "This hour is already booked. Choose another time." },
        { status: 409 }
      );
    }

    const subject = data.subject?.trim();
    if (!subject) {
      return NextResponse.json({ error: "Choose a subject for this session" }, { status: 400 });
    }
    const teaches = await tutorTeachesSubject(tutor.id, subject);
    if (!teaches) {
      return NextResponse.json(
        { error: "Choose a subject this tutor teaches" },
        { status: 400 }
      );
    }

    const title = data.title ?? "Live tutoring session";

    // Tutors who set a price are paid first; the class is booked once Paystack confirms.
    if (paymentsEnabled() && tutorCharges(tutor.tutorProfile?.hourlyRate)) {
      const checkout = await startCheckout({
        kind: "BOOKING",
        studentId: session.user.id,
        studentEmail: student.email,
        tutorId: tutor.id,
        hourlyRate: tutor.tutorProfile!.hourlyRate!,
        subject,
        title,
        scheduledAt,
        startNow: data.startNow,
        durationMinutes: 60,
        timeZone: openHour.hours.timeZone,
      });
      return NextResponse.json({
        paymentRequired: true,
        checkoutUrl: checkout.checkoutUrl,
        reference: checkout.payment.reference,
        total: checkout.price.totalAmount,
      });
    }

    const booked = await bookOpenSlot({
      student,
      tutor,
      title,
      subject,
      scheduledAt,
      startNow: data.startNow,
      timeZone: openHour.hours.timeZone,
    });
    if (!booked.ok) {
      return NextResponse.json({ error: booked.error }, { status: booked.status });
    }
    return NextResponse.json({
      id: booked.sessionId,
      roomId: booked.roomId,
      classroomUrl: booked.classroomUrl,
      grouped: booked.grouped,
      alreadyBooked: booked.alreadyBooked,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    if (error instanceof PaystackError) {
      reportError("paystack-checkout", error);
      return NextResponse.json({ error: "Payment could not start. Please try again." }, { status: 502 });
    }
    reportError("create-session", error);
    return NextResponse.json({ error: "Could not create session" }, { status: 500 });
  }
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const role = session.user.role;
  if (role !== "STUDENT" && role !== "TUTOR" && role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  void sendDueSessionReminders().catch((error) => reportError("session-reminders", error));

  const sessions = await listPortalSessionsForUser(
    session.user.id,
    role === "ADMIN" ? "TUTOR" : role
  );

  return NextResponse.json({ sessions });
}
