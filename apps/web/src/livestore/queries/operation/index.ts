import { tables } from "@/livestore/schema";
import { queryDb } from "@livestore/livestore";

export const operation$ = (operationSlug: string) => {
  return queryDb(tables.operations.where({ slug: operationSlug }).first(), {
    label: "operation",
  });
};

export const operationRules$ = (operationId: string) =>
  queryDb(tables.operations.where({ id: operationId }).first(), {
    label: "operation-rules",
    deps: operationId,
    map: (operation) => operation.monitoringRules,
  });
