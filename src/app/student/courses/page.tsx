"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { StudentPageHeader } from "@/components/layout/student-page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type CourseRow = {
  id: string;
  courseCode: string | null;
  title: string;
  hostName: string;
  schoolName: string | null;
  nextClass: { title: string | null; scheduledAt: string; status: string } | null;
};

export default function StudentCoursesPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseRow[] | null>(null);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);

  const join = useCallback(
    async (value: string) => {
      setJoining(true);
      try {
        const res = await fetch("/api/student/courses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ code: value }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? "Could not join the course");
        toast.success(`You joined ${json.title}`);
        router.push(`/student/courses/${json.id}`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not join the course");
      } finally {
        setJoining(false);
      }
    },
    [router]
  );

  useEffect(() => {
    fetch("/api/student/courses", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((json) => setCourses(json.courses ?? []))
      .catch(() => setCourses([]));
    const fromLink = new URLSearchParams(window.location.search).get("join");
    if (fromLink) {
      setCode(fromLink.toUpperCase());
      void join(fromLink);
    }
  }, [join]);

  return (
    <>
      <StudentPageHeader
        title="Courses"
        description="Courses your lecturers run on ZTL. Join once with the code they give you."
      />
      <section className="student-card max-w-xl space-y-3 p-5">
        <h2 className="text-base font-bold text-slate-900">Join a course</h2>
        <div className="flex gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Course code, e.g. ABCD-2345"
            maxLength={12}
            className="font-mono tracking-widest"
            onKeyDown={(e) => {
              if (e.key === "Enter" && code.trim()) void join(code);
            }}
          />
          <Button
            className="rounded-xl"
            disabled={joining || code.replace(/[^0-9A-Za-z]/g, "").length !== 8}
            onClick={() => void join(code)}
          >
            {joining ? "Joining…" : "Join"}
          </Button>
        </div>
      </section>
      <section className="mt-6">
        <h2 className="mb-3 text-base font-bold text-slate-900">Your courses</h2>
        {courses === null ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : courses.length === 0 ? (
          <div className="student-card p-6 text-sm text-slate-500">You haven&apos;t joined a course yet.</div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {courses.map((course) => (
              <li key={course.id}>
                <Link href={`/student/courses/${course.id}`} className="student-card block h-full p-5 hover:shadow-md">
                  {course.courseCode ? (
                    <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">{course.courseCode}</p>
                  ) : null}
                  <p className="text-base font-bold text-slate-900">{course.title}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {course.hostName}
                    {course.schoolName ? ` · ${course.schoolName}` : ""}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    {course.nextClass?.status === "ACTIVE"
                      ? "Class is live now"
                      : course.nextClass
                        ? `Next class: ${new Date(course.nextClass.scheduledAt).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`
                        : "No class planned"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
