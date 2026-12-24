import Link from "next/link";
import { useId } from "react";
import { ZTL_MARK } from "@/components/brand/ztl-mark";
import { BRAND_FULL_NAME, BRAND_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

type LogoSize = "sm" | "md" | "lg" | "xl";
type LogoVariant = "full" | "mark" | "wordmark" | "stacked";

interface LogoProps {
  href?: string | null;
  size?: LogoSize;
  variant?: LogoVariant;
  inverted?: boolean;
  /** Always draw the dark logo: for panels that stay light in dark mode (sign-in pages). */
  onLight?: boolean;
  className?: string;
  markClassName?: string;
  priority?: boolean;
}

const sizeConfig = {
  sm: { mark: "h-10 w-10", word: "text-lg", gap: "gap-2" },
  md: { mark: "h-11 w-11", word: "text-xl", gap: "gap-2.5" },
  lg: { mark: "h-14 w-14", word: "text-2xl", gap: "gap-3" },
  xl: { mark: "h-16 w-16", word: "text-3xl", gap: "gap-3.5" },
} as const;

/**
 * ZTL mark (owner's pick 2026-12-23, "C3 with a cut-out Z"): a graduation
 * cap with a Z cut out of its top, a blue tassel, and two blue sound waves
 * for a live class. Shapes are shared with the app icons in brand/ztl-mark.
 */
export function ZtlMarkSvg({
  className,
  inverted = false,
  onLight = false,
  title,
}: {
  className?: string;
  inverted?: boolean;
  onLight?: boolean;
  title?: string;
}) {
  // Dark cap on light pages, white cap in dark mode (owner asked 2026-12-23).
  const ink = inverted ? "#F1F5F9" : "currentColor";
  const maskId = useId().replace(/:/g, "");
  return (
    <svg
      viewBox={ZTL_MARK.viewBox}
      className={cn(!inverted && (onLight ? "text-[#161616]" : "text-[#161616] dark:text-white"), className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        {/* The Z is cut out, so it shows whatever is behind the logo. */}
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="68">
          <rect width="64" height="68" fill="white" />
          <path
            d={ZTL_MARK.z}
            fill="none"
            stroke="black"
            strokeWidth={ZTL_MARK.zWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`} fill={ink}>
        <path d={ZTL_MARK.board} />
        <path d={ZTL_MARK.crown} />
      </g>
      <path d={ZTL_MARK.cord} stroke={ZTL_MARK.blue} strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <circle {...ZTL_MARK.tassel} fill={ZTL_MARK.blue} />
      <path d={ZTL_MARK.wave1} fill="none" stroke={ZTL_MARK.blue} strokeWidth="4" strokeLinecap="round" />
      <path
        d={ZTL_MARK.wave2}
        fill="none"
        stroke={ZTL_MARK.blue}
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}

function LogoMark({
  size,
  className,
  inverted = false,
  onLight = false,
}: {
  size: LogoSize;
  className?: string;
  inverted?: boolean;
  onLight?: boolean;
}) {
  return (
    <ZtlMarkSvg
      className={cn("ztl-logo-mark shrink-0", sizeConfig[size].mark, className)}
      inverted={inverted}
      onLight={onLight}
    />
  );
}

function LogoWordmark({
  size,
  stacked = false,
  inverted = false,
  onLight = false,
}: {
  size: LogoSize;
  stacked?: boolean;
  inverted?: boolean;
  onLight?: boolean;
}) {
  const config = sizeConfig[size];

  return (
    <span
      className={cn(
        "min-w-0",
        stacked ? "flex flex-col items-start" : "flex flex-col justify-center"
      )}
    >
      <span
        className={cn(
          "font-extrabold leading-none tracking-tight",
          inverted
            ? "text-white"
            : onLight
              ? "text-slate-900"
              : "text-slate-900 dark:text-slate-50",
          config.word
        )}
      >
        {BRAND_NAME}
      </span>
    </span>
  );
}

export function Logo({
  href = "/",
  size = "md",
  variant = "full",
  inverted = false,
  onLight = false,
  className,
  markClassName,
}: LogoProps) {
  const label = `${BRAND_NAME} — ${BRAND_FULL_NAME}`;

  const config = sizeConfig[size];
  const content =
    variant === "wordmark" ? (
      <LogoWordmark size={size} inverted={inverted} onLight={onLight} />
    ) : variant === "mark" ? (
      <LogoMark size={size} className={markClassName} inverted={inverted} onLight={onLight} />
    ) : (
      <span className={cn("inline-flex items-center", config.gap)}>
        <LogoMark size={size} className={markClassName} inverted={inverted} onLight={onLight} />
        <LogoWordmark size={size} inverted={inverted} onLight={onLight} stacked={variant === "stacked"} />
      </span>
    );

  const classes = cn(
    "ztl-logo inline-flex items-center transition-opacity hover:opacity-90",
    className
  );

  if (href === null) {
    return (
      <span className={classes} aria-label={label}>
        {content}
      </span>
    );
  }

  return (
    <Link href={href} className={classes} aria-label={label}>
      {content}
    </Link>
  );
}

/** Large decorative mark for auth / marketing surfaces. */
export function LogoHero({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative mx-auto flex w-full max-w-md flex-col items-center justify-center py-4",
        className
      )}
    >
      <div className="relative">
        <div
          className="absolute -inset-8 rounded-[2.5rem] bg-[radial-gradient(circle_at_center,rgba(0,174,239,0.18),transparent_70%)]"
          aria-hidden
        />
        <ZtlMarkSvg className="relative h-36 w-36 sm:h-44 sm:w-44" title={BRAND_NAME} />
      </div>

      <div className="relative mt-6 text-center">
        <p className="text-sm font-medium tracking-[0.12em] text-[#0B4F8A]/70 uppercase">
          {BRAND_FULL_NAME}
        </p>
      </div>
    </div>
  );
}
