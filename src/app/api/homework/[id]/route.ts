import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const homework = await prisma.homework.findUnique({ where: { id }, select: { tutorId: true } });
  if (!homework) return NextResponse.json({ error: "Homework not found" }, { status: 404 });
  if (homework.tutorId !== authSession.user.id) {
    return NextResponse.json({ error: "Only the tutor who set it can remove it" }, { status: 403 });
  }
  await prisma.homework.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
