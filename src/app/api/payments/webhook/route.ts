import { NextResponse } from "next/server";
import { verifyWebhookSignature, type PaystackTransaction } from "@/lib/payments/paystack";
import { confirmPayment } from "@/lib/payments/service";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";

export const dynamic = "force-dynamic";

/** Paystack calls this when a charge or refund changes. */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const ok = verifyWebhookSignature({
    rawBody,
    signature: request.headers.get("paystack-signature"),
    legacySignature: request.headers.get("x-paystack-signature"),
  });
  if (!ok) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  let event: { event?: string; data?: Record<string, unknown> };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  try {
    if (event.event === "charge.success" && typeof event.data?.reference === "string") {
      // Re-check with Paystack rather than trusting the body alone.
      await confirmPayment(event.data.reference);
    } else if (event.event === "refund.failed") {
      const data = event.data as { transaction_reference?: string; transaction?: PaystackTransaction } | undefined;
      const reference = data?.transaction_reference ?? data?.transaction?.reference;
      if (reference) {
        await prisma.payment.updateMany({
          where: { reference },
          data: { failureReason: "Paystack reported the refund failed. Check the Paystack dashboard." },
        });
      }
    }
  } catch (error) {
    reportError("paystack-webhook", error);
    // A 500 makes Paystack retry later.
    return NextResponse.json({ error: "Could not process" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
