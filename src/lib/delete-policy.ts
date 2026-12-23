/**
 * Owner rule (2026-12-23): once something is uploaded or used in teaching,
 * tutors and students cannot delete it. Meetings, recordings, messages,
 * conversations, materials, lecture videos and homework can only be removed
 * by ZTL admins.
 */
export const ADMIN_ONLY_DELETE_MESSAGE =
  "Only ZTL admins can delete this. If it needs to be removed, write to support and an admin will look at it.";

export function canDeleteTeachingContent(role: string | null | undefined) {
  return role === "ADMIN";
}
