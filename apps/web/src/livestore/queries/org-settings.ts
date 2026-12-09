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
