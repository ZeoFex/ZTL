import { subjectKey } from "@/lib/lectures";
import { tutorSubjectKeys } from "@/lib/open-requests";
import { prisma } from "@/lib/prisma";

const tutorSelect = {
  id: true,
  name: true,
  firstName: true,
  lastName: true,
  email: true,
  timeZone: true,
} as const;

async function approvedTutors() {
  return prisma.user.findMany({
    where: { role: "TUTOR", tutorProfile: { verificationStatus: "APPROVED" } },
    select: { ...tutorSelect, tutorProfile: { select: { subjects: true } } },
  });
}

/** Approved tutors who teach this subject (profile subjects or lecture subjects). */
export async function tutorsForSubject(subject: string) {
  const key = subjectKey(subject);
  if (!key) return [];
  const [tutors, lectureRows] = await Promise.all([
    approvedTutors(),
    prisma.lectureSubject.findMany({ where: { nameKey: key }, select: { tutorId: true } }),
  ]);
  const byLecture = new Set(lectureRows.map((row) => row.tutorId));
  return tutors
    .filter(
      (tutor) =>
        byLecture.has(tutor.id) || (tutor.tutorProfile?.subjects ?? []).some((name) => subjectKey(name) === key)
    )
    .map((tutor) => ({
      id: tutor.id,
      name: tutor.name,
      firstName: tutor.firstName,
      lastName: tutor.lastName,
      email: tutor.email,
      timeZone: tutor.timeZone,
    }));
}

/** Subject keys one tutor teaches. */
export async function subjectKeysForTutor(tutorId: string) {
  const [profile, lectureRows] = await Promise.all([
    prisma.tutorProfile.findUnique({ where: { userId: tutorId }, select: { subjects: true, verificationStatus: true } }),
    prisma.lectureSubject.findMany({ where: { tutorId }, select: { nameKey: true } }),
  ]);
  if (profile?.verificationStatus !== "APPROVED") return new Set<string>();
  return tutorSubjectKeys(profile.subjects, lectureRows.map((row) => row.nameKey), subjectKey);
}

/** Subjects students can ask for: those at least one approved tutor teaches. */
export async function subjectsOnOffer() {
  const tutors = await approvedTutors();
  const ids = tutors.map((tutor) => tutor.id);
  const lectureRows = await prisma.lectureSubject.findMany({
    where: { tutorId: { in: ids } },
    select: { name: true },
  });
  const byKey = new Map<string, string>();
  for (const name of [...tutors.flatMap((tutor) => tutor.tutorProfile?.subjects ?? []), ...lectureRows.map((row) => row.name)]) {
    const key = subjectKey(name);
    if (key && !byKey.has(key)) byKey.set(key, name.trim());
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}
