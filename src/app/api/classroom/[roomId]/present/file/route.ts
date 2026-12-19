import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { readActivity } from "@/lib/class-activity-store";
import { resolveClassroomActor } from "@/lib/classroom-connection";
import { presentKind } from "@/lib/class-present";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const CONTENT_TYPE = { pdf: "application/pdf", image: "image/*" } as const;

/**
 * The file being presented. Students can only open the file the tutor is showing
 * right now; the tutor can open any of their own presentable files.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const resolved = await resolveClassroomActor(roomId, request);
  if ("error" in resolved) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }
  const { actor } = resolved;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return NextResponse.json({ error: "Missing file" }, { status: 400 });

  if (actor.role !== "tutor") {
    const live = await readActivity(roomId);
    if (live.state.present?.materialId !== id) {
      return NextResponse.json({ error: "That file is not being presented" }, { status: 403 });
    }
  }
  const material = await prisma.studyMaterial.findFirst({
    where: { id, tutorId: actor.session.tutorId },
    select: { fileUrl: true, fileName: true, mimeType: true },
  });
  const kind = material ? presentKind(material) : null;
  if (!material || !kind) return NextResponse.json({ error: "File not found" }, { status: 404 });

  if (material.fileUrl.startsWith("/uploads/")) {
    // Files kept on the server's own disk (local and non-Vercel setups).
    const root = path.join(process.cwd(), "public", "uploads");
    const file = path.join(process.cwd(), "public", path.normalize(material.fileUrl));
    if (!file.startsWith(root + path.sep)) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    const body = await readFile(file).catch(() => null);
    if (!body) return NextResponse.json({ error: "File not found" }, { status: 404 });
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": material.mimeType?.split(";")[0].trim() || CONTENT_TYPE[kind],
        "Cache-Control": "private, max-age=300",
      },
    });
  }
  let source: URL;
  try {
    source = new URL(material.fileUrl);
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
  if (source.protocol !== "https:" || source.hostname !== "res.cloudinary.com") {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
  // Same-origin copy, so the PDF reader in the class page can open it.
  const upstream = await fetch(source, { cache: "no-store" });
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: "Could not open this file" }, { status: 502 });
  }
  const type = material.mimeType?.split(";")[0].trim() || upstream.headers.get("content-type") || CONTENT_TYPE[kind];
  const headers = new Headers({ "Content-Type": type, "Cache-Control": "private, max-age=300" });
  const length = upstream.headers.get("content-length");
  if (length) headers.set("Content-Length", length);
  return new Response(upstream.body, { headers });
}
