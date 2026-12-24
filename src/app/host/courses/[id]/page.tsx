"use client";

import { ArrowLeft, Copy, Megaphone, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { HostClassRow, type HostClass } from "@/components/host/class-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type Detail = {
  course: { id: string; courseCode: string | null; title: string; description: string | null; joinCode: string };
  members: { id: string; name: string; email: string; joinedAt: string }[];
  announcements: { id: string; body: string; createdAt: string }[];
  classes: HostClass[];
};

const LENGTHS = [30, 45, 60, 90, 120, 150, 180];

function lengthLabel(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours} hour${hours === 1 ? "" : "s"}` : `${Math.floor(hours)} h ${minutes % 60} min`;
}

export default function HostCourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Detail | null>(null);
  const [missing, setMissing] = useState(false);

  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<"now" | "later">("later");
  const [startAt, setStartAt] = useState("");
  const [length, setLength] = useState(60);
  const [weeks, setWeeks] = useState(1);
  const [savingClass, setSavingClass] = useState(false);

  const [announcement, setAnnouncement] = useState("");
  const [posting, setPosting] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/host/courses/${id}`, { credentials: "same-origin" })
      .then(async (r) => {
        if (!r.ok) {
          setMissing(true);
          return;
        }
        setData(await r.json());
      })
      .catch(() => setMissing(true));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const [now] = useState(() => Date.now());
  const { upcoming, past } = useMemo(() => {
    const list = data?.classes ?? [];
    const isPast = (c: HostClass) =>
      c.status === "COMPLETED" || new Date(c.scheduledAt).getTime() + c.durationMinutes * 60000 < now;
    return {
      upcoming: list.filter((c) => !isPast(c)),
      past: list.filter(isPast).reverse(),
    };
  }, [data, now]);

  const joinLink = typeof window !== "undefined" && data ? `${window.location.origin}/student/courses?join=${data.course.joinCode}` : "";

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(done);
    } catch {
      toast.message(text);
    }
  };

  const createClass = async () => {
    setSavingClass(true);
    try {
      const scheduledAt = when === "later" && startAt ? new Date(startAt).toISOString() : undefined;
      const res = await fetch(`/api/host/courses/${id}/classes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          title: title.trim() || "Lecture",
          startNow: when === "now",
          scheduledAt,
          durationMinutes: length,
          weeks: when === "now" ? 1 : weeks,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not add the class");
      if (when === "now" && json.classes?.[0]?.roomId) {
        window.location.assign(`/classroom/${json.classes[0].roomId}`);
        return;
      }
      toast.success(json.classes?.length > 1 ? `${json.classes.length} weekly classes added` : "Class added");
      setTitle("");
      setStartAt("");
      setWeeks(1);
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add the class");
    } finally {
      setSavingClass(false);
    }
  };

  const postAnnouncement = async () => {
    setPosting(true);
    try {
      const res = await fetch(`/api/host/courses/${id}/announcements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ body: announcement }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not post");
      toast.success(json.sentTo > 0 ? `Posted and emailed to ${json.sentTo} students` : "Posted");
      setAnnouncement("");
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not post");
    } finally {
      setPosting(false);
    }
  };

  if (missing) {
    return (
      <div className="tutor-card p-6 text-sm text-slate-600">
        This course was not found.{" "}
        <Link href={routes.host.courses} className="font-semibold text-sky-700">
          Back to courses
        </Link>
      </div>
    );
  }
  if (!data) return <p className="text-sm text-slate-500">Loading…</p>;

  const canAdd = when === "now" || Boolean(startAt);

  return (
    <div className="space-y-6">
      <div>
        <Link href={routes.host.courses} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" />
          Courses
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            {data.course.courseCode ? (
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">{data.course.courseCode}</p>
            ) : null}
            <h2 className="text-xl font-bold text-slate-900">{data.course.title}</h2>
            {data.course.description ? <p className="mt-1 max-w-2xl text-sm text-slate-500">{data.course.description}</p> : null}
          </div>
          <div className="tutor-card flex items-center gap-3 p-3">
            <div>
              <p className="text-xs text-slate-500">Course code</p>
              <p className="font-mono text-lg font-bold tracking-widest text-slate-900">{data.course.joinCode}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void copy(data.course.joinCode, "Code copied")}>
                <Copy className="mr-1.5 h-4 w-4" />
                Code
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void copy(joinLink, "Join link copied")}>
                <Copy className="mr-1.5 h-4 w-4" />
                Join link
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section>
            <h3 className="mb-3 text-base font-bold text-slate-900">Coming up</h3>
            {upcoming.length === 0 ? (
              <div className="tutor-card p-5 text-sm text-slate-500">No classes planned. Add one on the right.</div>
            ) : (
              <ul className="space-y-3">
                {upcoming.map((item) => (
                  <HostClassRow key={item.id} item={item} onChanged={load} />
                ))}
              </ul>
            )}
          </section>
          {past.length > 0 ? (
            <section>
              <h3 className="mb-3 text-base font-bold text-slate-900">Past classes</h3>
              <ul className="space-y-3">
                {past.map((item) => (
                  <HostClassRow key={item.id} item={item} />
                ))}
              </ul>
            </section>
          ) : null}
          <section>
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <Megaphone className="h-4 w-4" />
              Announcements
            </h3>
            <div className="tutor-card space-y-3 p-4">
              <Textarea
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                placeholder="Tell the whole course something, e.g. Tomorrow's class moves to 10 AM."
                maxLength={2000}
                className="min-h-20"
              />
              <Button className="rounded-xl" disabled={posting || announcement.trim().length < 2} onClick={() => void postAnnouncement()}>
                {posting ? "Posting…" : "Post and email students"}
              </Button>
            </div>
            {data.announcements.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {data.announcements.map((a) => (
                  <li key={a.id} className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">
                    <p className="whitespace-pre-wrap">{a.body}</p>
                    <p className="mt-1 text-xs text-slate-400">{new Date(a.createdAt).toLocaleString()}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </div>

        <div className="space-y-6">
          <section className="tutor-card space-y-3 p-5">
            <h3 className="text-base font-bold text-slate-900">Add a class</h3>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, e.g. Week 3: Chemical bonds" maxLength={120} />
            <div className="grid grid-cols-2 gap-2">
              {(["now", "later"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setWhen(option)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-sm font-medium",
                    when === option ? "border-[#0066CC] bg-sky-50 text-[#0066CC]" : "border-slate-200 text-slate-600"
                  )}
                >
                  {option === "now" ? "Start now" : "Plan it"}
                </button>
              ))}
            </div>
            {when === "later" ? (
              <div className="space-y-3">
                <div>
                  <Label htmlFor="startAt">Date and time</Label>
                  <Input id="startAt" type="datetime-local" step={300} value={startAt} onChange={(e) => setStartAt(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="weeks">Repeat</Label>
                  <select
                    id="weeks"
                    value={weeks}
                    onChange={(e) => setWeeks(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value={1}>Just this once</option>
                    {[4, 6, 8, 10, 12, 13, 14, 16].map((n) => (
                      <option key={n} value={n}>
                        Every week for {n} weeks
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}
            <div>
              <Label htmlFor="length">Length</Label>
              <select
                id="length"
                value={length}
                onChange={(e) => setLength(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
              >
                {LENGTHS.map((n) => (
                  <option key={n} value={n}>
                    {lengthLabel(n)}
                  </option>
                ))}
              </select>
            </div>
            <Button className="w-full rounded-xl" disabled={savingClass || !canAdd} onClick={() => void createClass()}>
              {savingClass ? "Saving…" : when === "now" ? "Start class now" : "Add class"}
            </Button>
          </section>

          <section className="tutor-card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <Users className="h-4 w-4" />
              Students ({data.members.length})
            </h3>
            {data.members.length === 0 ? (
              <p className="text-sm text-slate-500">
                Nobody has joined yet. Share the course code or join link with your students.
              </p>
            ) : (
              <ul className="max-h-96 space-y-2 overflow-y-auto">
                {data.members.map((m) => (
                  <li key={m.id} className="text-sm">
                    <p className="font-medium text-slate-800">{m.name}</p>
                    <p className="text-xs text-slate-500">{m.email}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
