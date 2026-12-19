import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma";
import {
  POLL_MAX_OPTIONS,
  COMMAND_OPTION_MAX,
  POLL_EXPLAIN_MAX,
  POLL_QUESTION_MAX,
  PRESENT_MAX_PAGES,
  TIMER_MAX_MS,
  viewActivity,
  type ActivityAction,
  type ActivityState,
} from "@/lib/class-activity";
import { changeActivity, readActivity } from "@/lib/class-activity-store";
import { isBoardTheme } from "@/lib/whiteboard";
import { PRESENT_UNSUPPORTED, presentKind } from "@/lib/class-present";
import { resolveClassroomActor, type ClassroomActor } from "@/lib/classroom-connection";
import { publishActivityRefresh } from "@/lib/livekit-room-admin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const person = z.object({
  identity: z.string().min(1).max(128),
  name: z.string().max(120),
});

const schema = z.discriminatedUnion("action", [
  // Students (and the tutor on a student's behalf, for hand-lower).
  z.object({ action: z.literal("hand-raise") }),
  z.object({ action: z.literal("hand-lower"), identity: z.string().min(1).max(128).optional() }),
  z.object({ action: z.literal("poll-answer"), pollId: z.string().min(1), choice: z.number().int().min(0) }),
  z.object({ action: z.literal("buzzer-press"), buzzerId: z.string().min(1) }),
  // Tutor only.
  z.object({ action: z.literal("hands-clear") }),
  z.object({ action: z.literal("spotlight"), person: person.nullable() }),
  z.object({
    action: z.literal("poll-start"),
    question: z.string().min(1).max(POLL_QUESTION_MAX),
    options: z.array(z.string().max(COMMAND_OPTION_MAX)).min(2).max(POLL_MAX_OPTIONS),
    correct: z.number().int().min(0).max(POLL_MAX_OPTIONS - 1).nullable(),
    kind: z.enum(["poll", "command"]).optional(),
    explain: z.string().max(POLL_EXPLAIN_MAX).nullable().optional(),
  }),
  z.object({ action: z.enum(["poll-close", "poll-reveal", "poll-end"]) }),
  z.object({
    action: z.literal("timer-set"),
    mode: z.enum(["timer", "stopwatch"]),
    durationMs: z.number().int().min(0).max(TIMER_MAX_MS),
  }),
  z.object({ action: z.enum(["timer-start", "timer-pause", "timer-reset", "timer-clear"]) }),
  z.object({ action: z.literal("pick"), person }),
  z.object({ action: z.literal("pick-clear") }),
  z.object({ action: z.enum(["buzzer-open", "buzzer-close", "buzzer-clear"]) }),
  z.object({ action: z.literal("star"), person, delta: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ action: z.literal("board-theme"), theme: z.string().max(20).nullable() }),
  z.object({ action: z.literal("celebrate") }),
  z.object({ action: z.literal("present-open"), materialId: z.string().min(1).max(64) }),
  z.object({ action: z.literal("present-page"), page: z.number().int().min(1).max(PRESENT_MAX_PAGES) }),
  z.object({
    action: z.literal("present-pages"),
    materialId: z.string().min(1).max(64),
    pages: z.number().int().min(1).max(PRESENT_MAX_PAGES),
  }),
  z.object({ action: z.literal("present-close") }),
]);

const STUDENT_ACTIONS = new Set(["hand-raise", "hand-lower", "poll-answer", "buzzer-press"]);

function respond(
  state: Awaited<ReturnType<typeof readActivity>>,
  actor: ClassroomActor
) {
  return NextResponse.json(
    {
      ...viewActivity(state.state, actor.role, actor.identity),
      version: state.version,
      now: Date.now(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** Stars stay on the student's record after class, for signed-in students of this class. */
async function saveStar(actor: ClassroomActor, studentId: string, count: number) {
  const session = actor.session;
  const isStudent =
    session.studentId === studentId ||
    (await prisma.sessionParticipant.count({
      where: { tutoringSessionId: session.id, studentId },
    })) > 0;
  if (!isStudent) return;
  try {
    await prisma.classStar.upsert({
      where: { tutoringSessionId_studentId: { tutoringSessionId: session.id, studentId } },
      create: { tutoringSessionId: session.id, studentId, count },
      update: { count },
    });
  } catch (error) {
    // The table arrives with the next database update; the live count still works.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2021" || error.code === "P2022")
    ) {
      return;
    }
    throw error;
  }
}

/** Keep each student's quiz result for the lesson report. Plain polls are not kept. */
async function saveQuizAnswers(actor: ClassroomActor, state: ActivityState) {
  const poll = state.poll;
  if (!poll || poll.correct === null) return;
  const ids = Object.keys(poll.answers).filter((id) => !id.startsWith("guest:"));
  if (ids.length === 0) return;
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true } });
  try {
    await prisma.classQuizAnswer.createMany({
      data: users.map((user) => ({
        tutoringSessionId: actor.session.id,
        pollId: poll.id,
        question: poll.question.slice(0, 300),
        studentId: user.id,
        correct: poll.answers[user.id]?.choice === poll.correct,
      })),
      skipDuplicates: true,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2021" || error.code === "P2022")
    ) {
      return;
    }
    throw error;
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const resolved = await resolveClassroomActor(roomId, request);
  if ("error" in resolved) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  return respond(await readActivity(roomId), resolved.actor);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const resolved = await resolveClassroomActor(roomId, request);
  if ("error" in resolved) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const actor = resolved.actor;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const command = parsed.data;
  const tutor = actor.role === "tutor";
  if (!tutor && !STUDENT_ACTIONS.has(command.action)) {
    return NextResponse.json({ error: "Only the tutor can do that" }, { status: 403 });
  }

  const now = Date.now();
  let action: ActivityAction;
  switch (command.action) {
    case "hand-raise":
      if (tutor) return NextResponse.json({ error: "Tutors don't need to raise a hand" }, { status: 400 });
      action = { type: "hand-raise", identity: actor.identity, name: actor.name, at: now };
      break;
    case "hand-lower": {
      const identity = tutor ? command.identity : actor.identity;
      if (!identity) return NextResponse.json({ error: "Choose a student" }, { status: 400 });
      if (!tutor && command.identity && command.identity !== actor.identity) {
        return NextResponse.json({ error: "You can only lower your own hand" }, { status: 403 });
      }
      action = { type: "hand-lower", identity };
      break;
    }
    case "poll-answer": {
      if (tutor) return NextResponse.json({ error: "Students answer polls" }, { status: 400 });
      const current = await readActivity(roomId);
      if (!current.state.poll || current.state.poll.id !== command.pollId) {
        return NextResponse.json({ error: "That question has ended" }, { status: 409 });
      }
      if (!current.state.poll.open) {
        return NextResponse.json({ error: "Answers are closed" }, { status: 409 });
      }
      action = { type: "poll-answer", identity: actor.identity, name: actor.name, choice: command.choice };
      break;
    }
    case "buzzer-press": {
      if (tutor) return NextResponse.json({ error: "Students use the buzzer" }, { status: 400 });
      const current = await readActivity(roomId);
      if (!current.state.buzzer?.open || current.state.buzzer.id !== command.buzzerId) {
        return NextResponse.json({ error: "The buzzer is closed" }, { status: 409 });
      }
      action = { type: "buzzer-press", identity: actor.identity, name: actor.name, at: now };
      break;
    }
    case "hands-clear":
      action = { type: "hands-clear" };
      break;
    case "spotlight":
      action = { type: "spotlight", person: command.person };
      break;
    case "poll-start":
      action = {
        type: "poll-start",
        id: crypto.randomUUID(),
        question: command.question,
        options: command.options,
        correct: command.correct,
        kind: command.kind,
        explain: command.explain ?? null,
        at: now,
      };
      break;
    case "poll-close":
    case "poll-reveal":
    case "poll-end":
    case "timer-reset":
    case "timer-clear":
    case "pick-clear":
    case "buzzer-close":
    case "buzzer-clear":
      action = { type: command.action };
      break;
    case "timer-start":
    case "timer-pause":
      action = { type: command.action, at: now };
      break;
    case "board-theme":
      if (command.theme !== null && !isBoardTheme(command.theme)) {
        return NextResponse.json({ error: "Choose a board colour" }, { status: 400 });
      }
      action = { type: "board-theme", theme: command.theme };
      break;
    case "celebrate":
      action = { type: "celebrate", id: crypto.randomUUID(), at: now };
      break;
    case "present-open": {
      const material = await prisma.studyMaterial.findFirst({
        where: { id: command.materialId, tutorId: actor.session.tutorId },
        select: { id: true, title: true, fileName: true, mimeType: true },
      });
      if (!material) return NextResponse.json({ error: "File not found" }, { status: 404 });
      const kind = presentKind(material);
      if (!kind) return NextResponse.json({ error: PRESENT_UNSUPPORTED }, { status: 400 });
      action = { type: "present-open", materialId: material.id, name: material.title, kind, at: now };
      break;
    }
    case "present-page":
      action = { type: "present-page", page: command.page };
      break;
    case "present-pages":
      action = { type: "present-pages", materialId: command.materialId, pages: command.pages };
      break;
    case "present-close":
      action = { type: "present-close" };
      break;
    case "timer-set":
      action = {
        type: "timer-set",
        id: crypto.randomUUID(),
        mode: command.mode,
        durationMs: command.durationMs,
        at: now,
      };
      break;
    case "pick":
      action = { type: "pick", id: crypto.randomUUID(), at: now, ...command.person };
      break;
    case "buzzer-open":
      action = { type: "buzzer-open", id: crypto.randomUUID(), at: now };
      break;
    case "star":
      if (command.person.identity === actor.identity) {
        return NextResponse.json({ error: "Stars are for students" }, { status: 400 });
      }
      action = { type: "star", delta: command.delta, ...command.person };
      break;
  }

  try {
    const result = await changeActivity(roomId, action);
    if (action.type === "star") {
      const count = result.state.stars[action.identity]?.count ?? 0;
      const before = result.previous.stars[action.identity]?.count ?? 0;
      if (count !== before) await saveStar(actor, action.identity, count);
    }
    if (action.type === "poll-reveal" || action.type === "poll-end") {
      await saveQuizAnswers(actor, result.previous).catch((error: unknown) => {
        console.error("[activity] could not save quiz answers", error);
      });
    }
    await publishActivityRefresh(roomId);
    return respond(result, actor);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update the class";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
