"use client";

import { Paperclip } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDate } from "@/lib/utils";
import { MAX_PHOTOS, type EssayScores } from "@/lib/waec-marking";
import { EssayScorer, LossPicker, MarksLostView, type Losses } from "./homework-marking";
import { PhotoPicker, PhotoStrip, uploadHomeworkFile, type MarkedPhoto, type Photo } from "./homework-photos";

type Submission = {
  id?: string;
  studentId?: string;
  studentName?: string | null;
  text: string | null;
  fileUrl: string | null;
  fileName: string | null;
  photos?: Photo[];
  submittedAt: string;
  late?: boolean;
  grade: string | null;
  feedback: string | null;
  losses?: Losses | null;
  essay?: EssayScores | null;
  markedPhotos?: MarkedPhoto[];
  markedAt: string | null;
};

export type HomeworkStatus = "todo" | "late" | "submitted" | "marked";

type HomeworkItem = {
  id: string;
  title: string;
  instructions: string;
  dueAt: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  status: HomeworkStatus | null;
  submissions: Submission[];
};

const STATUS_LABEL: Record<HomeworkStatus, { label: string; className: string }> = {
  todo: { label: "To do", className: "bg-sky-50 text-sky-700" },
  late: { label: "Overdue", className: "bg-red-50 text-red-700" },
  submitted: { label: "Handed in", className: "bg-amber-50 text-amber-700" },
  marked: { label: "Marked", className: "bg-emerald-50 text-emerald-700" },
};

export function HomeworkStatusBadge({ status }: { status: HomeworkStatus }) {
  const meta = STATUS_LABEL[status];
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", meta.className)}>
      {meta.label}
    </span>
  );
}

function FilePicker({
  value,
  onChange,
  label,
}: {
  value: { url: string; name: string } | null;
  onChange: (value: { url: string; name: string } | null) => void;
  label: string;
}) {
  const [busy, setBusy] = useState(false);
  if (value) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <Paperclip className="h-4 w-4 text-slate-500" />
        <a href={value.url} target="_blank" rel="noreferrer" className="truncate text-blue-600">
          {value.name}
        </a>
        <button type="button" className="text-xs text-slate-500 underline" onClick={() => onChange(null)}>
          Remove
        </button>
      </div>
    );
  }
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
      <Paperclip className="h-4 w-4" />
      {busy ? "Uploading…" : label}
      <input
        type="file"
        className="sr-only"
        disabled={busy}
        accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setBusy(true);
          uploadHomeworkFile(file)
            .then(onChange)
            .catch((error: unknown) =>
              toast.error(error instanceof Error ? error.message : "Could not upload the file")
            )
            .finally(() => setBusy(false));
        }}
      />
    </label>
  );
}

function defaultDue() {
  const due = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  due.setHours(18, 0, 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}T${pad(due.getHours())}:${pad(due.getMinutes())}`;
}

function SetHomeworkForm({ sessionId, onDone }: { sessionId: string; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [due, setDue] = useState(defaultDue);
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      const response = await fetch(`/api/tutoring-sessions/${sessionId}/homework`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          title,
          instructions,
          dueAt: new Date(due).toISOString(),
          attachmentUrl: file?.url ?? null,
          attachmentName: file?.name ?? null,
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Could not set the homework");
      toast.success("Homework set. Students got an email.");
      setTitle("");
      setInstructions("");
      setFile(null);
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not set the homework");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl bg-slate-50 p-4">
      <p className="text-sm font-semibold text-slate-900">Set homework</p>
      <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Title, e.g. Exercise 4B, questions 1–10" maxLength={120} />
      <Textarea
        value={instructions}
        onChange={(event) => setInstructions(event.target.value)}
        placeholder="What should they do? Show working, which pages, how to hand in…"
        className="min-h-24"
        maxLength={4000}
      />
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-slate-500">
          Due
          <Input
            type="datetime-local"
            value={due}
            onChange={(event) => setDue(event.target.value)}
            className="mt-1 w-56"
            data-no-emoji
          />
        </label>
        <FilePicker value={file} onChange={setFile} label="Attach a worksheet" />
      </div>
      <Button
        className="rounded-xl"
        disabled={saving || title.trim().length < 2 || instructions.trim().length < 2 || !due}
        onClick={() => void submit()}
      >
        {saving ? "Setting…" : "Set homework"}
      </Button>
    </div>
  );
}

function MarkForm({ submission, onDone }: { submission: Submission; onDone: () => void }) {
  const [grade, setGrade] = useState(submission.grade ?? "");
  const [feedback, setFeedback] = useState(submission.feedback ?? "");
  const [losses, setLosses] = useState<Losses>(submission.losses ?? {});
  const [essay, setEssay] = useState<EssayScores | null>(submission.essay ?? null);
  const [marked, setMarked] = useState<MarkedPhoto[]>(submission.markedPhotos ?? []);
  const [unsent, setUnsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const photos = submission.photos ?? [];
  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch(`/api/homework/submissions/${submission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ grade, feedback, losses, essay, markedPhotos: marked }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Could not save the mark");
      toast.success("Marked");
      setUnsent(false);
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the mark");
    } finally {
      setSaving(false);
    }
  };
  const hasSomething =
    grade.trim() || feedback.trim() || Object.keys(losses).length > 0 || essay || marked.length > 0;
  return (
    <div className="mt-2 space-y-2.5">
      {photos.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-slate-500">Handwritten pages. Open a page to tick, cross or write on it.</p>
          <PhotoStrip
            photos={photos}
            marked={marked}
            onMark={(index, url) => {
              setMarked([...marked.filter((item) => item.index !== index), { index, url }].sort((a, b) => a.index - b.index));
              setUnsent(true);
            }}
          />
          {unsent && <p className="mt-1 text-xs font-medium text-amber-700">Marked pages are not sent yet. Press Save mark.</p>}
        </div>
      )}
      <LossPicker value={losses} onChange={setLosses} />
      <EssayScorer value={essay} onChange={setEssay} />
      <div className="flex flex-wrap items-start gap-2">
        <Input
          value={grade}
          onChange={(event) => setGrade(event.target.value)}
          placeholder={essay ? "Grade (blank = essay total)" : "Grade, e.g. 8/10"}
          className="w-44"
          maxLength={40}
          data-no-emoji
        />
        <Textarea
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          placeholder="Feedback for the student"
          className="min-h-10 flex-1"
          maxLength={4000}
        />
        <Button size="sm" className="rounded-xl" disabled={saving || !hasSomething} onClick={() => void save()}>
          {saving ? "Saving…" : submission.markedAt ? "Update mark" : "Save mark"}
        </Button>
      </div>
    </div>
  );
}

function TutorHomeworkItem({
  item,
  students,
  onChange,
}: {
  item: HomeworkItem;
  students: Array<{ id: string; name: string }>;
  onChange: () => void;
}) {
  const handedIn = new Map(item.submissions.map((submission) => [submission.studentId, submission]));
  const missing = students.filter((student) => !handedIn.has(student.id));
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <li className="rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{item.title}</p>
          <p className="text-xs text-slate-500">Due {formatDate(item.dueAt)}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {item.submissions.length} of {students.length} handed in
          {confirmDelete ? (
            <Button
              size="sm"
              variant="destructive"
              className="h-7 rounded-full text-xs"
              onClick={() =>
                void fetch(`/api/homework/${item.id}`, { method: "DELETE", credentials: "same-origin" })
                  .then(async (response) => {
                    if (!response.ok) throw new Error((await response.json()).error ?? "Could not remove it");
                    toast.success("Homework removed");
                    onChange();
                  })
                  .catch((error: unknown) =>
                    toast.error(error instanceof Error ? error.message : "Could not remove it")
                  )
              }
            >
              Confirm remove
            </Button>
          ) : (
            <button type="button" className="underline" onClick={() => setConfirmDelete(true)}>
              Remove
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{item.instructions}</p>
      {item.attachmentUrl && (
        <a href={item.attachmentUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-blue-600">
          <Paperclip className="h-4 w-4" />
          {item.attachmentName ?? "Attachment"}
        </a>
      )}
      {item.submissions.length > 0 && (
        <ul className="mt-3 space-y-3">
          {item.submissions.map((submission) => (
            <li key={submission.id} className="rounded-lg bg-slate-50 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-slate-900">{submission.studentName}</span>
                <span className="text-xs text-slate-500">{formatDate(submission.submittedAt)}</span>
                {submission.late && <span className="text-xs font-semibold text-red-600">Late</span>}
                {submission.markedAt && <HomeworkStatusBadge status="marked" />}
              </div>
              {submission.text && <p className="mt-1 whitespace-pre-wrap text-slate-700">{submission.text}</p>}
              {submission.fileUrl && (
                <a href={submission.fileUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-blue-600">
                  <Paperclip className="h-4 w-4" />
                  {submission.fileName ?? "Answer"}
                </a>
              )}
              <MarkForm submission={submission} onDone={onChange} />
            </li>
          ))}
        </ul>
      )}
      {missing.length > 0 && (
        <p className="mt-3 text-xs text-slate-500">
          Not handed in yet: {missing.map((student) => student.name).join(", ")}
        </p>
      )}
    </li>
  );
}

export function StudentHomeworkItem({
  item,
  status,
  submission,
  onChange,
  context,
}: {
  item: {
    id: string;
    title: string;
    instructions: string;
    dueAt: string;
    attachmentUrl: string | null;
    attachmentName: string | null;
  };
  status: HomeworkStatus;
  submission: Submission | null;
  onChange: () => void;
  context?: string;
}) {
  const [text, setText] = useState(submission?.text ?? "");
  const [file, setFile] = useState<{ url: string; name: string } | null>(
    submission?.fileUrl ? { url: submission.fileUrl, name: submission.fileName ?? "Answer" } : null
  );
  const [photos, setPhotos] = useState<Photo[]>(submission?.photos ?? []);
  const [editing, setEditing] = useState(!submission);
  const [saving, setSaving] = useState(false);

  const handIn = async () => {
    setSaving(true);
    try {
      const response = await fetch(`/api/homework/${item.id}/submission`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ text, fileUrl: file?.url ?? null, fileName: file?.name ?? null, photos }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Could not hand it in");
      toast.success("Handed in");
      setEditing(false);
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not hand it in");
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{item.title}</p>
          <p className="text-xs text-slate-500">
            {context ? `${context} · ` : ""}Due {formatDate(item.dueAt)}
          </p>
        </div>
        <HomeworkStatusBadge status={status} />
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{item.instructions}</p>
      {item.attachmentUrl && (
        <a href={item.attachmentUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-blue-600">
          <Paperclip className="h-4 w-4" />
          {item.attachmentName ?? "Attachment"}
        </a>
      )}

      {submission?.markedAt ? (
        <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm">
          <p className="font-semibold text-emerald-800">
            {submission.grade ? `Grade: ${submission.grade}` : "Marked"}
          </p>
          {submission.feedback && <p className="mt-1 whitespace-pre-wrap text-emerald-900">{submission.feedback}</p>}
          <MarksLostView losses={submission.losses} essay={submission.essay} />
          {(submission.photos?.length ?? 0) > 0 && (
            <div className="mt-2">
              <p className="mb-1 text-xs text-emerald-800">
                {(submission.markedPhotos?.length ?? 0) > 0 ? "Your pages, marked by your tutor" : "Your pages"}
              </p>
              <PhotoStrip photos={submission.photos ?? []} marked={submission.markedPhotos} />
            </div>
          )}
          {submission.fileUrl && (
            <a href={submission.fileUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-blue-600">
              <Paperclip className="h-4 w-4" />
              {submission.fileName ?? "Answer"}
            </a>
          )}
        </div>
      ) : editing ? (
        <div className="mt-3 space-y-3">
          <PhotoPicker photos={photos} onChange={setPhotos} max={MAX_PHOTOS} />
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Or type your answer here"
            className="min-h-20"
            maxLength={8000}
          />
          <div className="flex flex-wrap items-center gap-2">
            <FilePicker value={file} onChange={setFile} label="Attach a file" />
            <Button
              className="rounded-xl"
              disabled={saving || (!text.trim() && !file && photos.length === 0)}
              onClick={() => void handIn()}
            >
              {saving ? "Handing in…" : submission ? "Hand in again" : "Hand in"}
            </Button>
            {submission && (
              <button type="button" className="text-xs text-slate-500 underline" onClick={() => setEditing(false)}>
                Cancel
              </button>
            )}
          </div>
        </div>
      ) : submission ? (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
          <p className="text-xs text-slate-500">Handed in {formatDate(submission.submittedAt)}</p>
          {submission.text && <p className="mt-1 whitespace-pre-wrap text-slate-700">{submission.text}</p>}
          <PhotoStrip photos={submission.photos ?? []} className="mt-2" />
          {submission.fileUrl && (
            <a href={submission.fileUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-blue-600">
              <Paperclip className="h-4 w-4" />
              {submission.fileName ?? "Answer"}
            </a>
          )}
          <button type="button" className="mt-2 block text-xs text-blue-600 underline" onClick={() => setEditing(true)}>
            Change my answer
          </button>
        </div>
      ) : null}
    </li>
  );
}

/** Homework for one class, on the class page. */
export function HomeworkPanel({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<{
    canSet: boolean;
    students: Array<{ id: string; name: string }>;
    homework: HomeworkItem[];
  } | null>(null);

  const load = useCallback(() => {
    fetch(`/api/tutoring-sessions/${sessionId}/homework`, { credentials: "same-origin" })
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? "Could not load homework");
        setData(json);
      })
      .catch(() => setData({ canSet: false, students: [], homework: [] }));
  }, [sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return null;
  if (!data.canSet && data.homework.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Homework</h2>
        <p className="mt-3 text-sm text-slate-500">No homework for this class.</p>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-base font-bold text-slate-900">Homework</h2>
      {data.canSet && <SetHomeworkForm sessionId={sessionId} onDone={load} />}
      {data.homework.length > 0 && (
        <ul className="space-y-3">
          {data.homework.map((item) =>
            data.canSet ? (
              <TutorHomeworkItem key={item.id} item={item} students={data.students} onChange={load} />
            ) : (
              <StudentHomeworkItem
                key={item.id}
                item={item}
                status={item.status ?? "todo"}
                submission={item.submissions[0] ?? null}
                onChange={load}
              />
            )
          )}
        </ul>
      )}
    </section>
  );
}
