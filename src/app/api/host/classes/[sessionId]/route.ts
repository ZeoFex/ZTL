import { NextResponse } from "next/server";
import { requireHost } from "@/lib/host/auth";
import { prisma } from "@/lib/prisma";

/** Call off a class that has not started. Nothing is deleted: it is marked cancelled. */
export async function DELETE(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const { sessionId } = await context.params;
  const updated = await prisma.tutoringSession.updateMany({
    where: { id: sessionId, tutorId: host.userId, status: "SCHEDULED", startedAt: null },
    data: { status: "CANCELLED" },
  });
  if (updated.count === 0) {
    return NextResponse.json({ error: "Only a class that has not started can be called off" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
