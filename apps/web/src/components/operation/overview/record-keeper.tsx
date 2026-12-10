import { useRequest } from "@/components/settings/shared";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/user/avatar";
import { useAuth } from "@/context/auth";
import { useCurrentTime } from "@/context/current-time";
import { useOrg } from "@/context/org";
import { listMembers } from "@/lib/api";
import { events } from "@/livestore/schema";
import type { Operation } from "@/livestore/schema/operation";
import { useStore } from "@livestore/react";
import { UserCheckIcon } from "lucide-react";

/**
 * The record keeper (Überwachende/r) is always a signed-in user: whoever
 * starts the operation, or whoever takes over later.
 */
export const RecordKeeper = ({ operation }: { operation: Operation }) => {
  const { store } = useStore();
  const { user } = useAuth();
  const { currentOrg } = useOrg();
  const { currentTime } = useCurrentTime();

  const isSelf = !!user && operation.recordKeeperId === user.id;
  const otherId = !isSelf ? operation.recordKeeperId : null;
  // Only needed to show another member's avatar.
  const members = useRequest(
    otherId && currentOrg ? `members:${currentOrg.orgId}` : null,
    () => listMembers(currentOrg!.orgId)
  );
  const image = isSelf
    ? user.image
    : members.data?.find((m) => m.userId === otherId)?.image;

  const name = operation.recordKeeper?.trim() ?? "";

  const takeOver = () => {
    if (!user) return;
    store.commit(
      events.recordKeeperAssigned({
        id: operation.id,
        userId: user.id,
        name: user.name,
      })
    );
    store.commit(
      events.operationNoteCreated({
        id: crypto.randomUUID(),
        operationId: operation.id,
        text: `Überwachung übernommen: ${user.name}`,
        timestamp: currentTime,
        kind: "record-keeper",
      })
    );
  };

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      {name ? (
        <>
          <UserAvatar name={name} image={image} size="md" />
          <div className="min-w-0 flex-1 truncate text-base font-medium text-foreground">
            {name}
          </div>
        </>
      ) : (
        <div className="flex-1 font-mono">–</div>
      )}
      {user && !isSelf && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={takeOver}
              aria-label="Überwachung übernehmen"
            >
              <UserCheckIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Überwachung übernehmen</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
};
