import { Check } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { BRAND_FULL_NAME } from "@/lib/brand";

interface AuthBrandPanelProps {
  headline?: string;
  highlightWord?: string;
  /** Short lines under the headline: what this kind of account gets. */
  points?: string[];
}

export function AuthBrandPanel({
  headline = "Learn and teach in live classes",
  highlightWord = "live classes",
  points = [],
}: AuthBrandPanelProps) {
  const parts = headline.split(highlightWord);

  return (
    <aside className="auth-brand-panel relative hidden w-full max-w-[50%] flex-col overflow-hidden lg:flex">
      <div className="auth-brand-waves pointer-events-none absolute inset-0" aria-hidden />

      <div className="relative z-10 flex flex-1 flex-col p-10 xl:p-12">
        <Logo href="/" size="lg" className="w-fit" onLight />

        <div className="flex flex-1 flex-col justify-center">
          <h2 className="max-w-md text-4xl font-bold leading-tight tracking-tight text-[#0B4F8A] xl:text-[2.75rem]">
            {parts[0]}
            <span className="relative inline-block whitespace-nowrap text-[#0071E3]">
              {highlightWord}
              <svg
                className="pointer-events-none absolute -bottom-2 left-0 h-3 w-full text-[#0071E3]/30"
                viewBox="0 0 200 12"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden
              >
                <path d="M2 9 C 50 2, 150 2, 198 7" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
            {parts[1] ?? ""}
          </h2>
          {points.length > 0 ? (
            <ul className="mt-8 max-w-md space-y-3">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-[15px] leading-snug text-[#0B4F8A]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0071E3] text-white">
                    <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <p className="text-xs tracking-wide text-[#0B4F8A]/60">
          {BRAND_FULL_NAME.toUpperCase()}
        </p>
      </div>
    </aside>
  );
}
