import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { useOrg } from "@/context/org";
import { defaultRadioGroup$ } from "@/livestore/queries/org-settings";
import { events } from "@/livestore/schema";
import { useStore } from "@livestore/react";
import { SettingsPageHeader, SettingsSection } from "../layout";
import { SaveableNameInput } from "../name-input";

export function OperationSettingsPage() {
  const { currentOrg } = useOrg();
  const { store } = useStore();
  const defaultRadioGroup = store.useQuery(defaultRadioGroup$);

  if (!currentOrg) return null;
  const isAdmin = currentOrg.role === "admin";

  return (
    <>
      <SettingsPageHeader
        title="Einsätze"
        description={
          isAdmin
            ? "Voreinstellungen für neue Einsätze deiner Organisation."
            : "Änderungen sind nur für Admins möglich."
        }
      />
      <SettingsSection title="Voreinstellungen">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="default-radio-group">
              Standard-Rufgruppe
            </FieldLabel>
            {isAdmin ? (
              <SaveableNameInput
                id="default-radio-group"
                value={defaultRadioGroup}
                minLength={0}
                onSave={async (radioGroup) => {
                  store.commit(events.defaultRadioGroupSet({ radioGroup }));
                }}
              />
            ) : (
              <div className="text-sm text-foreground">
                {defaultRadioGroup || "–"}
              </div>
            )}
          </Field>
        </FieldGroup>
      </SettingsSection>
    </>
  );
}
