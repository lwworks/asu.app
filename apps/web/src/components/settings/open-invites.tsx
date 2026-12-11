import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  errorMessage,
  listInvites,
  resendInvite,
  revokeInvite,
  type OpenInvite,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { MailIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { LoadError } from "./load-error";
import {
  ROLE_LABELS,
  formatExpiry,
  isWithinHours,
  useRequest,
} from "./shared";

export function OpenInvites({ orgId }: { orgId: string }) {
  const invites = useRequest(`invites:${orgId}`, () => listInvites(orgId));
  const count = invites.status === "success" ? invites.data.length : null;

  return (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <h3
          id="open-invites-title"
          className="text-base font-semibold text-foreground"
        >
          Offene Einladungen
          {count !== null && count > 0 && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {count}
            </span>
          )}
        </h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Eingeladene Personen erscheinen hier, bis sie beitreten. Jeder Link ist
        7 Tage gültig.
      </p>

      {invites.status === "loading" && (
        <div
          aria-busy="true"
          aria-label="Einladungen werden geladen"
          className="py-3 space-y-2"
        >
          <Skeleton className="h-4 w-52" />
          <Skeleton className="h-3 w-36" />
        </div>
      )}
      {invites.status === "error" && (
        <LoadError
          className="my-3"
          message={invites.error.message}
          onRetry={invites.reload}
        />
      )}
      {invites.status === "success" && invites.data.length === 0 && (
        <div className="my-3 flex items-center gap-3 rounded-md border border-dashed px-4 py-5 text-sm text-muted-foreground">
          <MailIcon className="size-4 shrink-0" />
          <span>Noch keine offenen Einladungen</span>
        </div>
      )}
      {invites.status === "success" && invites.data.length > 0 && (
        <ul className="mt-1 divide-y">
          {invites.data.map((invite) => (
            <InviteRow
              key={invite.id}
              orgId={orgId}
              invite={invite}
              onResent={(fresh) =>
                invites.setData((list) => [
                  fresh,
                  ...list.filter((i) => i.id !== invite.id),
                ])
              }
              onRevoked={() =>
                invites.setData((list) =>
                  list.filter((i) => i.id !== invite.id)
                )
              }
            />
          ))}
        </ul>
      )}
    </>
  );
}

function InviteRow({
  orgId,
  invite,
  onResent,
  onRevoked,
}: {
  orgId: string;
  invite: OpenInvite;
  onResent: (invite: OpenInvite) => void;
  onRevoked: () => void;
}) {
  const [busy, setBusy] = useState<null | "resend" | "revoke">(null);
  const expiresSoon = isWithinHours(invite.expiresAt, 24);

  const resend = async () => {
    setBusy("resend");
    try {
      const fresh = await resendInvite(orgId, invite.id);
      toast.success(`Einladung an ${invite.email} erneut gesendet.`);
      onResent(fresh);
    } catch (err) {
      toast.error(
        errorMessage(err, "Die Einladung konnte nicht erneut gesendet werden.")
      );
      setBusy(null);
    }
  };

  const revoke = async () => {
    setBusy("revoke");
    try {
      await revokeInvite(orgId, invite.id);
      toast.success(`Einladung an ${invite.email} widerrufen.`);
      onRevoked();
    } catch (err) {
      toast.error(
        errorMessage(err, "Die Einladung konnte nicht widerrufen werden.")
      );
      setBusy(null);
    }
  };

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">
            {invite.email}
          </span>
          <Badge variant={invite.role === "admin" ? "outline" : "muted"}>
            {ROLE_LABELS[invite.role]}
          </Badge>
        </div>
        <div className="text-sm text-muted-foreground">
          <span className={cn(expiresSoon && "text-amber-600 dark:text-amber-400")}>
            <time dateTime={invite.expiresAt}>
              {formatExpiry(invite.expiresAt)}
            </time>
          </span>
          {invite.invitedByName && (
            <span className="hidden sm:inline">
              {" "}
              · eingeladen von {invite.invitedByName}
            </span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="flex-1 sm:flex-none"
          onClick={resend}
          loading={busy === "resend"}
          loadingText="Wird gesendet…"
          disabled={busy !== null}
          aria-label={`Einladung an ${invite.email} erneut senden`}
        >
          Erneut senden
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="flex-1 sm:flex-none"
          onClick={revoke}
          loading={busy === "revoke"}
          loadingText="Wird widerrufen…"
          disabled={busy !== null}
          aria-label={`Einladung an ${invite.email} widerrufen`}
        >
          Widerrufen
        </Button>
      </div>
    </li>
  );
}
