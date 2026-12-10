import { tables } from "@/livestore/schema";
import { ORG_SETTINGS_ID } from "@/livestore/schema/org-settings";
import { queryDb } from "@livestore/livestore";

export const defaultRadioGroup$ = queryDb(
  tables.orgSettings.select("defaultRadioGroup").where({ id: ORG_SETTINGS_ID }),
  {
    label: "defaultRadioGroup",
    map: (rows) => rows[0] ?? "",
  }
);

export const safetyTeamAlertDelayMinutes$ = queryDb(
  tables.orgSettings
    .select("safetyTeamAlertDelayMinutes")
    .where({ id: ORG_SETTINGS_ID }),
  {
    label: "safetyTeamAlertDelayMinutes",
    map: (rows) => rows[0] ?? 0,
  }
);
