"use client";

import { useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { browserTimeZone } from "@/lib/availability";
import { TIME_REQUEST_DURATIONS } from "@/lib/time-requests";

function inputValue(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function RequestTimeDialog({
  open,
  onOpenChange,
  tutor,
  defaultSubject,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tutor: { id: string; name: string; subjects: string[] } | null;
  defaultSubject?: string;
  onSent?: () => void;
}) {
  const [subject, setSubject] = useState(defaultSubject ?? "");
  const [when, setWhen] = useState("");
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
  const chosenSubject = subject || defaultSubject || tutor?.subjects[0] || "";

  const send = async () => {
    if (!tutor || !chosenSubject || !when) return;
    setSending(true);
    try {
      const res = await fetch("/api/time-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          tutorId: tutor.id,
          subject: chosenSubject,
          proposedAt: new Date(when).toISOString(),
          durationMinutes: Number(duration),
          message: message.trim() || undefined,
          timeZone,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not send your request");
      toast.success(`Request sent. ${tutor.name} will accept or decline, and we'll email you.`);
      setWhen("");
      setMessage("");
      onOpenChange(false);
      onSent?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send your request");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] max-w-md overflow-y-auto rounded-2xl sm:w-full">
        <DialogHeader>
          <DialogTitle>Ask {tutor?.name ?? "the tutor"} for a time</DialogTitle>
          <DialogDescription>
            Suggest a time that suits you. Nothing is booked until the tutor accepts.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Subject</Label>
            <Select value={chosenSubject} onValueChange={setSubject}>
              <SelectTrigger className="h-10 w-full rounded-xl">
                <SelectValue placeholder="Choose a subject" />
              </SelectTrigger>
              <SelectContent>
                {(tutor?.subjects ?? []).map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <div className="space-y-1">
              <Label htmlFor="request-when">Date and time · {timeZone}</Label>
              <Input
                id="request-when"
                type="datetime-local"
                className="student-input"
                min={earliest}
                max={latest}
                value={when}
                onChange={(event) => setWhen(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Length</Label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger className="h-10 w-28 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_REQUEST_DURATIONS.map((minutes) => (
                    <SelectItem key={minutes} value={String(minutes)}>
                      {minutes < 60 ? `${minutes} min` : `${minutes / 60} hr`.replace("1.5 hr", "1½ hr")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="request-message">Message to the tutor (optional)</Label>
            <Textarea
              id="request-message"
              maxLength={500}
              rows={3}
              placeholder="For example: I'd like help with quadratic equations before my mock exam."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
          <Button
            className="student-gradient-btn w-full rounded-xl"
            disabled={!chosenSubject || !when || sending}
            onClick={() => void send()}
          >
            {sending ? "Sending…" : "Send request"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
