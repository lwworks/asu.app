import { AuthLayout } from "@/components/auth/auth-layout";
import { BackButton } from "@/components/layout/back-button";
import { InviteCodeForm } from "@/components/org/invite-code-form";
import { PendingInviteList } from "@/components/org/pending-invite-list";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/context/auth";
import { useOrg } from "@/context/org";
import { MailIcon } from "lucide-react";

export const Route = createFileRoute({
  component: EinladungenPage,
});

/** Pending invites for the signed-in user + "enter a code". */
function EinladungenPage() {
  const { user } = useAuth();
  // The layout's OrgProvider (re)loads pending invites when this page mounts.
  const { isLoading, pendingInvites } = useOrg();

  return (
    <AuthLayout
      aside={<BackButton />}
      title="Einladungen"
      description="Tritt weiteren Organisationen bei, zu denen du eingeladen wurdest."
    >
      <div className="space-y-10">
        <section aria-labelledby="pending-heading" className="space-y-3">
          <h2
            id="pending-heading"
            className="text-sm font-medium text-foreground"
          >
            Offene Einladungen
          </h2>
          {isLoading ? (
            <div className="flex justify-center rounded-lg border py-8 text-muted-foreground">
              <Spinner className="size-5" />
            </div>
          ) : pendingInvites.length > 0 ? (
            <PendingInviteList invites={pendingInvites} />
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center">
              <MailIcon
                className="size-5 text-muted-foreground"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-foreground">
                Keine offenen Einladungen
              </p>
              <p className="text-sm text-muted-foreground">
                Einladungen an{" "}
                <span className="break-words text-foreground">
                  {user?.email}
                </span>{" "}
                erscheinen hier.
              </p>
            </div>
          )}
        </section>

        <section aria-labelledby="code-heading" className="space-y-3">
          <h2 id="code-heading" className="text-sm font-medium text-foreground">
            Code eingeben
          </h2>
          <InviteCodeForm />
        </section>
      </div>
    </AuthLayout>
  );
}
