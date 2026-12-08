import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OrgLogo } from "@/components/org/logo";
import { useOrg } from "@/context/org";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  CheckIcon,
  ChevronsUpDownIcon,
  MailIcon,
  PlusIcon,
  TicketIcon,
} from "lucide-react";
import { toast } from "sonner";

export const OrgSwitcher = () => {
  const { orgs, currentOrg, switchOrg, pendingInvites } = useOrg();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (!currentOrg) return null;

  const pendingCount = pendingInvites.length;

  const handleSwitch = async (orgId: string) => {
    if (orgId === currentOrg.orgId) return;
    try {
      await switchOrg(orgId);
    } catch {
      toast.error("Die Organisation konnte nicht geöffnet werden.");
      return;
    }
    if (pathname.startsWith("/einsatz/")) {
      navigate({ to: "/" });
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex max-w-full min-w-0 items-center gap-2 hover:text-foreground transition-colors outline-hidden cursor-pointer focus-visible:ring-[3px] focus-visible:ring-ring/50 rounded-sm"
        aria-label={
          pendingCount > 0
            ? `${currentOrg.name} – Organisation wechseln, ${pendingCount} offene ${pendingCount === 1 ? "Einladung" : "Einladungen"}`
            : `${currentOrg.name} – Organisation wechseln`
        }
      >
        <span className="relative shrink-0">
          <OrgLogo
            name={currentOrg.name}
            logoUrl={currentOrg.logoUrl}
            size="sm"
          />
          {pendingCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 size-2 rounded-full bg-primary ring-2 ring-background"
            />
          )}
        </span>
        <span className="truncate">{currentOrg.name}</span>
        <ChevronsUpDownIcon className="size-3.5 shrink-0" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        {orgs.map((org) => (
          <DropdownMenuItem
            key={org.orgId}
            onClick={() => handleSwitch(org.orgId)}
            className="gap-2"
          >
            <OrgLogo name={org.name} logoUrl={org.logoUrl} size="sm" />
            <span className="truncate">{org.name}</span>
            {org.orgId === currentOrg.orgId && (
              <CheckIcon className="ml-auto size-4" />
            )}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {pendingCount > 0 ? (
          <DropdownMenuItem asChild>
            <Link to="/einladungen">
              <MailIcon className="size-4" />
              Einladungen
              <span className="ml-auto rounded-full bg-primary px-1.5 py-0.5 text-xs leading-none font-semibold text-primary-foreground tabular-nums">
                {pendingCount}
              </span>
            </Link>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem asChild>
            <Link to="/einladungen">
              <TicketIcon className="size-4" />
              Einladung einlösen
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link to="/neue-organisation">
            <PlusIcon className="size-4" />
            Neue Organisation
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
