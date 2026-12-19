"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { StudentPageHeader } from "@/components/layout/student-page-header";
import { MarksLostSummary } from "@/components/sessions/homework-marking";
import { StudentHomeworkItem, type HomeworkStatus } from "@/components/sessions/homework-panel";
import type { MarkedPhoto, Photo } from "@/components/sessions/homework-photos";
import type { EssayScores } from "@/lib/waec-marking";

type Row = {
  id: string;
  sessionId: string;
  subject: string;
  tutorName: string;
  title: string;
  instructions: string;
  dueAt: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  status: HomeworkStatus;
  submission: {
    text: string | null;
    fileUrl: string | null;
    fileName: string | null;
    photos?: Photo[];
    submittedAt: string;
    grade: string | null;
    feedback: string | null;
    losses?: Record<string, number> | null;
    essay?: EssayScores | null;
    markedPhotos?: MarkedPhoto[];
    markedAt: string | null;
  } | null;
};

const FILTERS: Array<{ key: "open" | "done"; label: string }> = [
  { key: "open", label: "To do" },
  { key: "done", label: "Handed in" },
];

export default function StudentHomeworkPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<"open" | "done">("open");
  const [marksLost, setMarksLost] = useState<Array<{ key: string; label: string; tip: string; count: number }>>([]);

  const load = useCallback(() => {
    fetch("/api/student/homework", { credentials: "same-origin" })
      .then((response) => response.json())
      .then((json) => {
        setRows(json.homework ?? []);
        setMarksLost(json.marksLost ?? []);
      })
      .catch(() => setRows([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const open = (rows ?? [])
    .filter((row) => row.status === "todo" || row.status === "late")
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const done = (rows ?? []).filter((row) => row.status === "submitted" || row.status === "marked");
  const shown = filter === "open" ? open : done;

  return (
    <>
      <StudentPageHeader
        title="Homework"
        description="Work your tutors set after class. Hand it in here and see their marks."
      />
      <MarksLostSummary items={marksLost} />
      <div className="mb-4 flex gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              filter === item.key ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {item.label} ({item.key === "open" ? open.length : done.length})
          </button>
        ))}
      </div>
      {rows === null ? (
        <p className="text-sm text-slate-500">Loading homework…</p>
      ) : shown.length === 0 ? (
        <div className="student-card p-6 text-sm text-slate-500">
          {filter === "open" ? "Nothing to do right now." : "You haven't handed anything in yet."}
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((row) => (
            <div key={row.id}>
              <StudentHomeworkItem
                item={row}
                status={row.status}
                submission={row.submission}
                onChange={load}
                context={`${row.subject} · ${row.tutorName}`}
              />
              <Link href={`/student/classes/${row.sessionId}`} className="ml-1 mt-1 inline-block text-xs text-blue-600">
                Open the class
              </Link>
            </div>
          ))}
        </ul>
      )}
    </>
  );
}
