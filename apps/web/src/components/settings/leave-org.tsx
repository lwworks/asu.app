import { Button } from "@/components/ui/button";
import { useOrg } from "@/context/org";
import { errorMessage, isApiError, removeMember, type Member } from "@/lib/api";
import { useNavigate } from "@tanstack/react-router";
import { LogOutIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { InlineConfirm } from "./inline-confirm";

export function LeaveOrg({
  orgId,
  orgName,
  selfId,
  members,
}: {
  orgId: string;
  orgName: string;
  selfId: string | undefined;
  /** `null` while loading or on error — the server check still applies. */
  members: Member[] | null;
}) {
  const { refreshOrgs, switchOrg, clearCurrentOrg } = useOrg();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const self = members?.find((m) => m.userId === selfId);
  const adminCount = members?.filter((m) => m.role === "admin").length ?? 0;
  const isSoleAdmin = self?.role === "admin" && adminCount <= 1;
  const isOnlyMember = members?.length === 1 && !!self;

  const blockedReason = !isSoleAdmin
    ? null
    : isOnlyMember
      ? "Du bist der einzige Nutzer. Wenn du die Organisation nicht mehr brauchst, kannst du sie oben löschen."
      : "Du bist der einzige Admin. Ernenne zuerst einen anderen Nutzer zum Admin, um die Organisation verlassen zu können.";

  const leave = async () => {
    if (!selfId) return;
    setLeaving(true);
    setError(null);
    try {
      await removeMember(orgId, selfId);
    } catch (err) {
      setError(
        isApiError(err) && err.code === "last_admin"
          ? "Du bist der letzte Admin. Ernenne zuerst einen anderen Nutzer zum Admin, bevor du die Organisation verlässt."
          : errorMessage(err, "Du konntest die Organisation nicht verlassen.")
      );
      setLeaving(false);
      return;
    }

    toast.success(`Du hast „${orgName}“ verlassen.`);
    const remaining = ((await refreshOrgs()) ?? []).filter(
      (o) => o.orgId !== orgId
    );
    if (remaining.length > 0) {
      await switchOrg(remaining[0].orgId);
      navigate({ to: "/einsaetze" });
    } else {
      // Navigate first so the org gate doesn't redirect elsewhere meanwhile.
      await navigate({ to: "/willkommen" });
      clearCurrentOrg();
    }
  };

  if (confirming) {
    return (
      <InlineConfirm
        className="w-full"
        stacked
        message={
          <>
            Willst du{" "}
            <strong className="font-medium text-foreground">{orgName}</strong>{" "}
            wirklich verlassen? Du verlierst sofort den Zugriff auf alle
            Einsätze und das Personal. Um wieder beizutreten, brauchst du eine
            neue Einladung.
          </>
        }
        error={error}
        confirmLabel="Verlassen"
        loadingText="Wird verlassen…"
        loading={leaving}
        onConfirm={leave}
        onCancel={() => {
          setConfirming(false);
          setError(null);
          // Focus returns once the button is rendered again.
          requestAnimationFrame(() => buttonRef.current?.focus());
        }}
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        {blockedReason ?? "Du kannst die Organisation jederzeit verlassen."}
      </p>
      <Button
        ref={buttonRef}
        type="button"
        variant="outline-destructive"
        className="shrink-0"
        disabled={!selfId || !!blockedReason}
        onClick={() => setConfirming(true)}
      >
        <LogOutIcon />
        Organisation verlassen
      </Button>
    </div>
  );
}
