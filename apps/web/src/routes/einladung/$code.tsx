import { AuthLayout } from "@/components/auth/auth-layout";
import { InviteCodeForm } from "@/components/org/invite-code-form";
import { OrgLogo } from "@/components/org/logo";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { useAuth } from "@/context/auth";
import { OrgProvider, useOrg } from "@/context/org";
import { useAcceptInvite } from "@/hooks/use-accept-invite";
import { useInviteLookup } from "@/hooks/use-invite-lookup";
import {
  declineInvite,
  errorMessage,
  type InviteLookup,
  type InviteOrg,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import {
  formatInviteDate,
  maskEmail,
  ROLE_LABELS,
} from "@/lib/invite-format";
import { normalizeInviteCode } from "@/lib/post-auth-redirect";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type EinladungSearch = {
  /** Set after sign-in / sign-up: accept the invite right away. */
  annehmen?: boolean;
};

export const Route = createFileRoute({
  validateSearch: (search: Record<string, unknown>): EinladungSearch => {
    const v = search.annehmen;
    return v === 1 || v === "1" || v === true ? { annehmen: true } : {};
  },
  // Public page: works signed out. The OrgProvider is only used once the
  // user is signed in (accepting, "already a member" detection).
  component: () => (
    <OrgProvider>
      <EinladungPage />
    </OrgProvider>
  ),
});

type ValidInvite = Extract<InviteLookup, { status: "valid" }>;
type InactiveInvite = Extract<
  InviteLookup,
  { status: "expired" | "used" | "revoked" }
>;

function EinladungPage() {
  const params = Route.useParams();
  const code = normalizeInviteCode(params.code);
  const lookup = useInviteLookup(code);
  const { user, isLoading: authLoading } = useAuth();
  const { orgs, isLoading: orgsLoading } = useOrg();

  if (!code) return <NotFoundView />;

  if (
    authLoading ||
    (user && orgsLoading) ||
    lookup.state === "loading" ||
    lookup.state === "idle"
  ) {
    return <LoadingView />;
  }

  if (lookup.state === "error") {
    return (
      <AuthLayout
        title="Einladung konnte nicht geladen werden"
        description={lookup.error.message}
      >
        <Button className="w-full" onClick={() => window.location.reload()}>
          Erneut versuchen
        </Button>
      </AuthLayout>
    );
  }

  const invite = lookup.invite;
  if (invite.status === "not_found") return <NotFoundView />;
  if (invite.status !== "valid") {
    return (
      <InactiveView
        invite={invite}
        isMember={orgs.some((o) => o.orgId === invite.org.id)}
      />
    );
  }

  return (
    <ValidView
      code={code}
      invite={invite}
      isMember={orgs.some((o) => o.orgId === invite.org.id)}
    />
  );
}

// ─── Valid invite ─────────────────────────────────────────────────────────

function ValidView({
  code,
  invite,
  isMember,
}: {
  code: string;
  invite: ValidInvite;
  isMember: boolean;
}) {
  const { user, signOut } = useAuth();
  const { annehmen } = Route.useSearch();
  const navigate = useNavigate();
  const acceptInvite = useAcceptInvite();
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Keeps the "wrong account" screen on while signing out (user → null).
  const [switchingFrom, setSwitchingFrom] = useState<string | null>(null);
  const autoAccepted = useRef(false);

  const emailMatches =
    !!user && user.email.trim().toLowerCase() === invite.email.toLowerCase();
  const canAccept = !!user && (emailMatches || isMember);

  const accept = async () => {
    if (accepting) return;
    setError(null);
    setAccepting(true);
    try {
      await acceptInvite(code, invite.org.name);
      // Navigates away; keep the spinner.
    } catch (err) {
      setError(
        errorMessage(err, "Die Einladung konnte nicht angenommen werden.")
      );
      setAccepting(false);
    }
  };

  // Back from sign-in / sign-up with `?annehmen=1`: accept right away.
  useEffect(() => {
    if (annehmen && canAccept && !autoAccepted.current) {
      autoAccepted.current = true;
      void accept();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [annehmen, canAccept]);

  const header = <InviteOrgLogo org={invite.org} />;
  const inviter = invite.invitedByName || "Jemand";
  const roleText = `als ${ROLE_LABELS[invite.role]}`;

  // Signed in with another account
  if ((user && !canAccept) || switchingFrom) {
    const currentEmail = switchingFrom ?? user?.email ?? "";
    const handleSwitchAccount = async () => {
      setSwitchingFrom(currentEmail);
      await signOut();
      await navigate({
        to: "/anmelden",
        search: { einladung: code, email: invite.email },
      });
    };
    return (
      <AuthLayout
        aside={header}
        title="Diese Einladung ist für ein anderes Konto"
        description={
          <>
            Die Einladung zu{" "}
            <strong className="font-semibold text-foreground">
              {invite.org.name}
            </strong>{" "}
            wurde an{" "}
            <strong className="font-semibold text-foreground">
              {maskEmail(invite.email)}
            </strong>{" "}
            gesendet. Du bist als{" "}
            <span className="font-medium break-words text-foreground">
              {currentEmail}
            </span>{" "}
            angemeldet.
          </>
        }
      >
        <div className="space-y-3">
          <Button
            className="w-full"
            onClick={handleSwitchAccount}
            loading={!!switchingFrom}
            loadingText="Wird abgemeldet…"
          >
            Mit anderem Konto anmelden
          </Button>
          <Button variant="outline" className="w-full" asChild>
            <Link to="/einsaetze">Zurück zur App</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  const description = isMember ? (
    "Du bist bereits Nutzer dieser Organisation."
  ) : (
    <>
      <strong className="font-semibold text-foreground">{inviter}</strong> hat
      dich eingeladen, {roleText} beizutreten.
    </>
  );

  // Signed out
  if (!user) {
    const authSearch = { einladung: code, email: invite.email };
    return (
      <AuthLayout aside={header} title={invite.org.name} description={description}>
        <div className="space-y-6">
          <div className="space-y-3">
            <Button className="w-full" asChild>
              <Link to="/registrieren" search={authSearch}>
                Konto erstellen & beitreten
              </Link>
            </Button>
            <Button variant="outline" className="w-full" asChild>
              <Link to="/anmelden" search={authSearch}>
                Anmelden & beitreten
              </Link>
            </Button>
          </div>
          <ValidityNote invite={invite} />
        </div>
      </AuthLayout>
    );
  }

  // Signed in with the invited account (or already a member)
  return (
    <AuthLayout
      aside={header}
      title={invite.org.name}
      description={description}
      footer={
        <p className="break-words">
          Angemeldet als{" "}
          <span className="font-medium text-foreground">{user.email}</span>.
        </p>
      }
    >
      <div className="space-y-6">
        <div className="space-y-3">
          <Button
            className="w-full"
            onClick={accept}
            loading={accepting}
            loadingText={isMember ? "Wird geöffnet…" : "Tritt bei…"}
          >
            {isMember ? `${invite.org.name} öffnen` : "Einladung annehmen"}
          </Button>
          {error && <FieldError>{error}</FieldError>}
          {!isMember && (
            <DeclineButton
              code={code}
              orgName={invite.org.name}
              disabled={accepting}
            />
          )}
        </div>
        {!isMember && <ValidityNote invite={invite} />}
      </div>
    </AuthLayout>
  );
}

function ValidityNote({ invite }: { invite: ValidInvite }) {
  return (
    <p className="text-sm text-muted-foreground">
      Die Einladung gilt für{" "}
      <span className="font-medium break-words text-foreground">
        {invite.email}
      </span>{" "}
      und ist bis {formatInviteDate(invite.expiresAt)} gültig.
    </p>
  );
}

function DeclineButton({
  code,
  orgName,
  disabled,
}: {
  code: string;
  orgName: string;
  disabled: boolean;
}) {
  const { refreshPendingInvites } = useOrg();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const decline = async () => {
    setError(null);
    setLoading(true);
    try {
      await declineInvite(code);
      void refreshPendingInvites();
      toast(`Einladung zu „${orgName}“ abgelehnt.`);
      await navigate({ to: "/einsaetze" });
    } catch (err) {
      setError(
        errorMessage(err, "Die Einladung konnte nicht abgelehnt werden.")
      );
      setLoading(false);
    }
  };

  if (!confirming) {
    return (
      <Button
        variant="ghost"
        className="w-full text-muted-foreground"
        onClick={() => setConfirming(true)}
        disabled={disabled}
      >
        Ablehnen
      </Button>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <p className="text-sm text-foreground">
        Einladung wirklich ablehnen? Du kannst danach nur mit einer neuen
        Einladung beitreten.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline-destructive"
          size="sm"
          onClick={decline}
          loading={loading}
          loadingText="Wird abgelehnt…"
          disabled={disabled}
        >
          Ja, ablehnen
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setConfirming(false)}
          disabled={loading}
          autoFocus
        >
          Abbrechen
        </Button>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}

// ─── Expired / used / revoked ─────────────────────────────────────────────

const INACTIVE_COPY = {
  expired: {
    title: "Einladung abgelaufen",
    text: "ist abgelaufen. Bitte die Person, die dich eingeladen hat, dir eine neue Einladung zu schicken.",
  },
  used: {
    title: "Einladung bereits verwendet",
    text: "wurde bereits angenommen. Jede Einladung kann nur einmal verwendet werden.",
  },
  revoked: {
    title: "Einladung nicht mehr gültig",
    text: "wurde zurückgezogen. Bitte frage nach einer neuen Einladung.",
  },
} as const;

function InactiveView({
  invite,
  isMember,
}: {
  invite: InactiveInvite;
  isMember: boolean;
}) {
  const { user } = useAuth();
  const { switchOrg } = useOrg();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const copy = INACTIVE_COPY[invite.status];

  const openOrg = async () => {
    setOpening(true);
    try {
      await switchOrg(invite.org.id);
      await navigate({ to: "/einsaetze" });
    } catch {
      setOpening(false);
      toast.error("Die Organisation konnte nicht geöffnet werden.");
    }
  };

  return (
    <AuthLayout
      aside={<InviteOrgLogo org={invite.org} muted />}
      title={copy.title}
      description={
        <>
          Die Einladung zu{" "}
          <strong className="font-semibold text-foreground">
            {invite.org.name}
          </strong>{" "}
          {copy.text}
          {isMember && " Du bist bereits Nutzer dieser Organisation."}
        </>
      }
    >
      {isMember ? (
        <Button
          className="w-full"
          onClick={openOrg}
          loading={opening}
          loadingText="Wird geöffnet…"
        >
          {invite.org.name} öffnen
        </Button>
      ) : user ? (
        <Button className="w-full" asChild>
          <Link to="/einsaetze">Zur App</Link>
        </Button>
      ) : (
        <Button className="w-full" asChild>
          <Link to="/anmelden">Zur Anmeldung</Link>
        </Button>
      )}
    </AuthLayout>
  );
}

// ─── Not found / loading ──────────────────────────────────────────────────

function NotFoundView() {
  const { user } = useAuth();
  return (
    <AuthLayout
      title="Einladung nicht gefunden"
      description="Der Link ist ungültig oder unvollständig. Prüfe den Link aus der E-Mail oder gib den Einladungscode ein."
      footer={
        user ? (
          <Link
            to="/einsaetze"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Zur App
          </Link>
        ) : (
          <p>
            Du hast schon ein Konto?{" "}
            <Link
              to="/anmelden"
              className="font-medium text-foreground underline underline-offset-4"
            >
              Anmelden
            </Link>
          </p>
        )
      }
    >
      <InviteCodeForm />
    </AuthLayout>
  );
}

function LoadingView() {
  return (
    <AuthLayout
      aside={<div className="size-20 animate-pulse rounded-lg bg-muted" />}
      title={
        <span className="block h-8 w-56 max-w-full animate-pulse rounded bg-muted">
          <span className="sr-only">Einladung wird geladen…</span>
        </span>
      }
      description={
        <span className="block h-4 w-64 max-w-full animate-pulse rounded bg-muted" />
      }
    >
      <div className="space-y-3" aria-hidden="true">
        <div className="h-9 animate-pulse rounded-md bg-muted" />
        <div className="h-9 animate-pulse rounded-md bg-muted" />
      </div>
    </AuthLayout>
  );
}

function InviteOrgLogo({ org, muted }: { org: InviteOrg; muted?: boolean }) {
  return (
    <OrgLogo
      name={org.name}
      logoUrl={org.logoUrl}
      size="lg"
      className={cn("size-20 rounded-lg text-2xl", muted && "opacity-60 grayscale")}
    />
  );
}
