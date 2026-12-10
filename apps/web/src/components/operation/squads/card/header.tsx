import { CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCurrentTime } from "@/context/current-time";
import { events } from "@/livestore/schema";
import type { Squad } from "@/livestore/schema/operation/squad";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useStore } from "@livestore/react";
import { ShieldIcon } from "lucide-react";
import { useState } from "react";
import { SquadOptionsMenu } from "./options-menu";
import { StatusLabel } from "./status-label";

export const SquadHeader = ({
  squad,
  readOnly = false,
}: {
  squad: Squad;
  readOnly?: boolean;
}) => {
  const { store } = useStore();
  const { currentTime } = useCurrentTime();
  const [editSquadName, setEditSquadName] = useState(false);

  const handleSumbitSquadName = (name: string) => {
    if (!name) {
      setEditSquadName(false);
      return;
    }
    store.commit(events.squadNameUpdated({ id: squad.id, name }));
    store.commit(
      events.squadLogCreatedWithText({
        id: crypto.randomUUID(),
        squadId: squad.id,
        text: `Trupp-Name geändert: ${name}`,
        timestamp: currentTime,
      })
    );
    setEditSquadName(false);
  };

  return (
    <CardHeader className="h-14 py-0 pr-2.5 flex items-center justify-between flex-none">
      <div className="flex items-center gap-3 min-w-0">
        {editSquadName ? (
          <Input
            name="name"
            id="name"
            placeholder="Trupp-Name"
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
            defaultValue={squad.name ?? ""}
            onBlur={() => setEditSquadName(false)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleSumbitSquadName(event.currentTarget.value);
              }
            }}
            className="font-semibold leading-none text-lg! bg-transparent dark:bg-transparent border-none p-0 w-52 focus:ring-0 focus-visible:ring-0"
            autoComplete="off"
          />
        ) : readOnly ? (
          <CardTitle className="whitespace-nowrap truncate text-lg font-semibold text-foreground">
            {squad.name}
          </CardTitle>
        ) : (
          <CardTitle className="min-w-0 text-lg font-semibold text-foreground">
            <button
              type="button"
              onClick={() => setEditSquadName(true)}
              className="block max-w-full whitespace-nowrap truncate text-left cursor-text"
            >
              {squad.name}
            </button>
          </CardTitle>
        )}
        <div className="flex items-center gap-1.5 shrink-0">
        <StatusLabel status={squad.status} />
        {squad.safetyTeam && (
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                aria-label="Sicherheitstrupp"
                className="size-5 shrink-0 rounded-full flex items-center justify-center bg-primary text-primary-foreground"
              >
                <ShieldIcon className="size-3" strokeWidth={2.5} />
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>Sicherheitstrupp</p>
            </TooltipContent>
          </Tooltip>
        )}
        </div>
      </div>
      {!readOnly && (
        <SquadOptionsMenu squad={squad} setEditSquadName={setEditSquadName} />
      )}
    </CardHeader>
  );
};
