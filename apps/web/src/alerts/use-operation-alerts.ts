import { useCurrentTime } from "@/context/current-time";
import {
  alertAcknowledgements$,
  operationPressureLogs$,
  operationSquadMembers$,
  operationSquadPauses$,
} from "@/livestore/queries/operation/alerts";
import { safetyTeamAlertDelayMinutes$ } from "@/livestore/queries/org-settings";
import { operationSquads$ } from "@/livestore/queries/operation/squads";
import type { AlertAcknowledgement } from "@/livestore/schema/operation/alert";
import type { Squad, SquadPause } from "@/livestore/schema/operation/squad";
import type { SquadLog } from "@/livestore/schema/operation/squad-log";
import type { SquadMember } from "@/livestore/schema/operation/squad-member";
import { useStore } from "@livestore/react";
import { useMemo } from "react";
import { applyAcknowledgements, evaluateAlerts, type SquadSnapshot } from "./rules";
import type { ActiveAlert } from "./types";

const groupBy = <T extends { squadId: string }>(rows: readonly T[]) => {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(row.squadId);
    if (list) list.push(row);
    else map.set(row.squadId, [row]);
  }
  return map;
};

export const useOperationAlerts = (operationId: string): ActiveAlert[] => {
  const { store } = useStore();
  const { currentTime } = useCurrentTime();
  const squads = store.useQuery(operationSquads$(operationId)) as Squad[];
  const squadIds = useMemo(() => squads.map((squad) => squad.id), [squads]);
  const members = store.useQuery(
    operationSquadMembers$(squadIds)
  ) as SquadMember[];
  const logs = store.useQuery(operationPressureLogs$(squadIds)) as SquadLog[];
  const pauses = store.useQuery(
    operationSquadPauses$(squadIds)
  ) as SquadPause[];
  const acknowledgements = store.useQuery(
    alertAcknowledgements$(operationId)
  ) as AlertAcknowledgement[];
  const safetyTeamAlertDelayMinutes = store.useQuery(
    safetyTeamAlertDelayMinutes$
  );

  const snapshots = useMemo<SquadSnapshot[]>(() => {
    const membersBySquad = groupBy(members);
    const logsBySquad = groupBy(logs);
    const pausesBySquad = groupBy(pauses);
    return squads.map((squad) => ({
      squad,
      members: membersBySquad.get(squad.id) ?? [],
      readings: (logsBySquad.get(squad.id) ?? []).map((log) => ({
        pressure: log.pressure!,
        timestamp: log.timestamp,
      })),
      pauses: pausesBySquad.get(squad.id) ?? [],
    }));
  }, [squads, members, logs, pauses]);

  return useMemo(
    () =>
      applyAcknowledgements(
        evaluateAlerts({
          operationId,
          squads: snapshots,
          now: currentTime,
          safetyTeamAlertDelayMinutes,
        }),
        acknowledgements,
        currentTime
      ),
    [
      operationId,
      snapshots,
      acknowledgements,
      currentTime,
      safetyTeamAlertDelayMinutes,
    ]
  );
};
