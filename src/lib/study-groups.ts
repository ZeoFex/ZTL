import { randomInt } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const MAX_GROUP_MEMBERS = 30;
/** Letters and digits that can't be mixed up when read aloud or typed (no 0/O, 1/I/L). */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateGroupCode() {
  let raw = "";
  for (let index = 0; index < 8; index += 1) {
    raw += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

/** Accept codes typed with spaces, lower case or no dash. */
export function normalizeGroupCode(input: string) {
  const raw = input.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (raw.length !== 8) return null;
  for (const char of raw) {
    if (!CODE_ALPHABET.includes(char)) return null;
  }
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export const createGroupSchema = z.object({
  name: z.string().trim().min(3, "Give your group a name").max(60),
  subject: z.string().trim().max(60).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
});

export const inviteTutorSchema = z.object({
  tutorId: z.string().min(1),
  subject: z.string().trim().min(2, "Say what you want help with").max(60),
  message: z.string().trim().max(1000).optional().nullable(),
  scheduledAt: z.string().datetime(),
  durationMinutes: z.number().int().min(30).max(180).default(60),
});

export async function createGroupWithFreshCode(data: {
  ownerId: string;
  name: string;
  subject?: string | null;
  description?: string | null;
}) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await prisma.studyGroup.create({
        data: {
          ownerId: data.ownerId,
          name: data.name,
          subject: data.subject || null,
          description: data.description || null,
          code: generateGroupCode(),
          members: { create: { userId: data.ownerId } },
        },
      });
    } catch (error) {
      const target = (error as { meta?: { target?: unknown } }).meta?.target;
      const codeClash =
        (error as { code?: string }).code === "P2002" &&
        (Array.isArray(target) ? target.includes("code") : String(target ?? "").includes("code"));
      if (!codeClash) throw error;
    }
  }
  throw new Error("Could not make a group code. Try again.");
}

export async function groupMembership(groupId: string, userId: string) {
  const group = await prisma.studyGroup.findUnique({
    where: { id: groupId },
    select: { id: true, ownerId: true, name: true, subject: true },
  });
  if (!group) return null;
  const member = await prisma.studyGroupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
    select: { id: true },
  });
  return { group, isMember: Boolean(member), isOwner: group.ownerId === userId };
}

export async function isGroupMember(groupId: string, userId: string) {
  const row = await prisma.studyGroupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
    select: { id: true },
  });
  return Boolean(row);
}
