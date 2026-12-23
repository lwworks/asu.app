import {
  MONITORING_RULE_KEYS,
  type StoredMonitoringRules,
} from "@/lib/monitoring-rules";
import { Events, Schema, State } from "@livestore/livestore";

const ruleColumn = () => State.SQLite.integer({ nullable: true });

/** Single row (id "org") with settings shared by all members of the org. */
export const orgSettingsTable = State.SQLite.table({
  name: "orgSettings",
  columns: {
    id: State.SQLite.text({ primaryKey: true }),
    /** Pre-filled radio group (Rufgruppe) for new operations. */
    defaultRadioGroup: State.SQLite.text({ nullable: true }),
    // Monitoring rules (ASU-R01), see `lib/monitoring-rules.ts`. Null = default.
    consumptionRate: ruleColumn(),
    checkIntervalMinutes: ruleColumn(),
    retreatPressure: ruleColumn(),
    safetyTeamDelayMinutes: ruleColumn(),
    roundingStep: ruleColumn(),
    muteMinutes: ruleColumn(),
    toneRepeatSeconds: ruleColumn(),
    defaultStartPressure: ruleColumn(),
    minStartPressure: ruleColumn(),
  },
});

export const ORG_SETTINGS_ID = "org";

/** Absent = unchanged, `null` = back to the default. */
const rule = Schema.optional(Schema.NullOr(Schema.Number));

export const orgSettingsEvents = {
  /** Empty string clears the default. */
  defaultRadioGroupSet: Events.synced({
    name: "v1.DefaultRadioGroupSet",
    schema: Schema.Struct({ radioGroup: Schema.String }),
  }),
  /** Superseded by `v1.MonitoringRulesSet`, kept for existing event logs. */
  safetyTeamAlertDelaySet: Events.synced({
    name: "v1.SafetyTeamAlertDelaySet",
    schema: Schema.Struct({ minutes: Schema.Number }),
  }),
  /** New rules are added as further optional fields (ASU-C01). */
  monitoringRulesSet: Events.synced({
    name: "v1.MonitoringRulesSet",
    schema: Schema.Struct({
      consumptionRate: rule,
      checkIntervalMinutes: rule,
      retreatPressure: rule,
      safetyTeamDelayMinutes: rule,
      roundingStep: Schema.optional(Schema.NullOr(Schema.Literal(1, 5, 10))),
      muteMinutes: rule,
      toneRepeatSeconds: rule,
      defaultStartPressure: rule,
      minStartPressure: rule,
    }),
  }),
};

const sanitizeRule = (value: number | null) =>
  value !== null && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : null;

export const orgSettingsMaterializers = State.SQLite.materializers(
  orgSettingsEvents,
  {
    "v1.DefaultRadioGroupSet": ({ radioGroup }) => {
      const defaultRadioGroup = radioGroup.trim() || null;
      return orgSettingsTable
        .insert({ id: ORG_SETTINGS_ID, defaultRadioGroup })
        .onConflict("id", "update", { defaultRadioGroup });
    },
    "v1.SafetyTeamAlertDelaySet": ({ minutes }) => {
      const safetyTeamDelayMinutes = sanitizeRule(minutes);
      return orgSettingsTable
        .insert({ id: ORG_SETTINGS_ID, safetyTeamDelayMinutes })
        .onConflict("id", "update", { safetyTeamDelayMinutes });
    },
    "v1.MonitoringRulesSet": (rules) => {
      const changes: Partial<StoredMonitoringRules> = {};
      for (const key of MONITORING_RULE_KEYS) {
        const value = rules[key];
        if (value !== undefined) changes[key] = sanitizeRule(value);
      }
      if (Object.keys(changes).length === 0) return [];
      return orgSettingsTable
        .insert({ id: ORG_SETTINGS_ID, ...changes })
        .onConflict("id", "update", changes);
    },
  }
);
