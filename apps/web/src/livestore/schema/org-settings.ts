import { Events, Schema, State } from "@livestore/livestore";

/** Single row (id "org") with settings shared by all members of the org. */
export const orgSettingsTable = State.SQLite.table({
  name: "orgSettings",
  columns: {
    id: State.SQLite.text({ primaryKey: true }),
    /** Pre-filled radio group (Rufgruppe) for new operations. */
    defaultRadioGroup: State.SQLite.text({ nullable: true }),
    /** Minutes after the first squad started before a missing safety team alerts. */
    safetyTeamAlertDelayMinutes: State.SQLite.integer({ default: 0 }),
  },
});

export const ORG_SETTINGS_ID = "org";

export const orgSettingsEvents = {
  /** Empty string clears the default. */
  defaultRadioGroupSet: Events.synced({
    name: "v1.DefaultRadioGroupSet",
    schema: Schema.Struct({ radioGroup: Schema.String }),
  }),
  safetyTeamAlertDelaySet: Events.synced({
    name: "v1.SafetyTeamAlertDelaySet",
    schema: Schema.Struct({ minutes: Schema.Number }),
  }),
};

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
      const safetyTeamAlertDelayMinutes = Math.max(0, Math.round(minutes));
      return orgSettingsTable
        .insert({ id: ORG_SETTINGS_ID, safetyTeamAlertDelayMinutes })
        .onConflict("id", "update", { safetyTeamAlertDelayMinutes });
    },
  }
);
