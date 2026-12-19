import { NextResponse } from "next/server";
import { resolveClassroomActor } from "@/lib/classroom-connection";
import { presentKind } from "@/lib/class-present";
import { sessionStudentIds } from "@/lib/lesson-report";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";
import { addSessionMaterial, formatFileSize } from "@/lib/study-materials";
import { saveStudyMaterialFile } from "@/lib/upload-document";

export const dynamic = "force-dynamic";

/** Files the tutor can show: this class's files first, then recent ones from their library. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const resolved = await resolveClassroomActor(roomId, request);
  if ("error" in resolved) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { actor } = resolved;
  if (actor.role !== "tutor") {
    return NextResponse.json({ error: "Only the tutor can present files" }, { status: 403 });
  }
  const rows = await prisma.studyMaterial.findMany({
    where: { tutorId: actor.session.tutorId, NOT: { fileName: { startsWith: "whiteboard-" } } },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: {
      id: true,
      title: true,
      fileName: true,
      mimeType: true,
      fileSizeBytes: true,
      createdAt: true,
      tutoringSessionId: true,
    },
  });
  const files = rows
    .map((row) => ({
      id: row.id,
      title: row.title,
      fileName: row.fileName,
      size: formatFileSize(row.fileSizeBytes),
      createdAt: row.createdAt.toISOString(),
      thisClass: row.tutoringSessionId === actor.session.id,
      kind: presentKind(row),
    }))
    .sort((a, b) => Number(b.thisClass) - Number(a.thisClass));
  return NextResponse.json({ files }, { headers: { "Cache-Control": "no-store" } });
}

/** Upload a file during class. It is kept with this class and shared with its students. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const resolved = await resolveClassroomActor(roomId, request);
  if ("error" in resolved) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { actor } = resolved;
  if (actor.role !== "tutor") {
    return NextResponse.json({ error: "Only the tutor can add files" }, { status: 403 });
  }
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose a file" }, { status: 400 });
    }
    const session = actor.session;
    const fileUrl = await saveStudyMaterialFile(file, session.tutorId);
    const title = (file.name || "Class file").replace(/\.[a-z0-9]{1,5}$/i, "").slice(0, 120) || "Class file";
    const id = await addSessionMaterial({
      sessionId: session.id,
      tutorId: session.tutorId,
      studentIds: sessionStudentIds({
        studentId: session.studentId,
        tutorId: session.tutorId,
        participants: await prisma.sessionParticipant.findMany({
          where: { tutoringSessionId: session.id },
          select: { studentId: true },
        }),
      }),
      title,
      fileUrl,
      fileName: file.name || "class-file",
      mimeType: file.type || null,
      fileSizeBytes: file.size,
    });
    return NextResponse.json({
      file: { id, title, kind: presentKind({ mimeType: file.type || null, fileName: file.name || "" }) },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not add this file";
    if (message.startsWith("File must be") || message.startsWith("Upload a")) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    reportError("present-upload", error);
    return NextResponse.json({ error: "Could not add this file" }, { status: 500 });
  }
}
