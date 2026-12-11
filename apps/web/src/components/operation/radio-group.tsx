import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCurrentTime } from "@/context/current-time";
import { cn } from "@/lib/cn";
import { events } from "@/livestore/schema";
import type { Operation } from "@/livestore/schema/operation";
import { useStore } from "@livestore/react";
import { RadioTowerIcon } from "lucide-react";
import { useState, type FormEvent } from "react";

/**
 * Current radio group (Rufgruppe) of an operation, shown in the header.
 * Click to edit; read-only once the operation is completed.
 */
export const OperationRadioGroup = ({
  operation,
}: {
  operation: Operation;
}) => {
  const { store } = useStore();
  const { currentTime } = useCurrentTime();
  const [open, setOpen] = useState(false);
  const radioGroup = operation.radioGroup ?? "";
  const readOnly = !!operation.completedAt;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = (
      new FormData(event.currentTarget).get("radio-group") as string
    ).trim();
    setOpen(false);
    if (next === radioGroup) return;
    store.commit(
      events.radioGroupSet({ id: operation.id, radioGroup: next })
    );
    store.commit(
      events.operationNoteCreated({
        id: crypto.randomUUID(),
        operationId: operation.id,
        text: next ? `Rufgruppe: ${next}` : "Rufgruppe entfernt",
        timestamp: currentTime,
        kind: "radio-group",
      })
    );
  };

  const display = (
    <>
      <RadioTowerIcon className="size-4 text-highlight" />
      <span
        className={cn(
          "max-w-40 truncate",
          radioGroup ? "font-semibold text-foreground" : "text-muted-foreground"
        )}
      >
        {radioGroup || "Rufgruppe"}
      </span>
    </>
  );

  if (readOnly) {
    if (!radioGroup) return null;
    return (
      <div className="mr-4 flex items-center gap-2 text-sm" title="Rufgruppe">
        {display}
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Rufgruppe bearbeiten"
          className={cn(
            "mr-4 flex h-8 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-sm transition-colors hover:bg-accent",
            !radioGroup && "border-dashed"
          )}
        >
          {display}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            name="radio-group"
            aria-label="Rufgruppe"
            placeholder="Rufgruppe"
            defaultValue={radioGroup}
            autoComplete="off"
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button type="submit">Ok</Button>
        </form>
      </PopoverContent>
    </Popover>
  );
};
