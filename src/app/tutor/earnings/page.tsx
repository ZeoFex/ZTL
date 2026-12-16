"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TutorPageHeader } from "@/components/layout/tutor-page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  COMMISSION_RATE,
  FREE_CHANGE_HOURS,
  LATE_PENALTY_RATE,
  MIN_HOURLY_RATE_GHS,
  PAYOUT_HOLD_HOURS,
  formatPesewas,
  hourlyRateError,
  priceLesson,
} from "@/lib/payments/fees";

type EarningRow = {
  id: string;
  subject: string;
  scheduledAt: string;
  studentName: string;
  lessonAmount: number;
  commission: number;
  tutorAmount: number;
  label: string;
  payoutLabel: string;
  payoutReleaseAt: string | null;
  paidOutAt: string | null;
  tutorPenalty: number;
  penaltyReason: string | null;
  payoutDeducted: number;
};

type Pricing = {
  enabled: boolean;
  hourlyRate: number;
  payoutMethod: "MOMO" | "BANK" | null;
  payoutProvider: string | null;
  payoutAccountName: string | null;
  payoutAccountNumber: string | null;
};

const MOMO_NETWORKS = ["MTN Mobile Money", "Telecel Cash", "AirtelTigo Money"];

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function payoutVariant(label: string) {
  if (label === "Paid out") return "success" as const;
  if (label === "Ready to pay") return "default" as const;
  if (label === "On hold") return "warning" as const;
  return "secondary" as const;
}

export default function TutorEarningsPage() {
  const [rows, setRows] = useState<EarningRow[] | null>(null);
  const [totals, setTotals] = useState({ onHold: 0, ready: 0, paidOut: 0, penaltiesOwed: 0 });
  const [pricing, setPricing] = useState<Pricing | null>(null);
  const [rate, setRate] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/payments", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setRows(data.payments ?? []);
        if (data.totals) setTotals(data.totals);
      })
      .catch(() => setRows([]));
    fetch("/api/tutor/pricing", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Pricing | null) => {
        if (!data) return;
        setPricing(data);
        setRate(data.hourlyRate ? String(data.hourlyRate) : "");
      })
      .catch(() => undefined);
  }, []);

  const rateNumber = rate.trim() === "" ? 0 : Number(rate);
  const rateProblem = hourlyRateError(rateNumber);
  const example = !rateProblem && rateNumber > 0 ? priceLesson(rateNumber, 60) : null;

  const save = async () => {
    if (!pricing || rateProblem) return;
    setSaving(true);
    try {
      const res = await fetch("/api/tutor/pricing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          hourlyRate: rateNumber,
          payoutMethod: pricing.payoutMethod,
          payoutProvider: pricing.payoutProvider,
          payoutAccountName: pricing.payoutAccountName,
          payoutAccountNumber: pricing.payoutAccountNumber,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not save");
      toast.success("Saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const set = (patch: Partial<Pricing>) => setPricing((current) => (current ? { ...current, ...patch } : current));

  return (
    <>
      <TutorPageHeader
        title="Earnings"
        description={`Students pay when they book. Once you've taught the class, your share is held ${PAYOUT_HOLD_HOURS} hours for complaints, then ZTL pays it to your account. Cancelling or moving a class less than ${FREE_CHANGE_HOURS} hours before it starts, or not showing up, costs ${Math.round(LATE_PENALTY_RATE * 100)}% of your share, taken from your next payout.`}
      />

      {totals.penaltiesOwed > 0 && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {formatPesewas(totals.penaltiesOwed)} in late-change penalties will come off your next payout.
        </div>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: "On hold", value: totals.onHold, hint: "Classes not finished yet, or within 24 hours" },
          { label: "Ready to be paid", value: totals.ready, hint: "ZTL sends this to your payout account" },
          { label: "Paid to you", value: totals.paidOut, hint: "Already sent" },
        ].map((stat) => (
          <div key={stat.label} className="tutor-stat-card">
            <p className="text-sm font-medium text-slate-500">{stat.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">{formatPesewas(stat.value)}</p>
            <p className="mt-1 text-xs text-slate-500">{stat.hint}</p>
          </div>
        ))}
      </div>

      {pricing && (
        <div className="tutor-card mb-6 grid gap-6 p-5 lg:grid-cols-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">Your price</h3>
            <p className="mt-1 text-sm text-slate-500">
              Price per hour in cedis. Leave it empty for free lessons. ZTL keeps {Math.round(COMMISSION_RATE * 100)}%;
              students pay a small service fee on top.
            </p>
            <Label htmlFor="rate" className="mt-4 block text-sm">
              GH₵ per hour
            </Label>
            <Input
              id="rate"
              inputMode="decimal"
              className="mt-1 max-w-[180px]"
              placeholder={`e.g. ${MIN_HOURLY_RATE_GHS * 5}`}
              value={rate}
              onChange={(event) => setRate(event.target.value)}
            />
            {rateProblem && rate.trim() !== "" && <p className="mt-1 text-xs text-rose-700">{rateProblem}</p>}
            {example && (
              <p className="mt-2 text-xs text-slate-600">
                For one hour: the student pays {formatPesewas(example.totalAmount)}, you receive{" "}
                <strong>{formatPesewas(example.tutorAmount)}</strong>.
              </p>
            )}
            {!pricing.enabled && (
              <p className="mt-2 text-xs text-slate-500">
                Online payment is not switched on yet. Your price shows to students, and charging starts when it is.
              </p>
            )}
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Where we pay you</h3>
            <p className="mt-1 text-sm text-slate-500">Use an account in your own name.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-sm">Method</Label>
                <Select
                  value={pricing.payoutMethod ?? ""}
                  onValueChange={(value) => set({ payoutMethod: value as "MOMO" | "BANK", payoutProvider: null })}
                >
                  <SelectTrigger className="mt-1 h-10 w-full">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MOMO">Mobile money</SelectItem>
                    <SelectItem value="BANK">Bank account</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm">{pricing.payoutMethod === "BANK" ? "Bank" : "Network"}</Label>
                {pricing.payoutMethod === "BANK" ? (
                  <Input
                    className="mt-1"
                    value={pricing.payoutProvider ?? ""}
                    onChange={(event) => set({ payoutProvider: event.target.value })}
                    placeholder="e.g. GCB Bank"
                  />
                ) : (
                  <Select value={pricing.payoutProvider ?? ""} onValueChange={(value) => set({ payoutProvider: value })}>
                    <SelectTrigger className="mt-1 h-10 w-full">
                      <SelectValue placeholder="Choose" />
                    </SelectTrigger>
                    <SelectContent>
                      {MOMO_NETWORKS.map((network) => (
                        <SelectItem key={network} value={network}>
                          {network}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div>
                <Label className="text-sm">Account name</Label>
                <Input
                  className="mt-1"
                  value={pricing.payoutAccountName ?? ""}
                  onChange={(event) => set({ payoutAccountName: event.target.value })}
                />
              </div>
              <div>
                <Label className="text-sm">{pricing.payoutMethod === "BANK" ? "Account number" : "Phone number"}</Label>
                <Input
                  className="mt-1"
                  inputMode="numeric"
                  value={pricing.payoutAccountNumber ?? ""}
                  onChange={(event) => set({ payoutAccountNumber: event.target.value })}
                />
              </div>
            </div>
          </div>
          <div className="lg:col-span-2">
            <Button className="tutor-gradient-btn rounded-xl" disabled={saving || Boolean(rateProblem)} onClick={save}>
              {saving ? "Saving…" : "Save price and payout details"}
            </Button>
          </div>
        </div>
      )}

      <div className="tutor-card p-5">
        <h3 className="text-base font-bold text-slate-900">Paid lessons</h3>
        {rows === null ? (
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No paid lessons yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {row.subject} · {row.studentName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {when(row.scheduledAt)} · lesson {formatPesewas(row.lessonAmount)} · ZTL{" "}
                    {formatPesewas(row.commission)}
                    {row.label !== "Paid" ? ` · ${row.label}` : ""}
                  </p>
                  {row.tutorPenalty > 0 && (
                    <p className="text-xs text-amber-800">
                      Penalty {formatPesewas(row.tutorPenalty)}
                      {row.penaltyReason ? ` · ${row.penaltyReason}` : ""}
                    </p>
                  )}
                  {row.payoutDeducted > 0 && (
                    <p className="text-xs text-slate-500">
                      {formatPesewas(row.payoutDeducted)} of penalties taken off this payout
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums text-slate-900">{formatPesewas(row.tutorAmount)}</p>
                  <Badge variant={payoutVariant(row.payoutLabel)} className="mt-1">
                    {row.payoutLabel}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
