import { operationStart } from "@/lib/operation";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useCurrentTime } from "@/context/current-time";
import { duration } from "@/lib/duration";
import { operationSquads$ } from "@/livestore/queries/operation/squads";
import type { Operation } from "@/livestore/schema/operation";
import { useStore } from "@livestore/react";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { RecordKeeper } from "./record-keeper";

export const OperationStats = ({ operation }: { operation: Operation }) => {
  const { currentTime } = useCurrentTime();
  const { store } = useStore();
  const squads = store.useQuery(operationSquads$(operation.id));

  const deployedSquads = squads.filter((squad) => squad.startedAt);
  const standbySquads = squads.filter((squad) => squad.status === "standby");

  return (
    <Card>
      <CardHeader asChild>
        <Link
          to="/einsatz/$operationSlug/ueberwachung"
          params={{ operationSlug: operation.slug }}
        >
          <CardTitle>Überwachung</CardTitle>
          <CardAction>
            <ArrowRightIcon className="size-4 text-muted-foreground" />
          </CardAction>
        </Link>
      </CardHeader>
      <CardContent className="bg-card-frame p-2 grid grid-cols-2 xl:grid-cols-4 gap-2">
        <StatTile label="Einsatzdauer">
          <span className="font-mono">
            {duration(
              operationStart(operation),
              operation.completedAt ?? currentTime
            )}
          </span>
        </StatTile>
        <StatTile
          label={`Trupp${deployedSquads.length !== 1 ? "s" : ""} eingesetzt`}
        >
          <span className="font-mono">{deployedSquads.length}</span>
        </StatTile>
        <StatTile label="In Bereitstellung">
          <span className="font-mono">{standbySquads.length}</span>
        </StatTile>
        <StatTile label="Überwachende/r">
          <RecordKeeper operation={operation} />
        </StatTile>
      </CardContent>
    </Card>
  );
};

const StatTile = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className="min-w-0 rounded-lg border bg-card shadow-sm px-4 py-4">
    <div className="flex h-9 items-center text-3xl">{children}</div>
    <div className="mt-1.5 truncate text-xs uppercase tracking-wider text-muted-foreground/70">
      {label}
    </div>
  </div>
);
