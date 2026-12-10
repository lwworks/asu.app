import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Logo } from "@/components/visuals/logo";
import { useCurrentTime } from "@/context/current-time";
import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ArrowUpRightIcon, ClockIcon } from "lucide-react";
import { Fragment } from "react/jsx-runtime";
import type { HeaderTab } from "./main-tabs";
import { OrgSwitcher } from "./org-switcher";
import { UiSettingsDrawer } from "./ui-settings-drawer";
import { UserMenu } from "./user-menu";

export const Header = ({
  breadcrumbs,
  tabs,
  center,
  children,
}: {
  breadcrumbs?: { label: string; href: string }[];
  tabs?: HeaderTab[];
  /** Content centered in the header row, e.g. operation alerts. */
  center?: React.ReactNode;
  children?: React.ReactNode;
}) => {
  const { currentTime } = useCurrentTime();

  return (
    <header className="border-b px-8">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 h-16">
        {/* Vertical padding keeps the org invite dot from being clipped. */}
        <Breadcrumb className="-my-2 min-w-0 overflow-hidden py-2">
          <BreadcrumbList className="flex-nowrap">
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/einsaetze">
                  <Logo className="h-4 text-white" />
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0 whitespace-nowrap">
              <OrgSwitcher />
            </BreadcrumbItem>
            {breadcrumbs?.map((breadcrumb, index) => (
              <Fragment key={breadcrumb.href}>
                <BreadcrumbSeparator />
                <BreadcrumbItem
                  className={
                    index === breadcrumbs.length - 1
                      ? "min-w-16"
                      : "shrink-0 whitespace-nowrap"
                  }
                >
                  <BreadcrumbLink asChild>
                    <Link to={breadcrumb.href} className="block truncate">
                      {breadcrumb.label}
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex justify-center">{center}</div>
        <div className="flex items-center justify-end">
          {children}
          <div className="w-44 flex items-center gap-2">
            <ClockIcon className="size-4 text-primary" />
            <div className="text-sm text-foreground">{format(currentTime, "dd.MM.yyyy HH:mm:ss")}</div>
          </div>
          <UiSettingsDrawer />
          <UserMenu />
        </div>
      </div>
      <ul className="flex -mb-px text-sm gap-4">
        {tabs?.map((tab) => (
          <li key={tab.href}>
            {tab.external ? (
              <a
                href={tab.href}
                target="_blank"
                rel="noopener"
                className="flex items-end gap-1 border-b border-transparent hover:text-foreground transition-all pb-3 h-8"
              >
                {tab.label}
                <ArrowUpRightIcon className="size-3.5 mb-0.5" aria-hidden="true" />
              </a>
            ) : (
              <Link
                to={tab.href}
                className="flex items-end border-b border-transparent hover:text-foreground transition-all pb-3 h-8 data-[status=active]:border-primary data-[status=active]:text-foreground"
                activeOptions={{ exact: tab.exact ?? true }}
              >
                {tab.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </header>
  );
};
