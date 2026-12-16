import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { paymentsEnabled } from "@/lib/payments/paystack";
import { namesFor, serializePayment, tutorTotals } from "@/lib/payments/views";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** A student's payments, or a tutor's earnings. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const role = session.user.role;
  const now = new Date();

  if (role === "STUDENT") {
    const rows = await prisma.payment.findMany({
      where: { studentId: session.user.id, status: { not: "ABANDONED" } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const names = await namesFor(rows.map((row) => row.tutorId));
    return NextResponse.json(
      { enabled: paymentsEnabled(), payments: rows.map((row) => serializePayment(row, names, now)) },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  if (role === "TUTOR") {
    const rows = await prisma.payment.findMany({
      where: { tutorId: session.user.id, status: { in: ["PAID", "PARTLY_REFUNDED", "REFUNDED"] } },
      orderBy: { scheduledAt: "desc" },
      take: 200,
    });
    const names = await namesFor(rows.map((row) => row.studentId));
    return NextResponse.json(
      {
        enabled: paymentsEnabled(),
        totals: tutorTotals(rows, now),
        // Tutors see their share, not the student's fee or ZTL's commission details.
        payments: rows.map((row) => {
          const view = serializePayment(row, names, now);
          return {
            id: view.id,
            subject: view.subject,
            scheduledAt: view.scheduledAt,
            studentName: view.studentName,
            lessonAmount: view.lessonAmount,
            commission: view.commission,
            tutorAmount: view.tutorAmount,
            label: view.label,
            payoutLabel: view.payoutLabel,
            payoutReleaseAt: view.payoutReleaseAt,
            paidOutAt: view.paidOutAt,
            tutorPenalty: view.tutorPenalty,
            penaltyReason: view.penaltyReason,
            payoutDeducted: view.payoutDeducted,
          };
        }),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}
