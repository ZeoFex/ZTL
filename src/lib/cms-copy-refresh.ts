import { defaultLandingCms } from "./cms-defaults";
import type { LandingCms } from "@/lib/cms-types";

/**
 * Homepage text that was saved in the CMS before the wording rewrite of
 * 2026-12-24. Saved copies of these exact lines are swapped for the new
 * wording when the page loads; anything an admin wrote differently is kept.
 */
const RETIRED_COPY: Array<[string, string]> = [
  ["ZTL — online tutoring", "ZTL online tutoring"],
  ["ZTL — online tutoring for students and tutors", "ZTL online tutoring"],
  [
    "Find a tutor, schedule a session, and meet in a shared classroom — teaching, notes, and a clear record of what you covered.",
    "Find a tutor, book a time and meet in a ZTL classroom with video, a shared board and your lesson notes.",
  ],
  [
    "ZTL helps you find a tutor, schedule a session, and meet in a shared classroom. No clutter — just teaching, notes, and a clear record of what you covered.",
    "Find a tutor, book a time and meet in a ZTL classroom with video, a shared board and your lesson notes.",
  ],
  ["Built for real learning", "Your lessons, kept"],
  ["A classroom that stays with you", "Every lesson stays on record"],
  [
    "Video, chat, and materials in one place so every lesson builds on the last.",
    "Notes, files and recordings stay with each lesson, so you can look back before a test.",
  ],
  ["Book around your schedule", "Book around your timetable"],
  [
    "Tutors publish open slots. Students book when it fits — no back-and-forth.",
    "Tutors open the times they can teach. You pick one that suits you.",
  ],
  ["Sample schedule after sign-in", "Your real timetable shows after you sign in."],
  ["Real schedule after sign-in", "Your real timetable shows after you sign in."],
  ["Built for recurring lessons", "Built for weekly lessons"],
  [
    "A typical week on ZTL: live sessions, shared materials, and a clear calendar.",
    "A week on ZTL: live lessons, shared notes and one calendar.",
  ],
  ["Tutors set availability; students book open slots.", "Tutors open times on a calendar and students book one."],
  ["What the platform includes", "What you get"],
  [
    "Built for recurring lessons between the same student and tutor, not one-off video calls.",
    "Made for students who meet the same tutor each week.",
  ],
  [
    "Meet in the browser with video, audio, and a shared whiteboard.",
    "Meet in your browser with video, sound and a shared board. There is nothing to install.",
  ],
  [
    "We review credentials before a tutor profile goes live.",
    "An admin checks each tutor's documents and recommendation before their profile goes live.",
  ],
  ["Students book from a tutor's published availability.", "Students book from the times a tutor has opened."],
  ["Optional recordings and materials stay tied to each lesson.", "Recordings and files are kept with each lesson."],
  [
    "Students pay per session or on a monthly plan. Tutors see payouts in one place.",
    "Students pay per lesson with mobile money or card. Tutors are paid after the class is held.",
  ],
  [
    "Students pay per lesson with mobile money or card. Tutors are paid after each class.",
    "Students pay per lesson with mobile money or card. Tutors are paid after the class is held.",
  ],
  [
    "Standard encryption for sign-in, payments, and classroom access.",
    "Passwords are never stored in plain text, and sign-in and payments use encrypted connections.",
  ],
  ["From search to session in three steps.", "Three steps from finding a tutor to your first lesson."],
  ["Pick a slot that fits your schedule and confirm the session.", "Pick one of the tutor's open times and book it."],
  [
    "Video, chat, and whiteboard in one place — no extra apps.",
    "Open the classroom link in your browser. Video, chat and the board are already there.",
  ],
  ["Top-rated tutors on the platform", "Tutors on ZTL"],
  ["Verified educators with strong student feedback, ready for new bookings.", "Verified tutors who are taking bookings."],
  ["Feedback from people using the platform each week.", "Reviews left after real lessons."],
  ["Start free. Upgrade when you need more sessions and recordings.", "Pay per lesson. Each tutor sets their own price."],
  ["Policies and features before you book.", "Booking, payments, recordings and cancelling."],
  [
    "Browse our verified tutors, select your preferred time slot from their availability calendar, and confirm your booking. You'll receive a link to join the live classroom before the session starts.",
    "Pick a tutor, choose one of the times they have opened and book it. If none of the times suit you, ask that tutor for another time, or send one request to every tutor of the subject. Your classroom link is in your email and on your Booking sessions page.",
  ],
  [
    "Yes. Every tutor on ZTL undergoes identity verification and credential review. We verify teaching certificates and conduct background checks before approval.",
    "Yes. Every tutor sends an ID, a live photo, their certificates and a recommendation from a lecturer. An admin checks these before the tutor can take bookings.",
  ],
  [
    "Student Plus includes recordings stored for 30 days. Either party can decline recording before a session starts.",
    "Tutors can record a lesson, and students in that class can watch it again on ZTL. Downloading a recording needs approval from ZTL.",
  ],
  [
    "We accept all major credit cards, debit cards, PayPal, and Apple Pay. Payments are processed securely through our encrypted payment gateway.",
    "Mobile money and card, through Paystack. You pay when you book, and the tutor is paid after the class has been held.",
  ],
  [
    "Cancel up to 24 hours before your session for a full refund. Cancellations within 24 hours may incur a 50% fee. No-shows are non-refundable.",
    "You can cancel or move a lesson for free up to 3 hours before it starts. After that, you get 75% of the lesson price back. If the tutor cancels late or does not come, you get all of it back.",
  ],
];

/** Placeholder banner left in the CMS by the editor's "add slide" button. */
const PLACEHOLDER_SLIDE_TITLE = "Headline for this banner";

/** Compare text without case, spaces or punctuation, so "ZTL — online" matches "ZTL  online". */
export function copyKey(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const byKey = new Map(RETIRED_COPY.map(([from, to]) => [copyKey(from), to]));

/** The new wording for a retired line, or the text unchanged. */
export function refreshLine(text: string) {
  return byKey.get(copyKey(text)) ?? text;
}

function refreshValue(value: unknown): unknown {
  if (typeof value === "string") return refreshLine(value);
  if (Array.isArray(value)) return value.map(refreshValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, refreshValue(item)]));
  }
  return value;
}

/** Swap retired homepage lines for the new wording and drop placeholder banners. */
/** Sample lessons the homepage card first shipped with (made-up foreign names). */
const RETIRED_CARD_TUTORS = new Set(["Sarah Chen", "Michael Park"]);

export function refreshRetiredCopy(content: LandingCms): LandingCms {
  const refreshed = refreshValue(content) as LandingCms;
  if (refreshed.hero.cardItems?.some((item) => RETIRED_CARD_TUTORS.has(item.tutor))) {
    refreshed.hero = { ...refreshed.hero, cardItems: defaultLandingCms().hero.cardItems };
  }
  const slides = refreshed.hero.slides.filter(
    (slide) => copyKey(slide.title ?? "") !== copyKey(PLACEHOLDER_SLIDE_TITLE)
  );
  return { ...refreshed, hero: { ...refreshed.hero, slides: slides.length > 0 ? slides : refreshed.hero.slides } };
}
