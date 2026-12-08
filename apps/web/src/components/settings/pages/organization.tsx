import { OrgDeleteDialog } from "@/components/org/delete-dialog";
import { OrgLogo } from "@/components/org/logo";
import { OrgLogoUpload } from "@/components/org/logo-upload";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { useAuth } from "@/context/auth";
import { useOrg } from "@/context/org";
import { errorMessage, listMembers, updateOrg } from "@/lib/api";
import { SettingsPageHeader, SettingsSection } from "../layout";
import { LeaveOrg } from "../leave-org";
import { SaveableNameInput } from "../name-input";
import { useRequest } from "../shared";

export function OrganizationSettingsPage() {
  const { currentOrg, refreshOrgs } = useOrg();
  const { user } = useAuth();
  const members = useRequest(
    currentOrg ? `members:${currentOrg.orgId}` : null,
    () => listMembers(currentOrg!.orgId)
  );

  if (!currentOrg) return null;
  const isAdmin = currentOrg.role === "admin";

  const saveName = async (name: string) => {
    try {
      await updateOrg(currentOrg.orgId, { name });
    } catch (err) {
      throw new Error(errorMessage(err, "Fehler beim Speichern"));
    }
    await refreshOrgs();
  };

  return (
    <>
      <SettingsPageHeader
        title="Organisation"
        description={
          isAdmin
            ? "Diese Angaben sehen alle Mitglieder deiner Organisation."
            : "Änderungen an der Organisation sind nur für Admins möglich."
        }
      />
      <div className="space-y-6">
        <SettingsSection title="Allgemein">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="org-name">Name</FieldLabel>
              {isAdmin ? (
                <SaveableNameInput
                  id="org-name"
                  value={currentOrg.name}
                  minLength={2}
                  onSave={saveName}
                />
              ) : (
                <div className="text-sm text-foreground">{currentOrg.name}</div>
              )}
            </Field>
            <Field id="wappen" className="scroll-mt-8">
              <FieldLabel>Wappen</FieldLabel>
              {isAdmin ? (
                <OrgLogoUpload
                  orgId={currentOrg.orgId}
                  name={currentOrg.name}
                  logoUrl={currentOrg.logoUrl}
                />
              ) : (
                <OrgLogo
                  name={currentOrg.name}
                  logoUrl={currentOrg.logoUrl}
                  size="lg"
                />
              )}
            </Field>
          </FieldGroup>
        </SettingsSection>

        <SettingsSection
          title="Mitgliedschaft"
          footer={
            <LeaveOrg
              orgId={currentOrg.orgId}
              orgName={currentOrg.name}
              selfId={user?.id}
              members={members.status === "success" ? members.data : null}
            />
          }
        />

        {isAdmin && (
          <SettingsSection
            title="Organisation löschen"
            destructive
            footer={
              <>
                <p className="text-sm text-muted-foreground">
                  Alle Einsätze, das Personal und alle Mitgliedschaften werden
                  endgültig gelöscht.
                </p>
                <OrgDeleteDialog
                  orgId={currentOrg.orgId}
                  orgName={currentOrg.name}
                />
              </>
            }
          />
        )}
      </div>
    </>
  );
}
