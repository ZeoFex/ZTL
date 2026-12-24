import { NextResponse } from "next/server";
import { z } from "zod";
import { requireHost } from "@/lib/host/auth";
import { HOST_TITLES } from "@/lib/host/titles";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const profile = await prisma.hostProfile.findUnique({ where: { userId: host.userId } });
  return NextResponse.json({
    title: profile?.title ?? "",
    college: profile?.college ?? "",
    faculty: profile?.faculty ?? "",
    department: profile?.department ?? "",
    schoolName: profile?.schoolName ?? "",
    schoolDomain: profile?.schoolDomain ?? "",
  });
}

const patchSchema = z.object({
  title: z.enum(HOST_TITLES, { message: "Choose your title" }),
  college: z.string().trim().max(120).optional().default(""),
  faculty: z.string().trim().max(120).optional().default(""),
  department: z.string().trim().min(2, "Enter your department").max(120),
});

export async function PATCH(request: Request) {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the form" }, { status: 400 });
  }
  const before = await prisma.hostProfile.findUnique({ where: { userId: host.userId }, select: { title: true } });
  await prisma.hostProfile.update({ where: { userId: host.userId }, data: {
      title: parsed.data.title,
      college: parsed.data.college,
      faculty: parsed.data.faculty,
      department: parsed.data.department,
    },
  });
  // Keep the shown name in step with the title: "Dr. Ama Mensah" becomes "Prof. Ama Mensah".
  if (before && before.title !== parsed.data.title) {
    const user = await prisma.user.findUnique({ where: { id: host.userId }, select: { name: true, firstName: true, lastName: true } });
    const bare = (user?.name ?? "").replace(new RegExp(`^${before.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+`), "").trim();
    const name = `${parsed.data.title} ${bare || [user?.firstName, user?.lastName].filter(Boolean).join(" ")}`.trim();
    await prisma.user.update({ where: { id: host.userId }, data: { name } });
  }
  return NextResponse.json({ ok: true });
}
