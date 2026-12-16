import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { formatPesewas } from "@/lib/payments/fees";
import { confirmPayment } from "@/lib/payments/service";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";

export const dynamic = "force-dynamic";

/** The student returns from Paystack: check the payment and book the class. */
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const reference = new URL(request.url).searchParams.get("reference")?.trim() ?? "";
  if (!/^[A-Za-z0-9.=-]{4,100}$/.test(reference)) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }
  const owned = await prisma.payment.findUnique({ where: { reference }, select: { studentId: true } });
  if (!owned || owned.studentId !== session.user.id) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  try {
    const result = await confirmPayment(reference);
    if (!result) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    return NextResponse.json(
      {
        state: result.state,
        total: formatPesewas(result.payment.totalAmount),
        subject: result.payment.subject,
        scheduledAt: result.payment.scheduledAt.toISOString(),
        classroomUrl: result.state === "paid" ? result.classroomUrl : null,
        reason: "reason" in result ? (result.reason ?? null) : null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    reportError("paystack-verify", error);
    return NextResponse.json({ state: "pending", reason: "We could not reach Paystack yet." });
  }
}
