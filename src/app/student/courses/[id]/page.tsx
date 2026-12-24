"use client";

import { ArrowLeft, CalendarClock, Megaphone, Play, Radio } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";

type Detail = {
  course: {
    id: string;
    courseCode: string | null;
    title: string;
    description: string | null;
    hostName: string;
    schoolName: string | null;
    department: string | null;
  };
  announcements: { id: string; body: string; createdAt: string }[];
  classes: {
    id: string;
    roomId: string;
    title: string | null;
    status: string;
    scheduledAt: string;
    durationMinutes: number;
    recordings: { id: string; title: string }[];
  }[];
};

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default function StudentCourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Detail | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    fetch(`/api/student/courses/${id}`, { credentials: "same-origin" })
      .then(async (r) => (r.ok ? setData(await r.json()) : setMissing(true)))
      .catch(() => setMissing(true));
  }, [id]);

  const [now] = useState(() => Date.now());
  const { upcoming, past } = useMemo(() => {
    const list = data?.classes ?? [];
    const isPast = (c: Detail["classes"][number]) =>
      c.status === "COMPLETED" || (c.status !== "ACTIVE" && new Date(c.scheduledAt).getTime() + c.durationMinutes * 60000 < now);
    return { upcoming: list.filter((c) => !isPast(c)), past: list.filter(isPast).reverse() };
  }, [data, now]);

  if (missing) {
    return (
      <div className="student-card p-6 text-sm text-slate-600">
        This course was not found. <Link href="/student/courses" className="font-semibold text-sky-700">Back to courses</Link>
      </div>
    );
  }
  if (!data) return <p className="text-sm text-slate-500">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/student/courses" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" />
          Courses
        </Link>
        {data.course.courseCode ? (
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-sky-700">{data.course.courseCode}</p>
        ) : null}
        <h2 className="text-xl font-bold text-slate-900">{data.course.title}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {data.course.hostName}
          {data.course.department ? ` · ${data.course.department}` : ""}
          {data.course.schoolName ? ` · ${data.course.schoolName}` : ""}
        </p>
        {data.course.description ? <p className="mt-2 max-w-2xl text-sm text-slate-600">{data.course.description}</p> : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section>
            <h3 className="mb-3 text-base font-bold text-slate-900">Classes</h3>
            {upcoming.length === 0 ? (
              <div className="student-card p-5 text-sm text-slate-500">No class planned yet.</div>
            ) : (
              <ul className="space-y-3">
                {upcoming.map((c) => (
                  <li key={c.id} className="student-card flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{c.title ?? "Class"}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {when(c.scheduledAt)} · {c.durationMinutes} min
                      </p>
                    </div>
                    <Button size="sm" className="rounded-xl" asChild>
                      <a href={`/classroom/${c.roomId}`}>
                        <Radio className="mr-1.5 h-4 w-4" />
                        {c.status === "ACTIVE" ? "Join now" : "Open class"}
                      </a>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {past.length > 0 ? (
            <section>
              <h3 className="mb-3 text-base font-bold text-slate-900">Past classes</h3>
              <ul className="space-y-2">
                {past.map((c) => (
                  <li key={c.id} className="student-card flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{c.title ?? "Class"}</p>
                      <p className="mt-1 text-xs text-slate-500">{when(c.scheduledAt)}</p>
                    </div>
                    {c.recordings.length > 0 ? (
                      <Button size="sm" variant="outline" className="rounded-xl" asChild>
                        <Link href="/student/recordings">
                          <Play className="mr-1.5 h-4 w-4" />
                          Watch recording
                        </Link>
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-400">Not recorded</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
        <section>
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
            <Megaphone className="h-4 w-4" />
            Announcements
          </h3>
          {data.announcements.length === 0 ? (
            <div className="student-card p-5 text-sm text-slate-500">Nothing posted yet.</div>
          ) : (
            <ul className="space-y-2">
              {data.announcements.map((a) => (
                <li key={a.id} className="student-card p-4 text-sm text-slate-700">
                  <p className="whitespace-pre-wrap">{a.body}</p>
                  <p className="mt-1 text-xs text-slate-400">{new Date(a.createdAt).toLocaleString()}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
