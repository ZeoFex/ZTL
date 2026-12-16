"use client";

import { Download } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/layout/admin-page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPesewas } from "@/lib/payments/fees";
import type { PaymentView } from "@/lib/payments/views";

type AdminPayment = PaymentView & { payoutAccount: string | null; tutorPenaltiesOwed: number };
type Totals = { collected: number; refunded: number; ztlEarned: number; owedToTutors: number; penaltiesOwed: number };

const FILTERS = [
  { id: "all", label: "All" },
  { id: "paid", label: "Paid" },
  { id: "payouts", label: "Tutors to pay" },
  { id: "refunds", label: "Refunds" },
  { id: "problems", label: "Needs attention" },
] as const;

function statusVariant(label: string) {
  if (label === "Paid") return "success" as const;
  if (label === "Failed") return "destructive" as const;
  if (label.includes("efund")) return "secondary" as const;
  return "warning" as const;
}

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export default function AdminPaymentsPage() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [rows, setRows] = useState<AdminPayment[] | null>(null);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/payments?filter=${filter}`, { credentials: "same-origin", cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(json.error ?? "Could not load payments");
      setRows([]);
      return;
    }
    setRows(json.payments ?? []);
    setTotals(json.totals ?? null);
    setEnabled(Boolean(json.enabled));
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (row: AdminPayment, body: Record<string, unknown>, done: string) => {
    setBusy(row.id);
    try {
      const res = await fetch(`/api/admin/payments/${row.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not update");
      toast.success(done);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update");
    } finally {
      setBusy(null);
    }
  };

  const refund = (row: AdminPayment) => {
    const left = row.totalAmount - row.refundAmount;
    const amountText = window.prompt(
      `Refund how much in GH₵? Up to ${(left / 100).toFixed(2)}. Leave as is for the full amount.`,
      (left / 100).toFixed(2)
    );
    if (amountText === null) return;
    const amount = Math.round(Number(amountText) * 100);
    if (!Number.isFinite(amount) || amount <= 0 || amount > left) {
      toast.error("Enter an amount up to what is left");
      return;
    }
    const reason = window.prompt("Reason (the student sees this)", "Tutor did not show up");
    if (!reason || reason.trim().length < 3) return;
    void act(row, { action: "refund", amount, reason }, "Refund sent to Paystack");
  };

  const markPaid = (row: AdminPayment) => {
    const deduct = Math.min(row.tutorPenaltiesOwed, row.tutorAmount);
    const send = row.tutorAmount - deduct;
    const note = window.prompt(
      `Send ${formatPesewas(send)} to ${row.tutorName}${
        deduct > 0 ? ` (${formatPesewas(row.tutorAmount)} minus ${formatPesewas(deduct)} in penalties)` : ""
      }, then record it here. Add a note, such as the MoMo transaction ID.`,
      ""
    );
    if (note === null) return;
    void act(row, { action: "mark-paid-out", note }, "Marked as paid to the tutor");
  };

  const noShow = (row: AdminPayment) => {
    if (
      !window.confirm(
        `Refund ${row.studentName} in full because ${row.tutorName} did not show up? 25% of the tutor's share is recorded as a penalty.`
      )
    )
      return;
    void act(row, { action: "tutor-no-show" }, "Refunded; tutor penalty recorded");
  };

  const exportCsv = () => {
    if (!rows?.length) return;
    const header = ["Reference", "Created", "Class time", "Student", "Tutor", "Subject", "Status", "Total", "Lesson", "Service fee", "Commission", "Tutor share", "Refunded", "Payout", "Payout account"];
    const lines = rows.map((row) =>
      [
        row.reference,
        row.createdAt,
        row.scheduledAt,
        row.studentName,
        row.tutorName,
        row.subject,
        row.label,
        row.totalAmount / 100,
        row.lessonAmount / 100,
        row.serviceFee / 100,
        row.commission / 100,
        row.tutorAmount / 100,
        row.refundAmount / 100,
        row.payoutLabel,
        row.payoutAccount ?? "",
      ]
        .map(csvCell)
        .join(",")
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ztl-payments-${filter}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <AdminPageHeader
        title="Payment manager"
        description="Lesson payments from Paystack, refunds, and what ZTL owes each tutor."
        actions={
          <Button variant="outline" className="admin-outline-btn rounded-xl" onClick={exportCsv} disabled={!rows?.length}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      {!enabled && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Paystack is not connected. Add PAYSTACK_SECRET_KEY (and PAYSTACK_WEBHOOK_SECRET) in Vercel to start charging.
          Until then every booking is free.
        </div>
      )}

      {totals && (
        <div className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            ["Collected", totals.collected],
            ["Refunded", totals.refunded],
            ["ZTL fees and commission", totals.ztlEarned],
            ["Owed to tutors", totals.owedToTutors],
            ["Tutor penalties owed", totals.penaltiesOwed],
          ].map(([label, value]) => (
            <div key={label as string} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">{formatPesewas(value as number)}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <Button
            key={item.id}
            size="sm"
            variant={filter === item.id ? "default" : "outline"}
            className="rounded-full"
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="admin-table-wrap">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Class</TableHead>
              <TableHead>Student · Tutor</TableHead>
              <TableHead>Paid</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Tutor share</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows === null ? (
              <TableRow>
                <TableCell colSpan={6} className="text-sm text-slate-500">Loading…</TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-sm text-slate-500">No payments here.</TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const refundable = (row.status === "PAID" || row.status === "PARTLY_REFUNDED") && row.payoutStatus !== "PAID_OUT";
                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <p className="font-medium text-slate-900">{row.subject}</p>
                      <p className="text-xs text-slate-500">{when(row.scheduledAt)}</p>
                      <p className="font-mono text-[11px] text-slate-400">{row.reference}</p>
                    </TableCell>
                    <TableCell className="text-sm">
                      {row.studentName}
                      <span className="text-slate-400"> · </span>
                      {row.tutorName}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <p className="font-semibold">{formatPesewas(row.totalAmount)}</p>
                      {row.refundAmount > 0 && (
                        <p className="text-xs text-slate-500">−{formatPesewas(row.refundAmount)} refunded</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(row.label)}>{row.label}</Badge>
                      {row.status === "PAID" && !row.hasClass && (
                        <p className="mt-1 text-xs text-rose-700">Paid but no class booked</p>
                      )}
                      {row.failureReason && <p className="mt-1 max-w-[220px] text-xs text-rose-700">{row.failureReason}</p>}
                    </TableCell>
                    <TableCell className="text-sm">
                      <p className="tabular-nums">{formatPesewas(row.tutorAmount)}</p>
                      <p className="text-xs text-slate-500">{row.payoutLabel}</p>
                      {row.payoutLabel === "Ready to pay" && (
                        <p className="max-w-[220px] text-xs text-slate-500">{row.payoutAccount ?? "No payout account yet"}</p>
                      )}
                      {row.tutorPenalty > 0 && (
                        <p className="max-w-[220px] text-xs text-amber-800">
                          Penalty {formatPesewas(row.tutorPenalty)}
                          {row.penaltyReason ? ` · ${row.penaltyReason}` : ""}
                        </p>
                      )}
                      {row.payoutDeducted > 0 && (
                        <p className="text-xs text-slate-500">−{formatPesewas(row.payoutDeducted)} penalties deducted</p>
                      )}
                    </TableCell>
                    <TableCell className="space-x-2 text-right">
                      {row.payoutLabel === "Ready to pay" && (
                        <Button size="sm" className="rounded-full" disabled={busy === row.id} onClick={() => markPaid(row)}>
                          Mark paid
                        </Button>
                      )}
                      {row.payoutLabel === "Class not held" && refundable && (
                        <Button size="sm" variant="destructive" className="rounded-full" disabled={busy === row.id} onClick={() => noShow(row)}>
                          Tutor no-show
                        </Button>
                      )}
                      {refundable && (
                        <Button size="sm" variant="outline" className="rounded-full" disabled={busy === row.id} onClick={() => refund(row)}>
                          Refund
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
