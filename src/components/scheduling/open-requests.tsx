"use client";

import { Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { browserTimeZone } from "@/lib/availability";
import type { OpenRequestShownStatus } from "@/lib/open-requests";
import { TIME_REQUEST_DURATIONS } from "@/lib/time-requests";
import { cn } from "@/lib/utils";

type OpenRequestRow = {
  id: string;
  subject: string;
  proposedAt: string;
  durationMinutes: number;
  message: string | null;
  status: OpenRequestShownStatus;
  /** Student view: the tutor who took it. Tutor view: the student's first name. */
  otherName: string | null;
};

function inputValue(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function lengthLabel(minutes: number) {
  return minutes < 60 ? `${minutes} min` : `${minutes / 60} hr`.replace("1.5 hr", "1½ hr");
}

const STATUS_TEXT: Record<OpenRequestShownStatus, string> = {
  OPEN: "Waiting for a tutor",
  TAKEN: "Taken",
  CANCELLED: "Withdrawn",
  EXPIRED: "Nobody took it in time",
};

const STATUS_STYLE: Record<OpenRequestShownStatus, string> = {
  OPEN: "bg-amber-50 text-amber-800 border-amber-200",
  TAKEN: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-slate-50 text-slate-600 border-slate-200",
  EXPIRED: "bg-slate-50 text-slate-600 border-slate-200",
};

async function loadRows() {
  const res = await fetch("/api/open-requests", { credentials: "same-origin", cache: "no-store" });
  if (!res.ok) return { requests: [] as OpenRequestRow[], subjects: [] as string[] };
  const json = (await res.json()) as { requests?: OpenRequestRow[]; subjects?: string[] };
  return { requests: json.requests ?? [], subjects: json.subjects ?? [] };
}

/** Student posts one request that every tutor of the subject can see. */
export function OpenRequestDialog({
  open,
  onOpenChange,
  subjects,
  defaultSubject,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjects: string[];
  defaultSubject?: string;
  onSent?: () => void;
}) {
  const [subject, setSubject] = useState("");
  const [whenValue, setWhenValue] = useState("");
  const [duration, setDuration] = useState("60");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const timeZone = browserTimeZone();
  const [{ earliest, latest }] = useState(() => {
    const now = Date.now();
    return {
      earliest: inputValue(new Date(now + 61 * 60 * 1000)),
      latest: inputValue(new Date(now + 89 * 24 * 60 * 60 * 1000)),
    };
  });
  const fallback = defaultSubject && subjects.includes(defaultSubject) ? defaultSubject : subjects[0] ?? "";
  const chosenSubject = subject || fallback;

  const send = async () => {
    if (!chosenSubject || !whenValue) return;
    setSending(true);
    try {
      const res = await fetch("/api/open-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          subject: chosenSubject,
          proposedAt: new Date(whenValue).toISOString(),
          durationMinutes: Number(duration),
          message: message.trim() || undefined,
          timeZone,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not post your request");
      const count = Number(json.tutorCount) || 0;
      toast.success(
        `Request sent to ${count} ${chosenSubject} tutor${count === 1 ? "" : "s"}. We'll email you when one takes it.`
      );
      setWhenValue("");
      setMessage("");
      onOpenChange(false);
      onSent?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not post your request");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] max-w-md overflow-y-auto rounded-2xl sm:w-full">
        <DialogHeader>
          <DialogTitle>Ask all tutors of a subject</DialogTitle>
          <DialogDescription>
            Every tutor who teaches the subject sees your request. The first one to take it gets the class, and
            it disappears for the others.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Subject</Label>
            <Select value={chosenSubject} onValueChange={setSubject}>
              <SelectTrigger className="h-10 w-full rounded-xl" aria-label="Subject">
                <SelectValue placeholder="Choose a subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <div className="space-y-1">
              <Label htmlFor="open-request-when">Date and time · {timeZone}</Label>
              <Input
                id="open-request-when"
                type="datetime-local"
                className="student-input"
                min={earliest}
                max={latest}
                value={whenValue}
                onChange={(event) => setWhenValue(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Length</Label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger className="h-10 w-28 rounded-xl" aria-label="Length">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_REQUEST_DURATIONS.map((minutes) => (
                    <SelectItem key={minutes} value={String(minutes)}>
                      {lengthLabel(minutes)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="open-request-message">What you need help with (optional)</Label>
            <Textarea
              id="open-request-message"
              maxLength={500}
              rows={3}
              placeholder="For example: I'd like help with quadratic equations before my mock exam."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
          <p className="text-xs text-slate-500">
            If the tutor who takes it charges for lessons, you pay their price after they take it. The class is booked
            once you pay.
          </p>
          <Button
            className="student-gradient-btn w-full rounded-xl"
            disabled={!chosenSubject || !whenValue || sending}
            onClick={() => void send()}
          >
            {sending ? "Sending…" : "Send to all tutors"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Students: their requests to all tutors. Tutors: requests they can take. */
export function OpenRequestsPanel({
  role,
  defaultSubject,
  refreshKey = 0,
  onChanged,
}: {
  role: "student" | "tutor";
  defaultSubject?: string;
  refreshKey?: number;
  onChanged?: () => void;
}) {
  const [rows, setRows] = useState<OpenRequestRow[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    const data = await loadRows();
    setRows(data.requests);
    setSubjects(data.subjects);
  }, []);

  useEffect(() => {
    void load();
    // Tutors: refresh every minute so a class another tutor took drops off.
    if (role !== "tutor") return;
    const timer = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(timer);
  }, [load, refreshKey, tick, role]);

  const act = async (id: string, action: "take" | "cancel") => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/open-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not update the request");
      toast.success(
        action === "take"
          ? json.awaitingPayment
            ? "It's yours. The student has been asked to pay; the class is booked once they do."
            : "It's yours. The class is booked and you've both been emailed."
          : "Request withdrawn."
      );
      onChanged?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the request");
    } finally {
      setBusyId(null);
      await load();
    }
  };

  if (role === "tutor" && rows.length === 0) return null;

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            {role === "tutor" ? `Open requests for your subjects (${rows.length})` : "Ask all tutors"}
          </h2>
          <p className="text-xs text-slate-500">
            {role === "tutor"
              ? "Students asked every tutor of the subject. The first tutor to take one gets the class."
              : "Can't find a time? Send one request to every tutor of a subject. The first to take it teaches you."}
          </p>
        </div>
        {role === "student" && (
          <Button
            size="sm"
            className="h-8 rounded-full"
            disabled={subjects.length === 0}
            onClick={() => setDialogOpen(true)}
          >
            <Users className="mr-1 h-3.5 w-3.5" />
            Ask all tutors
          </Button>
        )}
      </div>

      {rows.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {rows.map((row) => (
            <li key={row.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    {row.subject} · {when(row.proposedAt)} · {lengthLabel(row.durationMinutes)}
                  </p>
                  {role === "tutor" && <p className="text-xs text-slate-500">From {row.otherName}</p>}
                  {role === "student" && row.status === "TAKEN" && row.otherName && (
                    <p className="text-xs text-slate-500">
                      {row.otherName} took it. See it under your time requests to pay or join.
                    </p>
                  )}
                  {row.message && <p className="mt-1 text-xs text-slate-600">&ldquo;{row.message}&rdquo;</p>}
                </div>
                {role === "student" && (
                  <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-medium", STATUS_STYLE[row.status])}>
                    {STATUS_TEXT[row.status]}
                  </span>
                )}
              </div>
              {role === "tutor" && (
                <Button
                  size="sm"
                  className="mt-2 h-8 rounded-full"
                  disabled={busyId === row.id}
                  onClick={() => void act(row.id, "take")}
                >
                  {busyId === row.id ? "Taking…" : "Take this class"}
                </Button>
              )}
              {role === "student" && row.status === "OPEN" && (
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
      )}

      {role === "student" && (
        <OpenRequestDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          subjects={subjects}
          defaultSubject={defaultSubject}
          onSent={() => {
            setTick((value) => value + 1);
            onChanged?.();
          }}
        />
      )}
    </section>
  );
}
