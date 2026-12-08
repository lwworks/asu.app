import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentTime } from "@/context/current-time";
import { events } from "@/livestore/schema";
import type { Squad } from "@/livestore/schema/operation/squad";
import { useStore } from "@livestore/react";
import {
  ArchiveIcon,
  EllipsisVerticalIcon,
  EyeIcon,
  ShieldIcon,
  ShieldOffIcon,
  TextCursorInputIcon,
} from "lucide-react";

export const SquadOptionsMenu = ({
  squad,
  setEditSquadName,
}: {
  squad: Squad;
  setEditSquadName: (editSquadName: boolean) => void;
}) => {
  const { store } = useStore();
  const { currentTime } = useCurrentTime();

  const handleArchiveSquad = () => {
    store.commit(
      events.squadArchived({ id: squad.id, archivedAt: currentTime })
    );
  };

  const handleToggleSafetyTeam = () => {
    const safetyTeam = !squad.safetyTeam;
    store.commit(events.squadSafetyTeamChanged({ id: squad.id, safetyTeam }));
    store.commit(
      events.squadLogCreatedWithText({
        id: crypto.randomUUID(),
        squadId: squad.id,
        text: safetyTeam
          ? "Als Sicherheitstrupp eingeteilt"
          : "Nicht mehr Sicherheitstrupp",
        timestamp: currentTime,
      })
    );
  };

  const handleEditSquadName = () => {
    setEditSquadName(true);
  };

  const handleCloseAutoFocus = (event: Event) => {
    event.preventDefault();
    document.getElementById("name")?.focus();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-sm">
          <EllipsisVerticalIcon className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        onCloseAutoFocus={handleCloseAutoFocus}
      >
        <DropdownMenuItem disabled>
          <EyeIcon className="size-3.5" />
          <span>Detailansicht öffnen</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleEditSquadName}>
          <TextCursorInputIcon className="size-3.5" />
          <span>Trupp umbenennen</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={squad.status === "ended" || squad.status === "archived"}
          onClick={handleToggleSafetyTeam}
        >
          {squad.safetyTeam ? (
            <ShieldOffIcon className="size-3.5" />
          ) : (
            <ShieldIcon className="size-3.5" />
          )}
          <span>
            {squad.safetyTeam
              ? "Nicht mehr Sicherheitstrupp"
              : "Als Sicherheitstrupp einteilen"}
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={squad.status !== "standby"}
          onClick={handleArchiveSquad}
        >
          <ArchiveIcon className="size-3.5" />
          <span>Trupp archivieren</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
