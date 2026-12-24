import { auth } from "@/auth";

export async function requireHost() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "HOST") return null;
  return { userId: session.user.id, name: session.user.name ?? "" };
}
