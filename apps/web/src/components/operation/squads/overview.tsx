import { useOperationAlerts } from "@/alerts/use-operation-alerts";
import { SquadCard } from "@/components/operation/squads/card";
import { operationSquads$ } from "@/livestore/queries/operation/squads";
import { uiSettings$ } from "@/livestore/queries/ui-settings";
import { useStore } from "@livestore/react";
import { MotionConfig, motion } from "motion/react";
import { useMemo } from "react";
import { NewSquadButton } from "./new-squad-button";

const statusOrder = {
  active: 0,
  paused: 1,
  standby: 2,
  ended: 3,
  archived: 4,
};

export const OperationSquads = ({
  operationId,
  readOnly = false,
}: {
  operationId: string;
  readOnly?: boolean;
}) => {
  const { store } = useStore();
  const squads = store.useQuery(operationSquads$(operationId));
  const uiSettings = store.useQuery(uiSettings$);
  const alerts = useOperationAlerts(operationId);

  const sortedSquads = useMemo(() => {
    return [...squads].sort((a, b) => {
      if (uiSettings?.squadOrder === "createdAt") {
        return a.createdAt.getTime() - b.createdAt.getTime();
      } else if (uiSettings?.squadOrder === "alphabetical") {
        return a.name.localeCompare(b.name);
      } else {
        return statusOrder[a.status] - statusOrder[b.status];
      }
    });
  }, [squads, uiSettings]);

  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ type: "spring", duration: 0.45, bounce: 0.15 }}
    >
      {/* layoutScroll: measure positions relative to the horizontal scroll */}
      <motion.section layoutScroll className="p-8 h-full overflow-x-auto">
        <div className="h-full flex gap-8 items-stretch">
          {sortedSquads.map((squad) => (
            // Animates reordering, e.g. when a squad moves to another status group
            <motion.div
              key={squad.id}
              layout="position"
              className="h-full shrink-0 flex"
            >
              <SquadCard
                squad={squad}
                readOnly={readOnly}
                // alerts are sorted: unmuted first, then by severity
                alert={
                  alerts.find((alert) => alert.squadId === squad.id) ?? null
                }
              />
            </motion.div>
          ))}
          {!readOnly && (
            <motion.div layout="position" className="shrink-0 flex">
              <NewSquadButton operationId={operationId} />
            </motion.div>
          )}
          <div className="w-px shrink-0" />
        </div>
      </motion.section>
    </MotionConfig>
  );
};
