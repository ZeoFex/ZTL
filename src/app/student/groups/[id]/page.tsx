"use client";

import { Copy, Radio, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { browserTimeZone } from "@/lib/availability";
import { cn, formatDate } from "@/lib/utils";

type Group = {
  id: string;
  name: string;
  subject: string | null;
  description: string | null;
  code: string;
  isOwner: boolean;
  members: Array<{ id: string; name: string; isOwner: boolean; isMe: boolean }>;
  liveSession: { roomId: string; hostName: string } | null;
  tutorClasses: Array<{
    roomId: string;
    subject: string;
    tutorName: string;
    scheduledAt: string;
    live: boolean;
    paid: boolean;
    joined: boolean;
  }>;
  invites: Array<{
    id: string;
    tutorName: string;
    invitedBy: string;
    subject: string;
    scheduledAt: string;
    durationMinutes: number;
    status: string;
    canCancel: boolean;
    priceTotal: number | null;
    shareTotal: number | null;
    shareCount: number | null;
    paidCount: number;
    iPaid: boolean;
    canPay: boolean;
    canCounter: boolean;
    counterPrice: number | null;
  }>;
};

const cedis = (pesewas: number) =>
  new Intl.NumberFormat("en-GH", { style: "currency", currency: "GHS" }).format(pesewas / 100);

/** A class the tutor charges for: pay my share, or ask for another price. */
function PricedClass({
  groupId,
  invite,
  onDone,
}: {
  groupId: string;
  invite: Group["invites"][number];
  onDone: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const url = `/api/study-groups/${groupId}/invites/${invite.id}`;

  const pay = async () => {
    setBusy(true);
    try {
      const json = await call(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pay" }),
      });
      window.location.href = json.checkoutUrl;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start payment");
      setBusy(false);
    }
  };

  const counter = async () => {
    setBusy(true);
    try {
      await call(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "counter", priceGhs: Number(price), note: note || undefined }),
      });
      toast.success("Sent. The tutor will answer with a new price or accept yours.");
      setAsking(false);
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send");
    } finally {
      setBusy(false);
    }
  };

  if (!invite.priceTotal || !invite.shareTotal) return null;
  return (
    <div className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
      <p>
        Price {cedis(invite.priceTotal)} for the class, split between {invite.shareCount} members. Your share is{" "}
        <strong className="text-slate-900">{cedis(invite.shareTotal)}</strong>, including ZTL&apos;s service fee.{" "}
        {invite.paidCount} of {invite.shareCount} paid.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {invite.iPaid ? (
          <span className="font-semibold text-emerald-700">You have paid. You&apos;re in the class.</span>
        ) : invite.canPay ? (
          <Button size="sm" className="rounded-lg" disabled={busy} onClick={() => void pay()}>
            Pay my share
          </Button>
        ) : null}
        {invite.canCounter && !asking ? (
          <button type="button" className="text-xs text-slate-500 underline" onClick={() => setAsking(true)}>
            Ask for a different price
          </button>
        ) : null}
      </div>
      {asking ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1">
            Total GH₵
            <input
              type="number"
              min={1}
              step="0.01"
              className="h-8 w-24 rounded-md border border-slate-200 px-2"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </label>
          <Input
            className="h-8 min-w-40 flex-1 text-xs"
            placeholder="Note for the tutor (optional)"
            value={note}
            maxLength={500}
            onChange={(event) => setNote(event.target.value)}
          />
          <Button size="sm" variant="outline" className="rounded-lg" disabled={busy || !(Number(price) > 0)} onClick={() => void counter()}>
            Send
          </Button>
          <button type="button" className="text-xs text-slate-500 underline" onClick={() => setAsking(false)}>
            Cancel
          </button>
        </div>
      ) : null}
    </div>
  );
}

type TutorOption = { id: string; name: string; subjects: string[] };

function soon() {
  const at = new Date(Date.now() + 24 * 60 * 60 * 1000);
  at.setMinutes(0, 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:00`;
}

async function call(url: string, init: RequestInit) {
  const response = await fetch(url, { credentials: "same-origin", ...init });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.error ?? "Something went wrong");
  return json;
}

function InviteTutor({ group, onDone }: { group: Group; onDone: () => void }) {
  const [tutors, setTutors] = useState<TutorOption[]>([]);
  const [tutorId, setTutorId] = useState("");
  const [subject, setSubject] = useState(group.subject ?? "");
  const [when, setWhen] = useState(soon);
  const [now, setNow] = useState(false);
  const [duration, setDuration] = useState(60);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/tutors?${new URLSearchParams({ timeZone: browserTimeZone() })}`, { credentials: "same-origin" })
      .then((response) => response.json())
      .then((json) =>
        setTutors(
          (json.tutors ?? []).map((tutor: TutorOption) => ({
            id: tutor.id,
            name: tutor.name,
            subjects: tutor.subjects ?? [],
          }))
        )
      )
      .catch(() => setTutors([]));
  }, []);

  const send = async () => {
    setBusy(true);
    try {
      await call(`/api/study-groups/${group.id}/invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tutorId,
          subject,
          message,
          durationMinutes: duration,
          scheduledAt: (now ? new Date() : new Date(when)).toISOString(),
        }),
      });
      toast.success("Invite sent. The tutor got an email.");
      setMessage("");
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the invite");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <select
        value={tutorId}
        onChange={(event) => setTutorId(event.target.value)}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
      >
        <option value="">Choose a tutor…</option>
        {tutors.map((tutor) => (
          <option key={tutor.id} value={tutor.id}>
            {tutor.name}
            {tutor.subjects.length > 0 ? ` · ${tutor.subjects.slice(0, 3).join(", ")}` : ""}
          </option>
        ))}
      </select>
      <Input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="What do you need help with?" maxLength={60} />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={now} onChange={(event) => setNow(event.target.checked)} className="h-4 w-4" />
          Right now
        </label>
        {!now && (
          <Input type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} className="w-56" data-no-emoji />
        )}
        <select
          value={duration}
          onChange={(event) => setDuration(Number(event.target.value))}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          {[30, 45, 60, 90, 120].map((value) => (
            <option key={value} value={value}>
              {value} min
            </option>
          ))}
        </select>
      </div>
      <Textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Message for the tutor (optional)" maxLength={1000} className="min-h-16" />
      <Button className="rounded-xl" disabled={busy || !tutorId || subject.trim().length < 2} onClick={() => void send()}>
        {busy ? "Sending…" : "Invite tutor"}
      </Button>
    </div>
  );
}

export default function StudyGroupPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [group, setGroup] = useState<Group | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch(`/api/study-groups/${params.id}`, { credentials: "same-origin" })
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Could not open this group");
        setGroup(json);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not open this group"));
  }, [params.id]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl">
        <Link href="/student/groups" className="text-sm font-medium text-blue-600">Back to study groups</Link>
        <p className="mt-4 text-sm text-slate-500">{error}</p>
      </div>
    );
  }
  if (!group) return <p className="text-sm text-slate-500">Loading group…</p>;

  const start = async () => {
    setStarting(true);
    try {
      const json = await call(`/api/study-groups/${group.id}/session`, { method: "POST" });
      router.push(`/classroom/${json.roomId}`);
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not start the session");
      setStarting(false);
    }
  };

  const me = group.members.find((member) => member.isMe);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/student/groups" className="text-sm font-medium text-blue-600">Back to study groups</Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">{group.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {group.members.length} {group.members.length === 1 ? "member" : "members"}
          {group.subject ? ` · ${group.subject}` : ""}
        </p>
        {group.description && <p className="mt-2 text-sm text-slate-600">{group.description}</p>}
      </div>

      <section className="student-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-base font-bold text-slate-900">Study together</h2>
          <p className="mt-1 text-sm text-slate-500">
            {group.liveSession
              ? `${group.liveSession.hostName} started a session. Join them now.`
              : "Start a video session with a shared whiteboard. Members can join while it runs."}
          </p>
        </div>
        <Button className="rounded-xl" disabled={starting} onClick={() => void start()}>
          {group.liveSession ? (
            <>
              <Radio className="mr-1.5 h-4 w-4" />
              Join session
            </>
          ) : starting ? (
            "Starting…"
          ) : (
            "Start a session"
          )}
        </Button>
      </section>

      {group.tutorClasses.length > 0 && (
        <section className="student-card p-5">
          <h2 className="text-base font-bold text-slate-900">Classes with a tutor</h2>
          <ul className="mt-3 space-y-2">
            {group.tutorClasses.map((item) => (
              <li key={item.roomId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm">
                <span>
                  <span className="font-medium text-slate-900">{item.subject}</span> with {item.tutorName} ·{" "}
                  {formatDate(item.scheduledAt)}
                </span>
                {item.joined ? (
                  <Link href={`/classroom/${item.roomId}`} className="font-medium text-blue-600">
                    {item.live ? "Join now" : "Open"}
                  </Link>
                ) : (
                  <span className="text-xs text-slate-500">Pay your share below to join</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="student-card space-y-3 p-5">
        <h2 className="text-base font-bold text-slate-900">Invite a tutor</h2>
        <p className="text-sm text-slate-500">
          Stuck on something? Ask a tutor to teach the group. The tutor sets a price for the class and the members
          split it: each member joins once they pay their share.
        </p>
        <InviteTutor group={group} onDone={load} />
        {group.invites.length > 0 && (
          <ul className="space-y-2 pt-2">
            {group.invites.map((invite) => (
              <li key={invite.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm">
                <span>
                  <span className="font-medium text-slate-900">{invite.tutorName}</span> · {invite.subject} ·{" "}
                  {formatDate(invite.scheduledAt)}
                  <span className="block text-xs text-slate-500">
                    Invited by {invite.invitedBy}
                    {invite.counterPrice ? ` · you asked for ${cedis(invite.counterPrice)}` : ""}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      invite.status === "ACCEPTED" && "bg-emerald-50 text-emerald-700",
                      invite.status === "PENDING" && "bg-amber-50 text-amber-700",
                      invite.status === "DECLINED" && "bg-slate-200 text-slate-600",
                      invite.status === "CANCELLED" && "bg-slate-200 text-slate-600"
                    )}
                  >
                    {invite.status === "PENDING" ? "Waiting" : invite.status.charAt(0) + invite.status.slice(1).toLowerCase()}
                  </span>
                  {invite.canCancel && (
                    <button
                      type="button"
                      className="text-xs text-slate-500 underline"
                      onClick={() =>
                        void call(`/api/study-groups/${group.id}/invites`, {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ inviteId: invite.id }),
                        })
                          .then(load)
                          .catch((reason: unknown) =>
                            toast.error(reason instanceof Error ? reason.message : "Could not cancel")
                          )
                      }
                    >
                      Cancel
                    </button>
                  )}
                </span>
                <PricedClass groupId={group.id} invite={invite} onDone={load} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="student-card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Members</h2>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-sm font-semibold tracking-widest text-slate-900">
              {group.code}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="rounded-lg"
              onClick={() =>
                void navigator.clipboard
                  .writeText(group.code)
                  .then(() => toast.success("Code copied"))
                  .catch(() => toast.message(`Code: ${group.code}`))
              }
            >
              <Copy className="mr-1 h-3.5 w-3.5" />
              Copy code
            </Button>
            {group.isOwner && (
              <Button
                size="sm"
                variant="ghost"
                className="rounded-lg"
                title="Make a new code. The old one stops working; members stay in."
                onClick={() =>
                  void call(`/api/study-groups/${group.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "new-code" }),
                  })
                    .then(() => {
                      toast.success("New code made. The old one no longer works.");
                      load();
                    })
                    .catch((reason: unknown) => toast.error(reason instanceof Error ? reason.message : "Could not change the code"))
                }
              >
                <RefreshCw className="mr-1 h-3.5 w-3.5" />
                New code
              </Button>
            )}
          </div>
        </div>
        <p className="text-xs text-slate-500">Only people with this code can join. Share it with classmates you trust.</p>
        <ul className="divide-y divide-slate-100">
          {group.members.map((member) => (
            <li key={member.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className="font-medium text-slate-900">
                {member.name}
                {member.isMe ? " (you)" : ""}
                {member.isOwner ? <span className="ml-2 text-xs font-normal text-slate-500">Creator</span> : null}
              </span>
              {group.isOwner && !member.isOwner && (
                confirm === member.id ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-7 rounded-full text-xs"
                    onClick={() =>
                      void call(`/api/study-groups/${group.id}/members/${member.id}`, { method: "DELETE" })
                        .then(() => {
                          setConfirm(null);
                          load();
                        })
                        .catch((reason: unknown) => toast.error(reason instanceof Error ? reason.message : "Could not remove"))
                    }
                  >
                    Confirm remove
                  </Button>
                ) : (
                  <button type="button" className="text-xs text-slate-500 underline" onClick={() => setConfirm(member.id)}>
                    Remove
                  </button>
                )
              )}
            </li>
          ))}
        </ul>
        <div className="pt-2">
          {group.isOwner ? (
            confirm === "delete" ? (
              <Button
                variant="destructive"
                size="sm"
                className="rounded-xl"
                onClick={() =>
                  void call(`/api/study-groups/${group.id}`, { method: "DELETE" })
                    .then(() => {
                      toast.success("Group deleted");
                      router.push("/student/groups");
                    })
                    .catch((reason: unknown) => toast.error(reason instanceof Error ? reason.message : "Could not delete"))
                }
              >
                Yes, delete this group for everyone
              </Button>
            ) : (
              <button type="button" className="text-xs text-red-600 underline" onClick={() => setConfirm("delete")}>
                Delete group
              </button>
            )
          ) : me ? (
            confirm === "leave" ? (
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                onClick={() =>
                  void call(`/api/study-groups/${group.id}/members/${me.id}`, { method: "DELETE" })
                    .then(() => {
                      toast.success("You left the group");
                      router.push("/student/groups");
                    })
                    .catch((reason: unknown) => toast.error(reason instanceof Error ? reason.message : "Could not leave"))
                }
              >
                Yes, leave
              </Button>
            ) : (
              <button type="button" className="text-xs text-slate-500 underline" onClick={() => setConfirm("leave")}>
                Leave group
              </button>
            )
          ) : null}
        </div>
      </section>
    </div>
  );
}
