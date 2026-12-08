import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth";
import { authClient } from "@/lib/auth-client";
import { LogOutIcon } from "lucide-react";
import { toast } from "sonner";
import { AvatarUpload } from "../avatar-upload";
import { SettingsPageHeader, SettingsSection } from "../layout";
import { SaveableNameInput } from "../name-input";

export function ProfileSettingsPage() {
  const { user, refreshSession, signOut } = useAuth();
  if (!user) return null;

  const saveName = async (name: string) => {
    const { error } = await authClient.updateUser({ name });
    if (error) throw new Error("Der Name konnte nicht gespeichert werden.");
    await refreshSession();
    toast.success("Name gespeichert.");
  };

  return (
    <>
      <SettingsPageHeader
        title="Profil"
        description="So sehen dich die anderen Mitglieder deiner Organisationen – zum Beispiel, wenn du einen Einsatz überwachst."
      />
      <div className="space-y-6">
        <SettingsSection title="Persönliche Angaben">
          <FieldGroup>
            <Field>
              <FieldLabel>Profilbild</FieldLabel>
              <AvatarUpload />
            </Field>
            <Field>
              <FieldLabel htmlFor="profile-name">Name</FieldLabel>
              <SaveableNameInput
                id="profile-name"
                value={user.name}
                minLength={2}
                onSave={saveName}
              />
              <FieldDescription>
                Wird als Überwachende/r in Einsätzen eingetragen, die du
                startest oder übernimmst.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="profile-email">E-Mail-Adresse</FieldLabel>
              <Input id="profile-email" value={user.email} disabled readOnly />
              <FieldDescription>
                Mit dieser Adresse meldest du dich an. Sie kann derzeit nicht
                geändert werden.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </SettingsSection>

        <SettingsSection
          title="Sitzung"
          footer={
            <>
              <p className="text-sm text-muted-foreground">
                Angemeldet als{" "}
                <span className="text-foreground">{user.email}</span>
              </p>
              <Button
                type="button"
                variant="outline"
                className="shrink-0"
                onClick={() => void signOut()}
              >
                <LogOutIcon />
                Abmelden
              </Button>
            </>
          }
        />
      </div>
    </>
  );
}
