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
};

export default function TutorGroupInvitesPage() {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/tutor/group-invites", { credentials: "same-origin" })
      .then((response) => response.json())
      .then((json) => setInvites(json.invites ?? []))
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
        body: JSON.stringify({ action }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Could not answer the invite");
      toast.success(action === "accept" ? "Accepted. The class is booked for every member." : "Declined");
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
        description="Study groups that asked you to teach them. Accepting books one class for every member."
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
