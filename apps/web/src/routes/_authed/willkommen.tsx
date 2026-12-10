import { AuthLayout } from "@/components/auth/auth-layout";
import { CreateOrgForm } from "@/components/org/create-org-form";
import { InviteCodeForm } from "@/components/org/invite-code-form";
import { PendingInviteList } from "@/components/org/pending-invite-list";
import { Button } from "@/components/ui/button";
import { FieldSeparator } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/context/auth";
import { useOrg } from "@/context/org";
import type { OrgSummary } from "@/lib/api";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute({
  component: WillkommenPage,
});

/**
 * Onboarding step 2: the user has an account but no organization yet.
 * Pending invites come first; otherwise creating an org is the main action.
 */
function WillkommenPage() {
  const { user, signOut } = useAuth();
  const { orgs, isLoading, pendingInvites, switchOrg } = useOrg();
  const navigate = useNavigate();
  // Set while we leave the page ourselves, so the "already has orgs"
  // redirect doesn't race the toast + navigation.
  const [leaving, setLeaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const firstName = user?.name.trim().split(/\s+/)[0];
  const hasInvites = pendingInvites.length > 0;

  if (!isLoading && orgs.length > 0 && !leaving) {
    return <Navigate to="/einsaetze" replace />;
  }

  const handleCreated = async (org: OrgSummary) => {
    setLeaving(true);
    try {
      await switchOrg(org.orgId);
    } catch (err) {
      setLeaving(false);
      throw err;
    }
    toast.success(`„${org.name}“ ist startklar.`);
    await navigate({ to: "/einsaetze" });
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    await navigate({ to: "/anmelden" });
  };

  const footer = user && (
    <p className="break-words">
      Angemeldet als{" "}
      <span className="font-medium text-foreground">{user.email}</span>.{" "}
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="cursor-pointer font-medium text-foreground underline underline-offset-4 disabled:opacity-50"
      >
        {signingOut ? "Wird abgemeldet…" : "Abmelden"}
      </button>
    </p>
  );

  if (isLoading) {
    return (
      <AuthLayout
        title={firstName ? `Willkommen, ${firstName}!` : "Willkommen!"}
        step={{ current: 2, total: 2 }}
        footer={footer}
      >
        <div className="flex justify-center py-10 text-muted-foreground">
          <Spinner className="size-6" />
        </div>
      </AuthLayout>
    );
  }

  if (hasInvites) {
    return (
      <AuthLayout
        title={
          pendingInvites.length === 1
            ? "Du wurdest eingeladen"
            : `Du hast ${pendingInvites.length} Einladungen`
        }
        description="Tritt deinem Team bei – oder erstelle eine eigene Organisation."
        step={{ current: 2, total: 2 }}
        footer={footer}
      >
        <div className="space-y-8">
          <PendingInviteList invites={pendingInvites} />
          <FieldSeparator className="my-0">oder</FieldSeparator>
          <Disclosure label="Eigene Organisation erstellen">
            <CreateOrgForm onCreated={handleCreated} />
          </Disclosure>
          <Disclosure label="Ich habe einen Einladungscode">
            <InviteCodeForm autoFocus />
          </Disclosure>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={firstName ? `Willkommen, ${firstName}!` : "Willkommen!"}
      description="Lege deine Organisation an, z. B. deine Feuerwehr. Danach kannst du dein Team einladen."
      step={{ current: 2, total: 2 }}
      footer={footer}
    >
      <div className="space-y-8">
        <CreateOrgForm onCreated={handleCreated} />
        <FieldSeparator className="my-0">oder</FieldSeparator>
        <Disclosure label="Ich habe einen Einladungscode">
          <p className="mb-4 text-sm text-muted-foreground">
            Wurdest du eingeladen? Gib den Code aus der E-Mail ein, um deinem
            Team beizutreten.
          </p>
          <InviteCodeForm autoFocus />
        </Disclosure>
      </div>
    </AuthLayout>
  );
}

/** Secondary path, collapsed by default to keep one primary action. */
function Disclosure({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button
        type="button"
        variant="outline"
        className="w-full justify-between"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {label}
        <ChevronDownIcon
          aria-hidden="true"
          className={open ? "rotate-180 transition-transform" : "transition-transform"}
        />
      </Button>
      {open && <div className="pt-4">{children}</div>}
    </div>
  );
}
