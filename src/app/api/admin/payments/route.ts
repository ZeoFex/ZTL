import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { paymentsEnabled } from "@/lib/payments/paystack";
import { namesFor, serializePayment } from "@/lib/payments/views";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const FILTERS = ["all", "paid", "refunds", "payouts", "problems"] as const;

export async function GET(request: Request) {
  const admin = await requireSuperAdmin();
  if ("error" in admin) return admin.error;

  const raw = new URL(request.url).searchParams.get("filter") ?? "all";
  const filter = (FILTERS as readonly string[]).includes(raw) ? raw : "all";
  const now = new Date();

  const where =
    filter === "paid"
      ? { status: { in: ["PAID" as const, "PARTLY_REFUNDED" as const] } }
      : filter === "refunds"
        ? { refundAmount: { gt: 0 } }
        : filter === "payouts"
          ? { payoutStatus: "HELD" as const, payoutReleaseAt: { lte: now }, tutorAmount: { gt: 0 } }
          : filter === "problems"
            ? {
                OR: [
                  { failureReason: { not: null }, status: { in: ["PAID" as const, "PARTLY_REFUNDED" as const] } },
                  { status: "PAID" as const, sessionId: null },
                ],
              }
            : { status: { not: "ABANDONED" as const } };

  const [rows, sums] = await Promise.all([
    prisma.payment.findMany({ where, orderBy: { createdAt: "desc" }, take: 300 }),
    prisma.payment.aggregate({
      where: { status: { in: ["PAID", "PARTLY_REFUNDED", "REFUNDED"] } },
      _sum: { totalAmount: true, refundAmount: true, tutorAmount: true },
    }),
  ]);
  const owed = await prisma.payment.aggregate({
    where: { payoutStatus: "HELD", tutorAmount: { gt: 0 } },
    _sum: { tutorAmount: true },
  });
  const names = await namesFor(rows.flatMap((row) => [row.studentId, row.tutorId]));
  const tutorIds = [...new Set(rows.map((row) => row.tutorId))];
  const accounts = await prisma.tutorProfile.findMany({
    where: { userId: { in: tutorIds } },
    select: {
      userId: true,
      payoutMethod: true,
      payoutProvider: true,
      payoutAccountName: true,
      payoutAccountNumber: true,
    },
  });
  const accountByTutor = new Map(accounts.map((row) => [row.userId, row]));

  return NextResponse.json(
    {
      enabled: paymentsEnabled(),
      totals: {
        collected: sums._sum.totalAmount ?? 0,
        refunded: sums._sum.refundAmount ?? 0,
        // What ZTL keeps after refunds and tutor shares, before Paystack's 1.95%.
        ztlEarned:
          (sums._sum.totalAmount ?? 0) - (sums._sum.refundAmount ?? 0) - (sums._sum.tutorAmount ?? 0),
        owedToTutors: owed._sum.tutorAmount ?? 0,
      },
      payments: rows.map((row) => {
        const account = accountByTutor.get(row.tutorId);
        return {
          ...serializePayment(row, names, now),
          payoutAccount: account?.payoutAccountNumber
            ? `${account.payoutMethod === "BANK" ? "Bank" : "MoMo"} · ${account.payoutProvider ?? ""} · ${account.payoutAccountName ?? ""} · ${account.payoutAccountNumber}`
            : null,
        };
      }),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
