import type { LandingCms } from "@/lib/cms-types";
import { BRAND_NAME } from "@/lib/brand";
import { faqs, pricingPlans, testimonials } from "@/lib/mock-data";
import { siteImages } from "@/lib/site-images";

export function defaultLandingCms(): LandingCms {
  return {
    hero: {
      scene: "classroom",
      autoplayMs: 6500,
      slides: [
        {
          eyebrow: `${BRAND_NAME} online tutoring`,
          title: "Live lessons with tutors you can trust",
          description: `Find a tutor, book a time and meet in a ${BRAND_NAME} classroom with video, a shared board and your lesson notes.`,
          imageSrc: "/images/hero-studio.png",
          imageAlt: "Studio desk with a curved monitor, keyboard, and headphones",
        },
        {
          eyebrow: "Your lessons, kept",
          title: "Every lesson stays on record",
          description:
            "Notes, files and recordings stay with each lesson, so you can look back before a test.",
          imageSrc: siteImages.classroom.src,
          imageAlt: siteImages.classroom.alt,
        },
        {
          eyebrow: "Plan your week",
          title: "Book around your timetable",
          description:
            "Tutors open the times they can teach. You pick one that suits you.",
          imageSrc: siteImages.schedule.src,
          imageAlt: siteImages.schedule.alt,
        },
      ],
      primaryCta: "Create student account",
      primaryCtaHref: "/signup/student",
      secondaryCta: "Apply as a tutor",
      secondaryCtaHref: "/signup/tutor",
      cardTitle: "Your week",
      cardItems: [
        { subject: "WASSCE Core Maths", time: "Tomorrow, 4:00 PM", tutor: "1-on-1 lesson" },
        { subject: "BECE Integrated Science", time: "Sat, 10:00 AM", tutor: "Group class" },
      ],
      cardFootnote: "Your real timetable shows after you sign in.",
    },
    stats: {
      tutors: 2840,
      students: 12500,
      liveSessions: 342,
      successRate: 96,
    },
    showcase: {
      title: "Built for weekly lessons",
      description: `A week on ${BRAND_NAME}: live lessons, shared notes and one calendar.`,
      panels: [
        {
          title: "Shared classroom",
          description: "Video, chat, and whiteboard in one browser tab.",
          imageSrc: siteImages.classroom.src,
          imageAlt: siteImages.classroom.alt,
        },
        {
          title: "Session materials",
          description: "Notes and files stay linked to each lesson.",
          imageSrc: siteImages.study.src,
          imageAlt: siteImages.study.alt,
        },
        {
          title: "Clear scheduling",
          description: "Tutors open times on a calendar and students book one.",
          imageSrc: siteImages.schedule.src,
          imageAlt: siteImages.schedule.alt,
        },
      ],
    },
    features: {
      heading: {
        title: "What you get",
        description:
          "Made for students who meet the same tutor each week.",
      },
      imageSrc: siteImages.classroom.src,
      imageAlt: siteImages.classroom.alt,
      items: [
        {
          icon: "Video",
          title: "Live video sessions",
          description: "Meet in your browser with video, sound and a shared board. There is nothing to install.",
        },
        {
          icon: "UserCheck",
          title: "Tutor verification",
          description: "An admin checks each tutor's documents and recommendation before their profile goes live.",
        },
        {
          icon: "Calendar",
          title: "Scheduling",
          description: "Students book from the times a tutor has opened.",
        },
        {
          icon: "PenLine",
          title: "Session notes",
          description: "Recordings and files are kept with each lesson.",
        },
        {
          icon: "CreditCard",
          title: "Payments",
          description:
            "Students pay per lesson with mobile money or card. Tutors are paid after the class is held.",
        },
        {
          icon: "Shield",
          title: "Account security",
          description: "Passwords are never stored in plain text, and sign-in and payments use encrypted connections.",
        },
      ],
      videoUrl: "",
      videoTitle: "How to use the platform",
      videoPosterSrc: siteImages.classroom.src,
    },
    howItWorks: {
      heading: {
        title: "How it works",
        description: "Three steps from finding a tutor to your first lesson.",
      },
      steps: [
        {
          step: 1,
          title: "Find a tutor",
          description: "Browse verified profiles by subject, rate, and reviews.",
          imageSrc: siteImages.steps.browse.src,
          imageAlt: siteImages.steps.browse.alt,
        },
        {
          step: 2,
          title: "Book a time",
          description: "Pick one of the tutor's open times and book it.",
          imageSrc: siteImages.steps.book.src,
          imageAlt: siteImages.steps.book.alt,
        },
        {
          step: 3,
          title: "Join the classroom",
          description: "Open the classroom link in your browser. Video, chat and the board are already there.",
          imageSrc: siteImages.steps.join.src,
          imageAlt: siteImages.steps.join.alt,
        },
      ],
    },
    featuredTutors: {
      title: "Tutors on ZTL",
      description:
        "Verified tutors who are taking bookings.",
    },
    testimonials: {
      heading: {
        title: "What students and parents say",
        description: "Reviews left after real lessons.",
      },
      items: testimonials.map((t) => ({
        ...t,
        content: t.content.replace(/Zeolive/g, BRAND_NAME),
      })),
    },
    pricing: {
      heading: {
        title: "Simple pricing",
        description: "Pay per lesson. Each tutor sets their own price.",
      },
      plans: pricingPlans.map((p) => ({
        ...p,
        description: p.description.replace(/Zeolive/g, BRAND_NAME),
      })),
    },
    faq: {
      heading: {
        title: "Common questions",
        description: "Booking, payments, recordings and cancelling.",
      },
      items: faqs.map((f) => ({
        ...f,
        answer: f.answer.replace(/Zeolive/g, BRAND_NAME),
      })),
    },
  };
}
