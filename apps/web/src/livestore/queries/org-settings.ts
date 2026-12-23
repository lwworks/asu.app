import { resolveMonitoringRules } from "@/lib/monitoring-rules";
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

/** The org's monitoring rules, ASU-R02 defaults where it has no setting. */
export const monitoringRules$ = queryDb(
  tables.orgSettings.where({ id: ORG_SETTINGS_ID }),
  {
    label: "monitoringRules",
    map: (rows) => resolveMonitoringRules(rows[0]),
  }
);
