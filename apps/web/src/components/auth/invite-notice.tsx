import { useInviteLookup } from "@/hooks/use-invite-lookup";
import { cn } from "@/lib/cn";
import { MailIcon, TriangleAlertIcon } from "lucide-react";

const INACTIVE_TEXT = {
  expired: "ist abgelaufen",
  used: "wurde bereits verwendet",
  revoked: "wurde zurückgezogen",
} as const;

/**
 * Banner for auth pages opened from an invite link. Looks up the code to
 * show the org name; falls back to a generic sentence while loading or if
 * the lookup fails.
 */
export function InviteNotice({ code }: { code: string }) {
  const lookup = useInviteLookup(code);
  const invite = lookup.state === "done" ? lookup.invite : null;

  let tone: "info" | "warning" = "info";
  let text: React.ReactNode = "Du wurdest zu einer Organisation eingeladen.";

  if (invite?.status === "valid") {
    text = (
      <>
        {invite.invitedByName ? `${invite.invitedByName} hat dich` : "Du wurdest"}{" "}
        eingeladen, <strong className="font-semibold">{invite.org.name}</strong>{" "}
        beizutreten.
      </>
    );
  } else if (
    invite?.status === "expired" ||
    invite?.status === "used" ||
    invite?.status === "revoked"
  ) {
    tone = "warning";
    text = (
      <>
        Die Einladung zu{" "}
        <strong className="font-semibold">{invite.org.name}</strong>{" "}
        {INACTIVE_TEXT[invite.status]}. Bitte die Person, die dich eingeladen
        hat, um eine neue Einladung.
      </>
    );
  } else if (invite?.status === "not_found") {
    tone = "warning";
    text =
      "Diese Einladung wurde nicht gefunden. Prüfe den Link oder bitte um eine neue Einladung.";
  }

  const Icon = tone === "warning" ? TriangleAlertIcon : MailIcon;

  return (
    <div
      role="status"
      aria-busy={lookup.state === "loading" || undefined}
      className={cn(
        "flex gap-3 rounded-lg border p-3 text-sm",
        tone === "info"
          ? "border-highlight/60 bg-primary/5 text-foreground"
          : "border-destructive/40 bg-destructive/5 text-foreground"
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "info" ? "text-foreground" : "text-destructive"
        )}
        aria-hidden="true"
      />
      <p>{text}</p>
    </div>
  );
}
