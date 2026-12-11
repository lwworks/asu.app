import { Logo } from "@/components/visuals/logo";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

type AuthLayoutProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Renders "Schritt {current} von {total}" with a small progress bar. */
  step?: { current: number; total: number };
  /** Rendered above the title, e.g. an invite banner or a back link. */
  aside?: ReactNode;
  children: ReactNode;
  /** Small print below the form, e.g. "Noch kein Konto? Registrieren". */
  footer?: ReactNode;
  className?: string;
};

/**
 * Full-page split layout for auth and onboarding: image on the left (lg+),
 * content column on the right. Mobile-first, works down to 320px.
 */
export function AuthLayout({
  title,
  description,
  step,
  aside,
  children,
  footer,
  className,
}: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh bg-background">
      <div className="relative hidden lg:block lg:w-1/2">
        <img
          src="/img/atemschutz-platzhalter.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
      <main className="flex w-full flex-col px-4 py-8 sm:px-8 lg:w-1/2">
        <div className={cn("m-auto w-full max-w-sm space-y-8", className)}>
          <Logo className="h-5 text-foreground" />
          {aside}
          <header className="space-y-2">
            {step && <StepIndicator {...step} />}
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            {description && (
              <p className="text-sm text-muted-foreground">{description}</p>
            )}
          </header>
          <div>{children}</div>
          {footer && (
            <div className="text-sm text-muted-foreground">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}

function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <div className="space-y-2 pb-1">
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-1 flex-1 rounded-full",
              i < current ? "bg-highlight" : "bg-muted"
            )}
          />
        ))}
      </div>
      <p className="text-xs font-medium text-muted-foreground">
        Schritt {current} von {total}
      </p>
    </div>
  );
}
