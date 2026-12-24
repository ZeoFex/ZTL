"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TutorPageHeader } from "@/components/layout/tutor-page-header";
import { formatClassTime } from "@/components/host/class-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type CourseRow = {
  id: string;
  courseCode: string | null;
  title: string;
  joinCode: string;
  members: number;
  nextClass: { title: string | null; scheduledAt: string } | null;
};

export default function HostCoursesPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseRow[] | null>(null);
  const [courseCode, setCourseCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/host/courses", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((json) => setCourses(json.courses ?? []))
      .catch(() => setCourses([]));
  }, []);

  const create = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/host/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ courseCode, title, description }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not create the course");
      toast.success(`Course made. Students join with code ${json.joinCode}.`);
      router.push(`/host/courses/${json.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the course");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <TutorPageHeader
        title="Courses"
        description="Students join a course once with its code. After that they see every class, recording and announcement for it."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section>
          {courses === null ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : courses.length === 0 ? (
            <div className="tutor-card p-6 text-sm text-slate-500">You have no courses yet.</div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {courses.map((course) => (
                <li key={course.id}>
                  <Link
                    href={`/host/courses/${course.id}`}
                    className="tutor-card block h-full p-5 transition-shadow hover:shadow-md"
                  >
                    {course.courseCode ? (
                      <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">{course.courseCode}</p>
                    ) : null}
                    <p className="mt-0.5 text-base font-bold text-slate-900">{course.title}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      {course.members} {course.members === 1 ? "student" : "students"} · Code{" "}
                      <span className="font-mono font-semibold text-slate-700">{course.joinCode}</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {course.nextClass ? `Next class: ${formatClassTime(course.nextClass.scheduledAt)}` : "No class planned"}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="tutor-card h-fit space-y-3 p-5">
          <h2 className="text-base font-bold text-slate-900">Make a course</h2>
          <Input value={courseCode} onChange={(e) => setCourseCode(e.target.value)} placeholder="Course code, e.g. CHEM 101" maxLength={20} />
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Course name, e.g. General Chemistry" maxLength={100} />
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What the course covers"
            maxLength={1000}
            className="min-h-20"
          />
          <Button className="w-full rounded-xl" disabled={saving || title.trim().length < 3} onClick={() => void create()}>
            {saving ? "Making…" : "Make course"}
          </Button>
        </section>
      </div>
    </>
  );
}
