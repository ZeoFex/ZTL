import { NextResponse } from "next/server";
import { ADMIN_ONLY_DELETE_MESSAGE } from "@/lib/delete-policy";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // Owner rule: homework set in a class stays; only admins delete it.
  if (authSession.user.role !== "ADMIN") {
    return NextResponse.json({ error: ADMIN_ONLY_DELETE_MESSAGE }, { status: 403 });
  }
  const { id } = await params;
  const homework = await prisma.homework.findUnique({ where: { id }, select: { id: true } });
  if (!homework) return NextResponse.json({ error: "Homework not found" }, { status: 404 });
  await prisma.homework.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
