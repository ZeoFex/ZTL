import { FAQ } from "@/components/landing/faq";
import { LandingWeb } from "@/components/landing/landing-web";
import { ForLecturers } from "@/components/landing/for-lecturers";
import { FeaturedTutors } from "@/components/landing/featured-tutors";
import { Features } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Showcase } from "@/components/landing/showcase";
import { Stats } from "@/components/landing/stats";
import { Testimonials } from "@/components/landing/testimonials";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { getLandingCms, getPublicPlatformStats } from "@/lib/cms";
import { ensureTutorRatingsSeeded, listFeaturedTutorsForHomepage } from "@/lib/featured-tutors";
import { listHomepageReviews } from "@/lib/homepage-reviews";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureTutorRatingsSeeded();

  const [cms, liveStats, tutors, reviews] = await Promise.all([
    getLandingCms(),
    getPublicPlatformStats(),
    listFeaturedTutorsForHomepage(8),
    listHomepageReviews(),
  ]);

  const stats = { ...cms.stats, ...liveStats };

  return (
    <div className="relative flex min-h-screen flex-col text-foreground">
      <LandingWeb />
      <div className="relative z-10 flex min-h-screen flex-col">
      <Navbar />
      <main>
        <Hero content={cms.hero} />
        <Stats stats={stats} />
        <Showcase heading={cms.showcase} />
        <Features content={cms.features} />
        <HowItWorks content={cms.howItWorks} />
        <ForLecturers />
        <FeaturedTutors heading={cms.featuredTutors} tutors={tutors} />
        <Testimonials reviews={reviews} />
        <FAQ content={cms.faq} />
      </main>
      <Footer />
      </div>
    </div>
  );
}
