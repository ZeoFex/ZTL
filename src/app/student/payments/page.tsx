"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StudentPageHeader } from "@/components/layout/student-page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPesewas } from "@/lib/payments/fees";
import type { PaymentView } from "@/lib/payments/views";
import { routes } from "@/lib/routes";

function badgeVariant(label: string) {
  if (label === "Paid") return "success" as const;
  if (label === "Failed") return "destructive" as const;
  if (label.includes("efund")) return "secondary" as const;
  return "warning" as const;
}

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function StudentPaymentsPage() {
  const [payments, setPayments] = useState<PaymentView[] | null>(null);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    fetch("/api/payments", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setPayments(data.payments ?? []);
        setEnabled(Boolean(data.enabled));
      })
      .catch(() => setPayments([]));
  }, []);

  return (
    <>
      <StudentPageHeader
        title="Payments"
        description="Every lesson you've paid for, and any refunds. You pay by mobile money or card through Paystack."
      />

      <div className="student-card mb-6 max-w-2xl p-5 text-sm text-slate-600">
        <p className="font-semibold text-slate-900">How refunds work</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Cancel 3 hours or more before the class: full refund.</li>
          <li>Cancel later than that: 75% of the lesson price comes back. The service fee is kept.</li>
          <li>
            About an hour before the class, your tutor is asked to confirm. If they haven&apos;t confirmed 15 minutes
            before the start, you can cancel for a full refund.
          </li>
          <li>Miss the class without cancelling: no refund.</li>
          <li>If the tutor cancels or doesn&apos;t show up: full refund. Message support for a no-show.</li>
        </ul>
        {!enabled && (
          <p className="mt-3 text-slate-500">Online payment is not switched on yet, so bookings are free for now.</p>
        )}
      </div>

      {payments === null ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : payments.length === 0 ? (
        <div className="student-card max-w-lg p-6">
          <h3 className="font-bold text-slate-900">No payments yet</h3>
          <p className="mt-2 text-sm text-slate-500">When you book a tutor who charges, your payment shows here.</p>
          <Button className="student-gradient-btn mt-6 rounded-xl" asChild>
            <Link href={routes.student.book}>Book a tutor</Link>
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {payments.map((payment) => (
            <li key={payment.id} className="student-card flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">
                  {payment.subject} with {payment.tutorName}
                </p>
                <p className="text-xs text-slate-500">
                  Class {when(payment.scheduledAt)} · {payment.durationMinutes} min
                  {payment.channel ? ` · ${payment.channel.replace("_", " ")}` : ""}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Lesson {formatPesewas(payment.lessonAmount)} + service fee {formatPesewas(payment.serviceFee)}
                </p>
                {payment.refundAmount > 0 && (
                  <p className="mt-1 text-xs text-slate-600">
                    Refunded {formatPesewas(payment.refundAmount)}
                    {payment.refundReason ? ` · ${payment.refundReason}` : ""}
                  </p>
                )}
                {payment.label === "Failed" && payment.failureReason && (
                  <p className="mt-1 text-xs text-rose-700">{payment.failureReason}</p>
                )}
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums text-slate-900">{formatPesewas(payment.totalAmount)}</p>
                <Badge variant={badgeVariant(payment.label)} className="mt-1">
                  {payment.label}
                </Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
