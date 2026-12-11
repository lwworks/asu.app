import { formatDuration } from "@/lib/duration";
import { activeMs } from "@/lib/pressure";
import { squadPauses$ } from "@/livestore/queries/operation/alerts";
import type { Squad, SquadPause } from "@/livestore/schema/operation/squad";
import type { SquadMember } from "@/livestore/schema/operation/squad-member";
import { useStore } from "@livestore/react";

export const EndedStats = ({
  squad,
  members,
}: {
  squad: Squad;
  members: SquadMember[];
}) => {
  const { store } = useStore();
  const pauses = store.useQuery(squadPauses$(squad.id)) as SquadPause[];
  // Pauses still open at the end (ended while paused) run until endedAt.
  const activeDuration =
    squad.startedAt && squad.endedAt
      ? formatDuration(
          activeMs(squad.startedAt, squad.endedAt, pauses, squad.endedAt)
        )
      : null;

  const highestStartPressure = Math.max(
    ...members
      .filter((m) => m.startPressure !== null)
      .map((m) => m.startPressure!)
  );

  const membersWithEndPressure = members.filter(
    (m) => m.endPressure !== null
  );
  const lowestEndPressure =
    membersWithEndPressure.length > 0
      ? Math.min(...membersWithEndPressure.map((m) => m.endPressure!))
      : null;

  const pressureUsed =
    lowestEndPressure !== null && Number.isFinite(highestStartPressure)
      ? highestStartPressure - lowestEndPressure
      : null;

  return (
    <div className="grid grid-cols-2 divide-x border-y mt-5">
      <div className="p-6">
        <div className="text-3xl font-mono text-foreground">
          {activeDuration ?? "—"}
        </div>
        <div className="text-sm uppercase tracking-wider text-muted-foreground">
          Einsatzdauer
        </div>
      </div>
      <div className="p-6">
        <div className="text-3xl font-mono text-foreground">
          {pressureUsed !== null ? pressureUsed : "—"}
        </div>
        <div className="text-sm uppercase tracking-wider text-muted-foreground">
          Druckverbrauch
        </div>
      </div>
    </div>
  );
};
