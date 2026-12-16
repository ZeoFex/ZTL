import { prisma } from "@/lib/prisma";
import { displayUserName } from "@/lib/portal-data";
import { refreshTutorRating } from "@/lib/record-attendance";
import type { Tutor } from "@/types";

function tutorAvatar(user: { id: string; image: string | null }) {
  if (user.image) return user.image;
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.id)}`;
}

export async function listFeaturedTutorsForHomepage(limit = 8): Promise<Tutor[]> {
  try {
    return await fetchFeaturedTutors(limit);
  } catch {
    return [];
  }
}

async function fetchFeaturedTutors(limit: number): Promise<Tutor[]> {
  let tutors = await prisma.user.findMany({
    where: {
      role: "TUTOR",
      tutorProfile: {
        verificationStatus: "APPROVED",
        verified: true,
        rating: { gte: 4.5 },
        reviewCount: { gte: 15 },
      },
    },
    include: { tutorProfile: true },
    orderBy: [
      { tutorProfile: { featuredOnHomepage: "desc" } },
      { tutorProfile: { reviewCount: "desc" } },
      { tutorProfile: { rating: "desc" } },
    ],
    take: limit,
  });

  if (tutors.length < 4) {
    tutors = await prisma.user.findMany({
      where: {
        role: "TUTOR",
        tutorProfile: { verificationStatus: "APPROVED", verified: true },
      },
      include: { tutorProfile: true },
      orderBy: [
        { tutorProfile: { reviewCount: "desc" } },
        { tutorProfile: { rating: "desc" } },
      ],
      take: limit,
    });
  }

  return tutors.map((user) => {
    const profile = user.tutorProfile!;
    const subjects = profile.subjects.length > 0 ? profile.subjects : ["General"];
    return {
      id: user.id,
      name: displayUserName(user),
      email: user.email,
      avatar: tutorAvatar(user),
      subject: subjects[0]!,
      subjects,
      rating: profile.rating,
      reviewCount: profile.reviewCount,
      hourlyRate: profile.hourlyRate ?? 0,
      available: true,
      bio: profile.bio ?? `Verified ${displayUserName(user)} on ZTL.`,
      experience: profile.experience
        ? parseInt(profile.experience, 10) || 0
        : 0,
      verified: true,
    };
  });
}

/**
 * Older versions gave tutors with no reviews an invented rating and review
 * count. Bring any tutor whose stored numbers do not match their real reviews
 * back in line. Runs once per server instance.
 */
export async function ensureTutorRatingsSeeded() {
  const state = globalThis as unknown as { __ztlRatingsSynced?: Promise<void> };
  state.__ztlRatingsSynced ??= syncTutorRatingsWithReviews().catch(() => {
    state.__ztlRatingsSynced = undefined;
  });
  await state.__ztlRatingsSynced;
}

async function syncTutorRatingsWithReviews() {
  const [profiles, counts] = await Promise.all([
    prisma.tutorProfile.findMany({ select: { userId: true, reviewCount: true, rating: true } }),
    prisma.sessionReview.groupBy({ by: ["tutorId"], _count: { _all: true } }),
  ]);
  const real = new Map(counts.map((row) => [row.tutorId, row._count._all]));
  const stale = profiles.filter((profile) => {
    const actual = real.get(profile.userId) ?? 0;
    return profile.reviewCount !== actual || (actual === 0 && profile.rating !== 0);
  });
  for (const profile of stale) {
    await refreshTutorRating(profile.userId);
  }
  if (stale.length > 0) {
    await prisma.tutorProfile.updateMany({
      where: { reviewCount: 0 },
      data: { featuredOnHomepage: false },
    });
  }
}
