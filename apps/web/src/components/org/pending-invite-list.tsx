import { OrgLogo } from "@/components/org/logo";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { useOrg } from "@/context/org";
import { useAcceptInvite } from "@/hooks/use-accept-invite";
import { declineInvite, errorMessage, type PendingInvite } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatInviteDate, ROLE_LABELS } from "@/lib/invite-format";
import { useState } from "react";
import { toast } from "sonner";

type Busy = { code: string; action: "accept" | "decline" } | null;

/**
 * Pending invites with "Beitreten" / "Ablehnen" (declining asks for an inline
 * confirmation). Accepting switches to the org and navigates to `/`.
 */
export function PendingInviteList({
  invites,
  className,
}: {
  invites: PendingInvite[];
  className?: string;
}) {
  const { refreshPendingInvites } = useOrg();
  const acceptInvite = useAcceptInvite();
  const [busy, setBusy] = useState<Busy>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const setError = (code: string, message: string | null) =>
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[code] = message;
      else delete next[code];
      return next;
    });

  const handleAccept = async (invite: PendingInvite) => {
    if (busy) return;
    setError(invite.code, null);
    setConfirming(null);
    setBusy({ code: invite.code, action: "accept" });
    try {
      await acceptInvite(invite.code, invite.org.name);
      // Navigates away; keep the spinner.
    } catch (err) {
      setError(
        invite.code,
        errorMessage(err, "Die Einladung konnte nicht angenommen werden.")
      );
      setBusy(null);
    }
  };

  const handleDecline = async (invite: PendingInvite) => {
    if (busy) return;
    setError(invite.code, null);
    setBusy({ code: invite.code, action: "decline" });
    try {
      await declineInvite(invite.code);
      await refreshPendingInvites();
      toast(`Einladung zu „${invite.org.name}“ abgelehnt.`);
    } catch (err) {
      setError(
        invite.code,
        errorMessage(err, "Die Einladung konnte nicht abgelehnt werden.")
      );
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  };

  return (
    <ul className={cn("space-y-3", className)} aria-label="Offene Einladungen">
      {invites.map((invite) => {
        const isBusy = busy?.code === invite.code;
        const isConfirming = confirming === invite.code;
        const error = errors[invite.code];
        return (
          <li
            key={invite.code}
            className="space-y-4 rounded-lg border bg-card p-4"
          >
            <div className="flex items-start gap-3">
              <OrgLogo
                name={invite.org.name}
                logoUrl={invite.org.logoUrl}
                className="size-10 text-sm"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-medium break-words text-foreground">
                  {invite.org.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {invite.invitedByName
                    ? `Eingeladen von ${invite.invitedByName}`
                    : "Du wurdest eingeladen"}{" "}
                  · als {ROLE_LABELS[invite.role]}
                </p>
                <p className="text-xs text-muted-foreground">
                  Gültig bis {formatInviteDate(invite.expiresAt)}
                </p>
              </div>
            </div>

            {isConfirming ? (
              <div className="space-y-3">
                <p className="text-sm text-foreground">
                  Einladung wirklich ablehnen? Du kannst danach nur mit einer
                  neuen Einladung beitreten.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline-destructive"
                    size="sm"
                    onClick={() => handleDecline(invite)}
                    loading={isBusy && busy?.action === "decline"}
                    loadingText="Wird abgelehnt…"
                    disabled={!!busy}
                  >
                    Ja, ablehnen
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirming(null)}
                    disabled={!!busy}
                    autoFocus
                  >
                    Abbrechen
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="min-w-28"
                  onClick={() => handleAccept(invite)}
                  loading={isBusy && busy?.action === "accept"}
                  loadingText="Tritt bei…"
                  disabled={!!busy}
                >
                  Beitreten
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setError(invite.code, null);
                    setConfirming(invite.code);
                  }}
                  disabled={!!busy}
                >
                  Ablehnen
                </Button>
              </div>
            )}

            {error && <FieldError>{error}</FieldError>}
          </li>
        );
      })}
    </ul>
  );
}
