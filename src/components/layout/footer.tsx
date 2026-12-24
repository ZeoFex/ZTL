import { Logo } from "@/components/brand/logo";
import { BRAND_EMAIL, BRAND_FULL_NAME, BRAND_NAME } from "@/lib/brand";

const footerLinks = {
  Product: [
    { label: "Features", href: "/#features" },
    { label: "How it works", href: "/#how-it-works" },
    { label: "Tutors", href: "/#tutors" },
  ],
  Company: [
    { label: "About ZeoFex", href: "https://zeofex.com" },
    { label: "Careers", href: "https://zeofex.com/careers" },
  ],
  Support: [
    { label: "Common questions", href: "/#faq" },
    { label: "Contact us", href: `mailto:${BRAND_EMAIL}` },
  ],
};

export function Footer() {
  return (
    <footer className="border-t border-border bg-muted/40">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-2">
            <Logo href="/" size="md" />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {BRAND_FULL_NAME}. Live online lessons between students and tutors.
            </p>
            <p className="mt-6 text-sm text-muted-foreground">
              {BRAND_EMAIL}
            </p>
          </div>

          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h4 className="text-sm font-medium">{title}</h4>
              <ul className="mt-3 space-y-2">
                {links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="text-sm text-muted-foreground hover:text-foreground"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}

        </div>

        <p
          className="mt-12 border-t pt-8 text-center text-sm text-muted-foreground"
          suppressHydrationWarning
        >
          © {new Date().getFullYear()} {BRAND_NAME}
        </p>
      </div>
    </footer>
  );
}
