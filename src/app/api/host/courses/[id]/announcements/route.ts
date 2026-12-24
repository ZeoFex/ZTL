import { NextResponse } from "next/server";
import { z } from "zod";
import { getAppBaseUrlFromRequest } from "@/lib/app-url";
import { sendEmail } from "@/lib/email/transport";
import { requireHost } from "@/lib/host/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({ body: z.string().trim().min(2, "Write the announcement").max(2000) });

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Write the announcement" }, { status: 400 });
  }
  const course = await prisma.course.findFirst({
    where: { id, hostId: host.userId },
    include: { members: { include: { user: { select: { email: true, name: true } } } } },
  });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  const announcement = await prisma.courseAnnouncement.create({
    data: { courseId: course.id, body: parsed.data.body },
  });

  const courseName = course.courseCode ? `${course.courseCode} ${course.title}` : course.title;
  const link = `${getAppBaseUrlFromRequest(request)}/student/courses/${course.id}`;
  const body = parsed.data.body;
  // Send in small batches so one slow mailbox does not hold up the rest.
  const members = course.members.filter((m) => !m.user.email.endsWith(".invalid"));
  for (let index = 0; index < members.length; index += 10) {
    await Promise.all(
      members.slice(index, index + 10).map((member) =>
        sendEmail({
          channel: "support",
          to: member.user.email,
          subject: `${courseName}: new announcement`,
          text: `${host.name || "Your lecturer"} posted in ${courseName}:\n\n${body}\n\nOpen the course: ${link}`,
          html: `<p>${escapeHtml(host.name || "Your lecturer")} posted in <strong>${escapeHtml(courseName)}</strong>:</p><p style="white-space:pre-wrap">${escapeHtml(body)}</p><p><a href="${link}">Open the course</a></p>`,
        }).catch((error) => console.error("Announcement email failed:", error))
      )
    );
  }

  return NextResponse.json({ id: announcement.id, sentTo: members.length }, { status: 201 });
}
