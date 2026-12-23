"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { TutorPageHeader } from "@/components/layout/tutor-page-header";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

type Invite = {
  id: string;
  groupName: string;
  memberCount: number;
  invitedBy: string;
  subject: string;
  message: string | null;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  sessionId: string | null;
  suggestedPriceGhs: number;
  counterPrice: number | null;
  counterNote: string | null;
  priceTotal: number | null;
  shareAmount: number | null;
  shareCount: number | null;
  paidCount: number;
};

const cedis = (pesewas: number) =>
  new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(pesewas / 100);

export default function TutorGroupInvitesPage() {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [paymentsOn, setPaymentsOn] = useState(false);
  // Price per invite, in cedis, as typed.
  const [prices, setPrices] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    fetch("/api/tutor/group-invites", { credentials: "same-origin" })
      .then((response) => response.json())
      .then((json) => {
        const list: Invite[] = json.invites ?? [];
        setInvites(list);
        setPaymentsOn(json.paymentsOn === true);
        setPrices((current) => {
          const next = { ...current };
          for (const invite of list) {
            if (next[invite.id] !== undefined) continue;
            const start = invite.counterPrice ? invite.counterPrice / 100 : invite.suggestedPriceGhs;
            next[invite.id] = start > 0 ? String(start) : "0";
          }
          return next;
        });
      })
      .catch(() => setInvites([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const answer = async (id: string, action: "accept" | "decline") => {
    setBusy(id + action);
    try {
      const response = await fetch(`/api/tutor/group-invites/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(
          action === "accept" && paymentsOn ? { action, priceGhs: Number(prices[id] || 0) } : { action }
        ),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Could not answer the invite");
      const priced = action === "accept" && paymentsOn && Number(prices[id] || 0) > 0;
      toast.success(
        action === "decline"
          ? "Declined"
          : priced
            ? "Accepted. Each member joins once they pay their share."
            : "Accepted. The class is booked for every member."
      );
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not answer the invite");
    } finally {
      setBusy(null);
    }
  };

  const pending = (invites ?? []).filter((invite) => invite.status === "PENDING");
  const answered = (invites ?? []).filter((invite) => invite.status !== "PENDING");

  return (
    <>
      <TutorPageHeader
        title="Group invites"
        description="Study groups that asked you to teach them. Set a price for the whole class: the members split it, and each one joins once they pay their share."
      />
      {invites === null ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <div className="space-y-6">
          {pending.length === 0 ? (
            <div className="tutor-card px-6 py-10 text-center text-sm text-slate-500">No invites waiting for you.</div>
          ) : (
            <ul className="space-y-3">
              {pending.map((invite) => (
                <li key={invite.id} className="tutor-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {invite.groupName} · {invite.subject}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {formatDate(invite.scheduledAt)} · {invite.durationMinutes} min · {invite.memberCount} students ·
                        invited by {invite.invitedBy}
                      </p>
                      {invite.message && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{invite.message}</p>}
                      {invite.counterPrice ? (
                        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                          The group asked for {cedis(invite.counterPrice)} for the whole class.
                          {invite.counterNote ? ` "${invite.counterNote}"` : ""}
                        </p>
                      ) : null}
                      {paymentsOn ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                          <label htmlFor={`price-${invite.id}`}>Price for the whole class, GH₵</label>
                          <input
                            id={`price-${invite.id}`}
                            type="number"
                            min={0}
                            step="0.01"
                            className="h-9 w-28 rounded-lg border border-slate-200 px-2 text-sm"
                            value={prices[invite.id] ?? ""}
                            onChange={(event) =>
                              setPrices((current) => ({ ...current, [invite.id]: event.target.value }))
                            }
                          />
                          <span className="text-xs text-slate-500">
                            {Number(prices[invite.id] || 0) > 0
                              ? `About ${cedis(Math.ceil((Number(prices[invite.id]) * 100) / Math.max(1, invite.memberCount)))} each for ${invite.memberCount} students, before ZTL's fee and commission. 0 = free.`
                              : "Free class: every member is booked straight away."}
                          </span>
                        </div>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      <Button className="rounded-xl" disabled={busy !== null} onClick={() => void answer(invite.id, "accept")}>
                        Accept
                      </Button>
                      <Button variant="outline" className="rounded-xl" disabled={busy !== null} onClick={() => void answer(invite.id, "decline")}>
                        Decline
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {answered.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-slate-700">Answered</h2>
              <ul className="space-y-2">
                {answered.map((invite) => (
                  <li key={invite.id} className="tutor-card flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                    <span>
                      {invite.groupName} · {invite.subject} · {formatDate(invite.scheduledAt)}
                    </span>
                    <span className="flex items-center gap-3 text-xs text-slate-500">
                      {invite.status === "ACCEPTED" ? "Accepted" : "Declined"}
                      {invite.status === "ACCEPTED" && invite.priceTotal ? (
                        <span>
                          {cedis(invite.priceTotal)} · {invite.paidCount} of {invite.shareCount ?? invite.memberCount} paid
                        </span>
                      ) : null}
                      {invite.sessionId && (
                        <Link href={`/tutor/sessions/${invite.sessionId}`} className="font-medium text-blue-600">
                          Open class
                        </Link>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
