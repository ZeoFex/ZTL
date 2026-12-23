import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  cancelDeletionRequest,
  createDeletionRequest,
  currentDeletionRequest,
} from "@/lib/account-deletion";

const postSchema = z.object({
  reason: z.string(),
  confirm: z.literal(true),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ request: await currentDeletionRequest(session.user.id) });
}

/** Ask for the account to be permanently deleted. An admin must approve. */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = postSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Write why you want to delete your account and tick the box to confirm" },
      { status: 400 }
    );
  }

  const result = await createDeletionRequest(session.user.id, parsed.data.reason);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ request: result.request }, { status: 201 });
}

/** Cancel a request that is still waiting for an admin. */
export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const cancelled = await cancelDeletionRequest(session.user.id);
  if (!cancelled) return NextResponse.json({ error: "No open request to cancel" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
