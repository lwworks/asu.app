import { tables } from "@/livestore/schema";
import { queryDb } from "@livestore/livestore";

export const lowestStartPressure$ = (squadId: string) => {
  return queryDb(
    tables.squadMembers
      .where({ squadId, removedAt: null })
      .where("startPressure", ">", 0)
      .orderBy("startPressure", "asc")
      .first({ fallback: () => null }),
    {
      label: "lowest-start-pressure",
    }
  );
};
