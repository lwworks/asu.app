import { Events, Schema, State } from "@livestore/livestore";

/** Single row (id "org") with settings shared by all members of the org. */
export const orgSettingsTable = State.SQLite.table({
  name: "orgSettings",
  columns: {
    id: State.SQLite.text({ primaryKey: true }),
    /** Pre-filled radio group (Rufgruppe) for new operations. */
    defaultRadioGroup: State.SQLite.text({ nullable: true }),
  },
});

export const ORG_SETTINGS_ID = "org";

export const orgSettingsEvents = {
  /** Empty string clears the default. */
  defaultRadioGroupSet: Events.synced({
    name: "v1.DefaultRadioGroupSet",
    schema: Schema.Struct({ radioGroup: Schema.String }),
  }),
};

export const orgSettingsMaterializers = State.SQLite.materializers(
  orgSettingsEvents,
  {
    "v1.DefaultRadioGroupSet": ({ radioGroup }) =>
      orgSettingsTable
        .insert({
          id: ORG_SETTINGS_ID,
          defaultRadioGroup: radioGroup.trim() || null,
        })
        .onConflict("id", "replace"),
  }
);
