import { Header } from "@/components/layout/header";
import { Main } from "@/components/layout/main";
import { MAIN_TABS } from "@/components/layout/main-tabs";
import { OrgLogo } from "@/components/org/logo";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { UserAvatar } from "@/components/user/avatar";
import { useAuth } from "@/context/auth";
import { useOrg } from "@/context/org";
import { cn } from "@/lib/cn";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import {
  BuildingIcon,
  DatabaseIcon,
  SirenIcon,
  SlidersHorizontalIcon,
  UserIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

type NavTarget =
  | "/einstellungen/darstellung"
  | "/einstellungen/profil"
  | "/einstellungen/datenbank"
  | "/einstellungen/organisation"
  | "/einstellungen/mitglieder"
  | "/einstellungen/einsaetze";

/**
 * Settings shell: personal settings (profile, display) and settings of the
 * current organization, each with its own sub-page.
 */
export function SettingsLayout() {
  const { user } = useAuth();
  const { currentOrg } = useOrg();

  return (
    <>
      <Header tabs={MAIN_TABS} />
      <Main className="flex flex-col overflow-y-auto md:flex-row md:overflow-hidden">
        <nav
          aria-label="Einstellungen"
          className="flex shrink-0 flex-col gap-6 border-b px-4 py-6 sm:px-8 md:w-76 md:overflow-y-auto md:border-r md:border-b-0 md:py-8"
        >
          <NavGroup
            label="Persönlich"
            badge={
              user && (
                <UserAvatar name={user.name} image={user.image} size="xs" />
              )
            }
          >
            <NavItem
              to="/einstellungen/darstellung"
              icon={SlidersHorizontalIcon}
            >
              Darstellung
            </NavItem>
            <NavItem to="/einstellungen/profil" icon={UserIcon}>
              Profil
            </NavItem>
            <NavItem to="/einstellungen/datenbank" icon={DatabaseIcon}>
              Datenbank
            </NavItem>
          </NavGroup>
          {currentOrg && (
            <NavGroup
              label={currentOrg.name}
              badge={
                <OrgLogo
                  name={currentOrg.name}
                  logoUrl={currentOrg.logoUrl}
                  size="sm"
                />
              }
            >
              <NavItem to="/einstellungen/organisation" icon={BuildingIcon}>
                Organisation
              </NavItem>
              <NavItem
                to="/einstellungen/mitglieder"
                icon={UsersIcon}
                alsoActiveOn="/einstellungen/einladen"
              >
                Nutzer
              </NavItem>
              <NavItem to="/einstellungen/einsaetze" icon={SirenIcon}>
                Einsätze
              </NavItem>
            </NavGroup>
          )}
        </nav>
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 md:overflow-y-auto md:py-8">
          <div className="pb-16">
            <Outlet />
          </div>
        </div>
      </Main>
    </>
  );
}

function NavGroup({
  label,
  badge,
  children,
}: {
  label: string;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex min-w-0 items-center gap-2 px-3 pb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {badge}
        <span className="truncate">{label}</span>
      </div>
      <ul className="flex flex-wrap gap-1 md:flex-col">{children}</ul>
    </div>
  );
}

function NavItem({
  to,
  icon: Icon,
  alsoActiveOn,
  children,
}: {
  to: NavTarget;
  icon: LucideIcon;
  alsoActiveOn?: string;
  children: ReactNode;
}) {
  const pathname = useLocation({ select: (l) => l.pathname });
  const forceActive = !!alsoActiveOn && pathname.startsWith(alsoActiveOn);

  return (
    <li>
      <Link
        to={to}
        data-status={forceActive ? "active" : undefined}
        className={cn(
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-foreground/4 hover:text-foreground",
          "data-[status=active]:bg-foreground/6 data-[status=active]:text-foreground"
        )}
      >
        <Icon className="size-4 opacity-60" aria-hidden="true" />
        {children}
      </Link>
    </li>
  );
}

/** Page title + intro for a settings sub-page. */
export function SettingsPageHeader({
  title,
  description,
}: {
  title: string;
  description?: ReactNode;
}) {
  return (
    <div className="mb-6 space-y-1">
      <h1 className="text-2xl text-foreground">{title}</h1>
      {description && (
        <p className="text-sm text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

/** One card on a settings page. */
export function SettingsSection({
  id,
  title,
  description,
  action,
  footer,
  destructive,
  className,
  contentClassName,
  children,
}: {
  id?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
  destructive?: boolean;
  className?: string;
  contentClassName?: string;
  children?: ReactNode;
}) {
  return (
    <Card
      id={id}
      className={cn(
        "w-full scroll-mt-8",
        destructive && "border-destructive/40",
        className
      )}
    >
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      {children && (
        <CardContent className={contentClassName}>
          {children}
        </CardContent>
      )}
      {footer && (
        <CardFooter
          className={cn(
            "flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between"
          )}
        >
          {footer}
        </CardFooter>
      )}
    </Card>
  );
}
