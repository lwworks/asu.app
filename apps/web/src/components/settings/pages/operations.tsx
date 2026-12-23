import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOrg } from "@/context/org";
import {
  MONITORING_RULE_KEYS,
  ROUNDING_STEPS,
  type MonitoringRuleKey,
} from "@/lib/monitoring-rules";
import {
  defaultRadioGroup$,
  monitoringRules$,
} from "@/livestore/queries/org-settings";
import { events } from "@/livestore/schema";
import { useStore } from "@livestore/react";
import { SettingsPageHeader, SettingsSection } from "../layout";
import { SaveableNameInput } from "../name-input";

/** Labels name the unit. */
const RULE_LABELS: Record<MonitoringRuleKey, string> = {
  consumptionRate: "Atemluftverbrauch (bar/min)",
  checkIntervalMinutes: "Druckabfrage alle (Minuten)",
  retreatPressure: "Rückzugsdruck (bar)",
  safetyTeamDelayMinutes: "Sicherheitstrupp-Alarm nach (Minuten)",
  roundingStep: "Druck abrunden auf",
  muteMinutes: "Quittierte Alarme stumm für (Minuten)",
  toneRepeatSeconds: "Ton wiederholen alle (Sekunden)",
  defaultStartPressure: "Standard-Startdruck (bar)",
  minStartPressure: "Mindestdruck (bar)",
};

/** Rules where zero is not allowed. */
const POSITIVE_RULES = new Set<MonitoringRuleKey>([
  "consumptionRate",
  "checkIntervalMinutes",
  "toneRepeatSeconds",
  "defaultStartPressure",
]);

/** Empty input means back to the default (`null`). */
const parseRuleInput = (value: string, positive: boolean): number | null => {
  if (value === "") return null;
  if (!/^\d+$/.test(value)) throw new Error("Bitte eine ganze Zahl eingeben.");
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error("Zahl zu groß.");
  if (positive && number === 0) {
    throw new Error("Bitte eine Zahl größer als 0 eingeben.");
  }
  return number;
};

export function OperationSettingsPage() {
  const { currentOrg } = useOrg();
  const { store } = useStore();
  const defaultRadioGroup = store.useQuery(defaultRadioGroup$);
  const rules = store.useQuery(monitoringRules$);

  if (!currentOrg) return null;
  const isAdmin = currentOrg.role === "admin";

  const ruleField = (key: MonitoringRuleKey) => {
    const id = `monitoring-rule-${key}`;
    return (
      <Field key={key}>
        <FieldLabel htmlFor={id}>{RULE_LABELS[key]}</FieldLabel>
        {!isAdmin ? (
          <div className="text-sm text-foreground">
            {key === "roundingStep" ? `${rules.roundingStep} bar` : rules[key]}
          </div>
        ) : key === "roundingStep" ? (
          <Select
            value={String(rules.roundingStep)}
            onValueChange={(value) => {
              const roundingStep = ROUNDING_STEPS.find(
                (step) => String(step) === value
              );
              if (roundingStep === undefined) return;
              store.commit(events.monitoringRulesSet({ roundingStep }));
            }}
          >
            <SelectTrigger id={id}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROUNDING_STEPS.map((step) => (
                <SelectItem key={step} value={String(step)}>
                  {step} bar
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <SaveableNameInput
            id={id}
            inputMode="numeric"
            minLength={0}
            value={String(rules[key])}
            onSave={async (value) => {
              store.commit(
                events.monitoringRulesSet({
                  [key]: parseRuleInput(value, POSITIVE_RULES.has(key)),
                })
              );
            }}
          />
        )}
      </Field>
    );
  };

  return (
    <>
      <SettingsPageHeader
        title="Einsätze"
        description={
          isAdmin
            ? "Voreinstellungen und Überwachung für Einsätze deiner Organisation."
            : "Änderungen sind nur für Admins möglich."
        }
      />
      <div className="space-y-6">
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
        <SettingsSection title="Überwachung">
          <FieldGroup>
            {MONITORING_RULE_KEYS.map(ruleField)}
          </FieldGroup>
        </SettingsSection>
      </div>
    </>
  );
}
