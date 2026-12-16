"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type TimeRequestRow = {
  id: string;
  subject: string;
  proposedAt: string;
  durationMinutes: number;
  message: string | null;
  responseNote: string | null;
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED" | "EXPIRED";
  otherName: string;
  /** Set when the tutor accepted and the student still has to pay. */
  payment: { total: number; state: "due" | "expired" } | null;
};

function cedis(pesewas: number) {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(pesewas / 100);
}

const STATUS_TEXT: Record<TimeRequestRow["status"], string> = {
  PENDING: "Waiting for the tutor",
  ACCEPTED: "Accepted · booked",
  DECLINED: "Declined",
  CANCELLED: "Withdrawn",
  EXPIRED: "Time passed",
};

const STATUS_STYLE: Record<TimeRequestRow["status"], string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  ACCEPTED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  DECLINED: "bg-rose-50 text-rose-800 border-rose-200",
  CANCELLED: "bg-slate-50 text-slate-600 border-slate-200",
  EXPIRED: "bg-slate-50 text-slate-600 border-slate-200",
};

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Requests for times outside a tutor's open hours. Tutors answer; students can withdraw. */
export function TimeRequestsPanel({
  role,
  refreshKey = 0,
  onBooked,
}: {
  role: "student" | "tutor";
  refreshKey?: number;
  onBooked?: () => void;
}) {
  const [rows, setRows] = useState<TimeRequestRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [declining, setDeclining] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/time-requests", { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { requests?: TimeRequestRow[] };
    setRows(json.requests ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const act = async (id: string, action: "accept" | "decline" | "cancel", message?: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/time-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action, note: message?.trim() || undefined }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not update the request");
      toast.success(
        action === "accept"
          ? json.awaitingPayment
            ? "Accepted. The student has been asked to pay; the class is booked once they do."
            : "Accepted. The class is booked and you've both been emailed."
          : action === "decline"
            ? "Declined. The student has been told."
            : "Request withdrawn."
      );
      setDeclining(null);
      setNote("");
      if (action === "accept") onBooked?.();
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the request");
    } finally {
      setBusyId(null);
    }
  };

  const pay = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/time-requests/${id}/pay`, { method: "POST", credentials: "same-origin" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.checkoutUrl) throw new Error(json.error ?? "Could not start payment");
      window.location.href = json.checkoutUrl;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start payment");
      setBusyId(null);
    }
  };

  const pending = rows.filter((row) => row.status === "PENDING");
  const visible = role === "tutor" ? pending : rows;
  if (visible.length === 0) return null;

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          {role === "tutor" ? `Time requests (${pending.length})` : "Your time requests"}
        </h2>
        {role === "student" && (
          <Link href="/student/book" className="text-xs font-medium text-primary hover:underline">
            Ask another tutor
          </Link>
        )}
      </div>
      <ul className="divide-y divide-slate-100">
        {visible.map((row) => (
          <li key={row.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">
                  {row.subject} · {when(row.proposedAt)} · {row.durationMinutes} min
                </p>
                <p className="text-xs text-slate-500">
                  {role === "tutor" ? `From ${row.otherName}` : `With ${row.otherName}`}
                </p>
                {row.message && (
                  <p className="mt-1 text-xs text-slate-600">&ldquo;{row.message}&rdquo;</p>
                )}
                {row.responseNote && role === "student" && (
                  <p className="mt-1 text-xs text-slate-600">Tutor&apos;s note: &ldquo;{row.responseNote}&rdquo;</p>
                )}
              </div>
              <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-medium", STATUS_STYLE[row.status])}>
                {role === "tutor" && row.status === "PENDING"
                  ? "Needs your answer"
                  : row.payment?.state === "due"
                    ? "Accepted · pay to book"
                    : row.payment?.state === "expired"
                      ? "Accepted · not paid in time"
                      : STATUS_TEXT[row.status]}
              </span>
            </div>

            {row.status === "PENDING" && role === "tutor" && declining !== row.id && (
              <div className="mt-2 flex gap-2">
                <Button size="sm" className="h-8 rounded-full" disabled={busyId === row.id} onClick={() => void act(row.id, "accept")}>
                  Accept and book
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-full"
                  disabled={busyId === row.id}
                  onClick={() => {
                    setDeclining(row.id);
                    setNote("");
                  }}
                >
                  Decline
                </Button>
              </div>
            )}
            {row.status === "PENDING" && role === "tutor" && declining === row.id && (
              <div className="mt-2 space-y-2">
                <Textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Optional note, for example a time that would work instead"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <div className="flex gap-2">
                  <Button size="sm" variant="destructive" className="h-8 rounded-full" disabled={busyId === row.id} onClick={() => void act(row.id, "decline", note)}>
                    Decline request
                  </Button>
                  <Button size="sm" variant="ghost" className="h-8 rounded-full" onClick={() => setDeclining(null)}>
                    Back
                  </Button>
                </div>
              </div>
            )}
            {role === "student" && row.payment?.state === "due" && (
              <Button
                size="sm"
                className="mt-2 h-8 rounded-full"
                disabled={busyId === row.id}
                onClick={() => void pay(row.id)}
              >
                {busyId === row.id ? "Opening Paystack…" : `Pay ${cedis(row.payment.total)} to book`}
              </Button>
            )}
            {row.status === "PENDING" && role === "student" && (
              <Button
                size="sm"
                variant="ghost"
                className="mt-1 h-7 rounded-full px-2 text-xs"
                disabled={busyId === row.id}
                onClick={() => void act(row.id, "cancel")}
              >
                Withdraw request
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
