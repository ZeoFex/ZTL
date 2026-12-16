import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { displayUserName } from "@/lib/portal-data";
import { tutorCharges } from "@/lib/payments/fees";
import { PaystackError, paymentsEnabled } from "@/lib/payments/paystack";
import { startCheckout } from "@/lib/payments/service";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";

export const dynamic = "force-dynamic";

/** Student pays for a lesson time the tutor accepted. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const timeRequest = await prisma.sessionTimeRequest.findUnique({ where: { id } });
  if (!timeRequest || timeRequest.studentId !== session.user.id) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }
  if (timeRequest.status !== "ACCEPTED" || timeRequest.sessionId) {
    return NextResponse.json({ error: "There is nothing to pay for this request" }, { status: 409 });
  }
  if (timeRequest.proposedAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "This lesson time has passed. Ask for a new time." }, { status: 409 });
  }

  const [student, tutor] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, timeZone: true } }),
    prisma.user.findUnique({
      where: { id: timeRequest.tutorId },
      select: {
        name: true,
        firstName: true,
        lastName: true,
        email: true,
        tutorProfile: { select: { hourlyRate: true } },
      },
    }),
  ]);
  if (!student || !tutor) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  if (!paymentsEnabled() || !tutorCharges(tutor.tutorProfile?.hourlyRate)) {
    return NextResponse.json({ error: "This lesson does not need payment" }, { status: 409 });
  }

  // Close older unfinished checkouts for this request so the list stays clean.
  await prisma.payment.updateMany({
    where: { timeRequestId: id, status: "PENDING" },
    data: { status: "ABANDONED" },
  });

  try {
    const checkout = await startCheckout({
      kind: "TIME_REQUEST",
      studentId: session.user.id,
      studentEmail: student.email,
      tutorId: timeRequest.tutorId,
      hourlyRate: tutor.tutorProfile!.hourlyRate!,
      subject: timeRequest.subject,
      title: `${timeRequest.subject} with ${displayUserName(tutor)}`,
      scheduledAt: timeRequest.proposedAt,
      durationMinutes: timeRequest.durationMinutes,
      timeZone: student.timeZone,
      timeRequestId: id,
    });
    return NextResponse.json({ checkoutUrl: checkout.checkoutUrl, reference: checkout.payment.reference });
  } catch (error) {
    reportError("paystack-checkout", error);
    const message =
      error instanceof PaystackError ? "Payment could not start. Please try again." : "Could not start payment";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
