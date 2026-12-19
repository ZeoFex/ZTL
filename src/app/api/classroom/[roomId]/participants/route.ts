import { NextResponse } from "next/server";
import { classAuth } from "@/lib/classroom-pass";
import { z } from "zod";
import { verifyClassroomAccess } from "@/lib/classroom-access";
import { changeFloor } from "@/lib/classroom-floor-store";
import { moderateParticipant, publishFloorRefresh } from "@/lib/livekit-room-admin";

const schema = z.object({
  identity: z.string().min(1).max(120),
  action: z.enum(["mute", "unmute", "remove"]),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const session = await classAuth(request, (await params).roomId);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ error: "Only the host can do that" }, { status: 401 });
  }

  const { roomId } = await params;
  const access = await verifyClassroomAccess(roomId, session.user.id, session.user.role);
  if (!access.allowed || access.participantRole !== "tutor") {
    return NextResponse.json({ error: "Only the host can do that" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (parsed.data.identity === session.user.id) {
    return NextResponse.json({ error: "You cannot change your own place in the meeting" }, { status: 403 });
  }

  try {
    await moderateParticipant(roomId, parsed.data.identity, parsed.data.action);
    if (parsed.data.action === "remove") {
      await changeFloor(roomId, { type: "release", identity: parsed.data.identity });
      await publishFloorRefresh(roomId);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update that person";
    const status = message.includes("no longer in the meeting") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
