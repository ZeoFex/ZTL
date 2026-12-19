import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { canRead, syncBuiltInBooks, type LibraryReader } from "@/lib/library";
import { prisma } from "@/lib/prisma";

/** Signed-in student, tutor or admin, with the built-in books in place. */
export async function requireReader(): Promise<{ reader: LibraryReader } | { error: NextResponse }> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return { error: NextResponse.json({ error: "Sign in to read the library" }, { status: 401 }) };
  if (!canRead(session.user.role)) {
    return { error: NextResponse.json({ error: "The library is for students and tutors" }, { status: 403 }) };
  }
  await syncBuiltInBooks();
  const user = await prisma.user.findUnique({
    where: { id },
    select: { email: true, name: true, firstName: true, lastName: true },
  });
  const name =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.name || session.user.name || "Reader";
  return { reader: { id, role: session.user.role ?? "STUDENT", name, email: user?.email ?? session.user.email ?? "" } };
}

/** Admins see unpublished books too. */
export function visibleWhere(reader: LibraryReader) {
  return reader.role === "ADMIN" ? {} : { published: true };
}
