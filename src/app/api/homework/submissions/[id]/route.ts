import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { markSchema } from "@/lib/homework";
import { prisma } from "@/lib/prisma";

/** The tutor marks a student's homework with a grade and feedback. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const submission = await prisma.homeworkSubmission.findUnique({
    where: { id },
    select: { homework: { select: { tutorId: true } } },
  });
  if (!submission) return NextResponse.json({ error: "Answer not found" }, { status: 404 });
  if (submission.homework.tutorId !== authSession.user.id) {
    return NextResponse.json({ error: "Only the tutor who set it can mark it" }, { status: 403 });
  }
  try {
    const data = markSchema.parse(await request.json());
    if (!data.grade?.trim() && !data.feedback?.trim()) {
      return NextResponse.json({ error: "Add a grade or feedback" }, { status: 400 });
    }
    await prisma.homeworkSubmission.update({
      where: { id },
      data: {
        grade: data.grade?.trim() || null,
        feedback: data.feedback?.trim() || null,
        markedAt: new Date(),
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid mark" }, { status: 400 });
    }
    throw error;
  }
}
