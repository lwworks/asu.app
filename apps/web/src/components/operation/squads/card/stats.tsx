import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { squadPressureState } from "@/alerts/rules";
import { useCurrentTime } from "@/context/current-time";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/duration";
import { activeMs } from "@/lib/pressure";
import { squadPauses$ } from "@/livestore/queries/operation/alerts";
import { logsWithPressure$ } from "@/livestore/queries/operation/logs-with-pressure";
import { operationRules$ } from "@/livestore/queries/operation";
import type { Squad, SquadPause } from "@/livestore/schema/operation/squad";
import type { SquadLog } from "@/livestore/schema/operation/squad-log";
import type { SquadMember } from "@/livestore/schema/operation/squad-member";
import { useStore } from "@livestore/react";
import { AlertTriangleIcon } from "lucide-react";

/** Pressure (bar) of a full bar; the scale marks below assume it. */
const BAR_SCALE_PRESSURE = 300;

export const SquadStats = ({
  squad,
  members,
}: {
  squad: Squad;
  members: SquadMember[];
}) => {
  const { currentTime } = useCurrentTime();
  const { store } = useStore();
  const logsWithPressure = store.useQuery(
    logsWithPressure$(squad.id)
  ) as SquadLog[];
  const pauses = store.useQuery(squadPauses$(squad.id)) as SquadPause[];
  const rules = store.useQuery(operationRules$(squad.operationId));

  const state = squadPressureState(
    {
      squad,
      members,
      readings: logsWithPressure.map((log) => ({
        pressure: log.pressure!,
        timestamp: log.timestamp,
      })),
      pauses,
    },
    currentTime,
    rules
  );
  const pressure = state?.predicted ?? 0;
  const { retreatPressure } = rules;
  const pressureCheckDue =
    squad.status === "active" &&
    !!state &&
    state.minutesSinceReading >= rules.checkIntervalMinutes;
  const barMax = Math.max(BAR_SCALE_PRESSURE, pressure);

  return (
    <div>
      <div className="grid grid-cols-2 divide-x">
        <div className="p-6">
          <div
            className={cn(
              "text-3xl font-mono",
              squad.startedAt && "text-foreground"
            )}
          >
            {squad.startedAt
              ? formatDuration(activeMs(squad.startedAt, currentTime, pauses))
              : "00:00"}
          </div>
          <div className="text-sm uppercase tracking-wider text-muted-foreground">
            im Einsatz
          </div>
        </div>
        <div className="p-6">
          <div className="flex items-center justify-between">
            <div
              className={cn(
                "text-3xl font-mono text-highlight",
                pressure <= retreatPressure && "text-destructive"
              )}
            >
              {pressure}
            </div>
            {pressure <= retreatPressure ? (
              <Tooltip>
                <TooltipTrigger>
                  <AlertTriangleIcon className="size-6 text-destructive" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>Rückzug antreten!</p>
                </TooltipContent>
              </Tooltip>
            ) : (
              pressureCheckDue && (
                <Tooltip>
                  <TooltipTrigger>
                    <AlertTriangleIcon className="size-6 text-destructive" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Druckabfrage erforderlich.</p>
                  </TooltipContent>
                </Tooltip>
              )
            )}
          </div>
          <div className="text-sm uppercase tracking-wider text-muted-foreground">
            Restdruck
          </div>
        </div>
      </div>
      <div
        className={cn(
          "relative w-full h-2.5 border-y",
          pressure <= retreatPressure
            ? "bg-stripes-destructive"
            : "bg-foreground/10 dark:bg-zinc-800"
        )}
      >
        <div
          className={cn(
            "h-full bg-primary",
            pressure <= retreatPressure && "bg-destructive"
          )}
          style={{ width: `${Math.min(100, (pressure / barMax) * 100)}%` }}
        />
        {pressure >= 50 && (
          <div className="absolute inset-y-0 left-1/6 w-px -translate-x-px bg-foreground/25 dark:bg-zinc-800" />
        )}
        {pressure >= 100 && (
          <div className="absolute inset-y-0 left-1/3 w-px -translate-x-px bg-foreground/25 dark:bg-zinc-800" />
        )}
        {pressure >= 150 && (
          <div className="absolute inset-y-0 left-1/2 w-px -translate-x-px bg-foreground/25 dark:bg-zinc-800" />
        )}
        {pressure >= 200 && (
          <div className="absolute inset-y-0 left-2/3 w-px -translate-x-px bg-foreground/25 dark:bg-zinc-800" />
        )}
        {pressure >= 250 && (
          <div className="absolute inset-y-0 left-5/6 w-px -translate-x-px bg-foreground/25 dark:bg-zinc-800" />
        )}
      </div>
      <div className="flex text-xs uppercase text-muted-foreground/50 font-medium tracking-wider text-center px-8 pt-1">
        <div className="w-1/5 shrink-0">50</div>
        <div className="w-1/5 shrink-0">100</div>
        <div className="w-1/5 shrink-0">150</div>
        <div className="w-1/5 shrink-0">200</div>
        <div className="w-1/5 shrink-0">250</div>
      </div>
    </div>
  );
};
