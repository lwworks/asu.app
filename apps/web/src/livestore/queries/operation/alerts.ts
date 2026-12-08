import { tables } from "@/livestore/schema";
import { queryDb } from "@livestore/livestore";

export const operationSquadMembers$ = (squadIds: readonly string[]) =>
  queryDb(
    tables.squadMembers
      .where({ squadId: { op: "IN", value: squadIds } })
      .where({ removedAt: null }),
    { label: "operation-squad-members", deps: squadIds.join(",") }
  );

export const operationPressureLogs$ = (squadIds: readonly string[]) =>
  queryDb(
    tables.squadLogs
      .where({ squadId: { op: "IN", value: squadIds } })
      .where("pressure", "!=", null),
    { label: "operation-pressure-logs", deps: squadIds.join(",") }
  );

export const operationSquadPauses$ = (squadIds: readonly string[]) =>
  queryDb(tables.squadPauses.where({ squadId: { op: "IN", value: squadIds } }), {
    label: "operation-squad-pauses",
    deps: squadIds.join(","),
  });

export const squadPauses$ = (squadId: string) =>
  queryDb(tables.squadPauses.where({ squadId }), {
    label: "squad-pauses",
    deps: squadId,
  });

export const alertAcknowledgements$ = (operationId: string) =>
  queryDb(
    tables.alertAcknowledgements
      .where({ operationId })
      .orderBy("acknowledgedAt", "asc"),
    { label: "alert-acknowledgements", deps: operationId }
  );
