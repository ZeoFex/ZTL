import { NextResponse } from "next/server";
import { ADMIN_ONLY_DELETE_MESSAGE } from "@/lib/delete-policy";
import { auth } from "@/auth";
import { deleteLectureVideo } from "@/lib/lectures";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Owner rule: uploaded lecture videos stay; only admins delete them.
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: ADMIN_ONLY_DELETE_MESSAGE }, { status: 403 });
  }

  const { id } = await params;
  const removed = await deleteLectureVideo(id);
  if (!removed) return NextResponse.json({ error: "Lecture not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
