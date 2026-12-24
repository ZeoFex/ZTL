import { NextResponse } from "next/server";
import { z } from "zod";
import { requireHost } from "@/lib/host/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const profile = await prisma.hostProfile.findUnique({ where: { userId: host.userId } });
  return NextResponse.json({
    department: profile?.department ?? "",
    schoolName: profile?.schoolName ?? "",
    schoolDomain: profile?.schoolDomain ?? "",
  });
}

const patchSchema = z.object({ department: z.string().trim().min(2, "Enter your department").max(120) });

export async function PATCH(request: Request) {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the form" }, { status: 400 });
  }
  await prisma.hostProfile.update({ where: { userId: host.userId }, data: { department: parsed.data.department } });
  return NextResponse.json({ ok: true });
}
