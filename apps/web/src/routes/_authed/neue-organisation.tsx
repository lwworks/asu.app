import { AuthLayout } from "@/components/auth/auth-layout";
import { BackButton } from "@/components/layout/back-button";
import { CreateOrgForm } from "@/components/org/create-org-form";
import { useOrg } from "@/context/org";
import type { OrgSummary } from "@/lib/api";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

export const Route = createFileRoute({
  component: NeueOrganisationPage,
});

function NeueOrganisationPage() {
  const { switchOrg } = useOrg();
  const navigate = useNavigate();

  const handleCreated = async (org: OrgSummary) => {
    await switchOrg(org.orgId);
    toast.success(`„${org.name}“ wurde erstellt.`);
    await navigate({ to: "/einsaetze" });
  };

  return (
    <AuthLayout
      aside={<BackButton />}
      title="Neue Organisation"
      description="Erstelle eine weitere Organisation. Du bist dort Admin und kannst danach Nutzer einladen."
    >
      <CreateOrgForm onCreated={handleCreated} />
    </AuthLayout>
  );
}
