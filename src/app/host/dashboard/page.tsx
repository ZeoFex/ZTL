"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { TutorPageHeader } from "@/components/layout/tutor-page-header";
import { HostClassRow, type HostClass } from "@/components/host/class-row";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

export default function HostDashboardPage() {
  const [classes, setClasses] = useState<HostClass[] | null>(null);
  const [courseCount, setCourseCount] = useState<number | null>(null);

  const load = useCallback(() => {
    fetch("/api/host/classes", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((json) => setClasses(json.classes ?? []))
      .catch(() => setClasses([]));
    fetch("/api/host/courses", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((json) => setCourseCount((json.courses ?? []).length))
      .catch(() => setCourseCount(0));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <TutorPageHeader
        title="Your classes"
        description="Classes coming up across all your courses. Start one, or copy its link to share."
        actions={
          <Button className="rounded-xl" asChild>
            <Link href={routes.host.courses}>Courses</Link>
          </Button>
        }
      />
      {classes === null ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : classes.length === 0 ? (
        <div className="tutor-card p-6 text-sm text-slate-600">
          {courseCount === 0 ? (
            <>
              <p className="font-semibold text-slate-900">Start with a course</p>
              <p className="mt-1">
                Make a course (for example CHEM 101), share its code with your students, then add classes to it.
              </p>
              <Button className="mt-4 rounded-xl" asChild>
                <Link href={routes.host.courses}>Make a course</Link>
              </Button>
            </>
          ) : (
            <p>No classes coming up. Open a course to start a class now or plan the next ones.</p>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {classes.map((item) => (
            <HostClassRow key={item.id} item={item} showCourse onChanged={load} />
          ))}
        </ul>
      )}
    </>
  );
}
