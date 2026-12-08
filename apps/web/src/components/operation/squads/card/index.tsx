import type { AlertSeverity } from "@/alerts/types";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { squadMembers$ } from "@/livestore/queries/operation/squad-members";
import type { Squad } from "@/livestore/schema/operation/squad";
import type { SquadMember } from "@/livestore/schema/operation/squad-member";
import { useStore } from "@livestore/react";
import { useRef } from "react";
import { EndedStats } from "./ended-stats";
import { SquadHeader } from "./header";
import { SquadLogs } from "./logs";
import { SquadMembers } from "./members";
import { EndPressures } from "./members/end-pressures";
import { SquadActions } from "./squad-actions";
import { SquadStats } from "./stats";

export const SquadCard = ({
  squad,
  readOnly = false,
  alert = null,
}: {
  squad: Squad;
  readOnly?: boolean;
  /** Most severe open alert of this squad, highlights the card. */
  alert?: { severity: AlertSeverity; muted: boolean } | null;
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const { store } = useStore();
  const members = store.useQuery(squadMembers$(squad.id)) as SquadMember[];
  const isEnded = squad.status === "ended";
  const membersWithoutEndPressure = members.filter(
    (member) => member.endPressure === null
  );

  return (
    <Card
      ref={cardRef}
      className={cn(
        "relative w-96 shrink-0 py-0 gap-0 h-full flex flex-col overflow-hidden"
      )}
    >
      {alert && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 z-10 rounded-[inherit] ring-2 ring-inset",
            alert.severity === "critical" ? "ring-destructive" : "ring-primary",
            !alert.muted && "animate-[pulse_1.2s_ease-in-out_infinite]"
          )}
        />
      )}
      <SquadHeader squad={squad} readOnly={readOnly} />
      <CardContent className="p-0 flex-1 flex flex-col min-h-0 overflow-y-auto">
        <SquadMembers squad={squad} members={members} readOnly={readOnly} />
        {(squad.status === "active" || squad.status === "paused") && (
          <SquadStats squad={squad} members={members} />
        )}
        {isEnded && <EndedStats squad={squad} members={members} />}
        <SquadLogs squadId={squad.id} readOnly={readOnly} />
      </CardContent>
      {!readOnly &&
        (isEnded ? (
          membersWithoutEndPressure.length > 0 && (
            <CardFooter className="block p-6 bg-white/4 border-t flex-none">
              <EndPressures squadId={squad.id} members={members} />
            </CardFooter>
          )
        ) : (
          <CardFooter className="block p-6 bg-white/4 border-t flex-none">
            <SquadActions squad={squad} members={members} />
          </CardFooter>
        ))}
    </Card>
  );
};
