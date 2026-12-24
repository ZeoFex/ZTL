"use client";

import { CalendarClock, Copy, Download, Radio, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export type HostClass = {
  id: string;
  roomId: string;
  title: string | null;
  status: string;
  scheduledAt: string;
  durationMinutes: number;
  attended?: number;
  recordings?: { id: string; title: string }[];
  course?: { id: string; title: string; courseCode: string | null } | null;
};

export function formatClassTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function HostClassRow({
  item,
  showCourse = false,
  onChanged,
}: {
  item: HostClass;
  showCourse?: boolean;
  onChanged?: () => void;
}) {
  const [now] = useState(() => Date.now());
  const ended = new Date(item.scheduledAt).getTime() + item.durationMinutes * 60000 < now;
  const live = item.status === "ACTIVE";
  const done = item.status === "COMPLETED" || (ended && !live);

  const copyLink = async () => {
    const url = `${window.location.origin}/join/${item.roomId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Class link copied. Anyone with it can join, even without an account.");
    } catch {
      toast.message(url);
    }
  };

  const callOff = async () => {
    if (!window.confirm("Call off this class? Students in the course will no longer see it.")) return;
    const res = await fetch(`/api/host/classes/${item.id}`, { method: "DELETE", credentials: "same-origin" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(json.error ?? "Could not call off the class");
      return;
    }
    toast.success("Class called off");
    onChanged?.();
  };

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-slate-900">{item.title ?? "Class"}</p>
          {live ? <span className="tutor-tag tutor-tag-emerald">Live now</span> : null}
          {done ? <span className="tutor-tag tutor-tag-slate">Finished</span> : null}
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarClock className="h-3.5 w-3.5" />
          {formatClassTime(item.scheduledAt)} · {item.durationMinutes} min
          {showCourse && item.course ? ` · ${item.course.courseCode ?? item.course.title}` : ""}
          {typeof item.attended === "number" && item.attended > 0 ? ` · ${item.attended} joined` : ""}
        </p>
        {item.recordings && item.recordings.length > 0 ? (
          <p className="mt-1 text-xs text-slate-500">
            Recorded: {item.recordings.map((r) => r.title).join(", ")}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {!done ? (
          <Button size="sm" className="rounded-xl" asChild>
            <a href={`/classroom/${item.roomId}`}>
              <Radio className="mr-1.5 h-4 w-4" />
              {live ? "Go back in" : "Start class"}
            </a>
          </Button>
        ) : null}
        {!done ? (
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void copyLink()}>
            <Copy className="mr-1.5 h-4 w-4" />
            Copy link
          </Button>
        ) : null}
        {typeof item.attended === "number" && item.attended > 0 ? (
          <Button size="sm" variant="outline" className="rounded-xl" asChild>
            <a href={`/api/host/classes/${item.id}/attendance`}>
              <Download className="mr-1.5 h-4 w-4" />
              Attendance
            </a>
          </Button>
        ) : null}
        {item.status === "SCHEDULED" && !ended && onChanged ? (
          <Button size="sm" variant="ghost" className="rounded-xl text-slate-500" onClick={() => void callOff()}>
            <XCircle className="mr-1.5 h-4 w-4" />
            Call off
          </Button>
        ) : null}
      </div>
    </li>
  );
}
