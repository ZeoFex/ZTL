import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { LandingImage } from "@/components/shared/landing-image";
import { tutorPhotos } from "@/lib/site-images";
import { cn, formatCurrency } from "@/lib/utils";
import type { Tutor } from "@/types";

/** Real ratings only. A tutor with no reviews yet is shown as new. */
function ratingLabel(tutor: Pick<Tutor, "rating" | "reviewCount">) {
  if (!tutor.reviewCount) return "New tutor · no reviews yet";
  const rating = Number.isFinite(tutor.rating) ? tutor.rating.toFixed(1) : "0.0";
  return `★ ${rating} · ${tutor.reviewCount} ${tutor.reviewCount === 1 ? "review" : "reviews"}`;
}

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

interface TutorCardProps {
  tutor: Tutor;
  showBook?: boolean;
  /** Photo header layout for marketing pages */
  variant?: "compact" | "photo";
  className?: string;
}

export function TutorCard({
  tutor,
  showBook = true,
  variant = "compact",
  className,
}: TutorCardProps) {
  const photo = tutorPhotos[tutor.id] ?? (tutor.avatar ? { src: tutor.avatar, alt: tutor.name } : null);

  if (variant === "photo" && photo) {
    return (
      <Card className={cn("student-card overflow-hidden border-0 shadow-none transition-shadow duration-500 group-hover:shadow-[0_24px_50px_-28px_rgba(0,102,204,0.45)]", className)}>
        <LandingImage
          src={photo.src}
          alt={photo.alt}
          className="aspect-[4/3] w-full border-b"
          imageClassName="transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
          sizes="(max-width: 640px) 100vw, 280px"
        />
        <CardContent className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium text-foreground">{tutor.name}</h3>
            {tutor.verified && (
              <Badge variant="secondary" className="font-normal">
                Verified
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{tutor.subject}</p>
          <p className="mt-2 text-sm text-muted-foreground">{ratingLabel(tutor)}</p>
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="font-medium tabular-nums">
              {tutor.hourlyRate > 0 ? (
                <>
                  {formatCurrency(tutor.hourlyRate)}
                  <span className="font-normal text-muted-foreground"> / hr</span>
                </>
              ) : (
                <span className="font-normal text-muted-foreground">Price not set</span>
              )}
            </span>
            <span className="text-right text-muted-foreground">
              {tutor.nextOpenHour ?? (tutor.available ? "Open slots" : "No open hours")}
            </span>
          </div>
        </CardContent>
        {showBook && (
          <CardFooter className="border-t px-5 py-3">
            <Button className="student-gradient-btn w-full rounded-xl" size="sm" asChild>
              <Link href="/student/book">Book session</Link>
            </Button>
          </CardFooter>
        )}
      </Card>
    );
  }

  return (
    <Card className={cn("student-card border-0 shadow-none", className)}>
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <Avatar className="h-11 w-11">
            {photo ? (
              <AvatarImage src={photo.src} alt={photo.alt} />
            ) : null}
            <AvatarFallback className="bg-muted text-xs font-medium">
              {initials(tutor.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-medium text-foreground">{tutor.name}</h3>
              {tutor.verified && (
                <Badge variant="secondary" className="font-normal">
                  Verified
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{tutor.subject}</p>
            <p className="mt-2 text-sm text-muted-foreground">{ratingLabel(tutor)}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="font-medium tabular-nums">
            {tutor.hourlyRate > 0 ? (
              <>
                {formatCurrency(tutor.hourlyRate)}
                <span className="font-normal text-muted-foreground"> / hr</span>
              </>
            ) : (
              <span className="font-normal text-muted-foreground">Price not set</span>
            )}
          </span>
          <span className="text-right text-muted-foreground">
            {tutor.nextOpenHour ?? (tutor.available ? "Open slots" : "No open hours")}
          </span>
        </div>
      </CardContent>
      {showBook && (
        <CardFooter className="border-t px-5 py-3">
          <Button className="student-gradient-btn w-full rounded-xl" size="sm" asChild>
            <Link href="/student/book">Book session</Link>
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
