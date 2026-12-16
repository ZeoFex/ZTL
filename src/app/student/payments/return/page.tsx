"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { StudentPageHeader } from "@/components/layout/student-page-header";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

type VerifyResult = {
  state: "paid" | "refunded" | "pending" | "failed";
  total?: string;
  subject?: string;
  scheduledAt?: string;
  classroomUrl?: string | null;
  reason?: string | null;
  error?: string;
};

function ReturnContent() {
  const params = useSearchParams();
  const reference = params.get("reference") ?? params.get("trxref") ?? "";
  const [result, setResult] = useState<VerifyResult | null>(null);

  useEffect(() => {
    if (!reference) return;
    let stopped = false;
    let tries = 0;
    const check = async () => {
      tries += 1;
      const res = await fetch(`/api/payments/verify?reference=${encodeURIComponent(reference)}`, {
        credentials: "same-origin",
        cache: "no-store",
      }).catch(() => null);
      const json = ((await res?.json().catch(() => null)) ?? { state: "pending" }) as VerifyResult;
      if (stopped) return;
      if (res && res.status === 404) {
        setResult({ state: "failed", reason: "We could not find this payment." });
        return;
      }
      setResult(json);
      // Mobile money can take a minute to confirm.
      if (json.state === "pending" && tries < 20) setTimeout(check, 3000);
    };
    void check();
    return () => {
      stopped = true;
    };
  }, [reference]);

  const when = result?.scheduledAt
    ? new Date(result.scheduledAt).toLocaleString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

  let title = "Checking your payment…";
  let body = "Please keep this page open. If you paid by mobile money, approve the prompt on your phone.";
  if (!reference) {
    title = "No payment to check";
    body = "Go to Payments to see your payments.";
  } else if (result?.state === "paid") {
    title = "Payment received. Your class is booked.";
    body = `${result.subject ?? "Your lesson"}${when ? ` · ${when}` : ""} · ${result.total ?? ""}. We've emailed you and your tutor.`;
  } else if (result?.state === "refunded") {
    title = "We couldn't book this class, so we refunded you";
    body = `${result.reason ?? "The time was no longer free"}. Paystack returns the money to how you paid, usually within a few days.`;
  } else if (result?.state === "failed") {
    title = "Payment not completed";
    body = result.reason ? `${result.reason}. You have not been booked.` : "You have not been booked. You can try again.";
  } else if (result?.state === "pending" && result.reason) {
    body = result.reason;
  }

  return (
    <div className="student-card max-w-lg p-6">
      <h3 className="font-bold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        {result?.state === "paid" && (
          <Button className="student-gradient-btn rounded-xl" asChild>
            <Link href={routes.student.classes}>View your classes</Link>
          </Button>
        )}
        {(result?.state === "failed" || result?.state === "refunded") && (
          <Button className="student-gradient-btn rounded-xl" asChild>
            <Link href={routes.student.book}>Book again</Link>
          </Button>
        )}
        <Button variant="outline" className="rounded-xl" asChild>
          <Link href={routes.student.payments}>Payments</Link>
        </Button>
      </div>
    </div>
  );
}

export default function PaymentReturnPage() {
  return (
    <>
      <StudentPageHeader title="Payment" description="Confirming your lesson payment with Paystack." />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
        <ReturnContent />
      </Suspense>
    </>
  );
}
