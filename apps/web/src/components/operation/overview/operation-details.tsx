import { operationStart } from "@/lib/operation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCurrentTime } from "@/context/current-time";
import { cn } from "@/lib/cn";
import { operationSquads$ } from "@/livestore/queries/operation/squads";
import { events } from "@/livestore/schema";
import type { Operation } from "@/livestore/schema/operation";
import type { Squad } from "@/livestore/schema/operation/squad";
import { useStore } from "@livestore/react";
import { format, isValid, parse, startOfMinute } from "date-fns";
import { SquareIcon } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { LocateButton } from "../location-input";
import { useLocate, type LocationValue } from "../use-locate";

const DATE_TIME = "dd.MM.yyyy HH:mm";

/**
 * Name, location, radio group and start of an operation as tiles (click to
 * edit), the end in the footer. Every change is logged.
 */
export const OperationDetails = ({ operation }: { operation: Operation }) => {
  const { store } = useStore();
  const { currentTime } = useCurrentTime();
  const squads = store.useQuery(operationSquads$(operation.id)) as Squad[];
  const completed = !!operation.completedAt;

  const log = (text: string, kind: string) =>
    events.operationNoteCreated({
      id: crypto.randomUUID(),
      operationId: operation.id,
      text,
      timestamp: currentTime,
      kind,
    });

  const saveName = (value: string) => {
    const next = value.trim();
    const previous = operation.description.trim();
    if (next === previous) return null;
    store.commit(
      events.operationDescriptionUpdated({ id: operation.id, description: next }),
      log(
        next ? `Bezeichnung geändert: ${next}` : "Bezeichnung entfernt",
        "description"
      )
    );
    return null;
  };

  const saveLocation = ({ text, lat, lng }: LocationValue) => {
    const next = text.trim();
    const previous = operation.location ?? "";
    if (
      next === previous &&
      (lat ?? null) === operation.locationLat &&
      (lng ?? null) === operation.locationLng
    ) {
      return null;
    }
    store.commit(
      events.operationLocationSet({ id: operation.id, location: next, lat, lng }),
      log(
        next ? `Einsatzort geändert: ${next}` : "Einsatzort entfernt",
        "location"
      )
    );
    return null;
  };

  const saveRadioGroup = (value: string) => {
    const next = value.trim();
    if (next === (operation.radioGroup ?? "")) return null;
    store.commit(
      events.radioGroupSet({ id: operation.id, radioGroup: next }),
      log(
        next ? `Rufgruppe geändert: ${next}` : "Rufgruppe entfernt",
        "radio-group"
      )
    );
    return null;
  };

  // The start can't move behind the first squad or into the future.
  const firstSquadAt = squads.reduce<Date | null>(
    (first, squad) =>
      !first || squad.createdAt < first ? squad.createdAt : first,
    null
  );
  const saveStart = (value: string) => {
    const start = operationStart(operation);
    if (value.trim() === format(start, DATE_TIME)) return null;
    const next = parse(value.trim(), DATE_TIME, new Date());
    if (!isValid(next)) return `Bitte im Format ${DATE_TIME} eingeben.`;
    if (next > currentTime) return "Der Einsatzbeginn darf nicht in der Zukunft liegen.";
    if (firstSquadAt && next > firstSquadAt) {
      return `Der Einsatzbeginn darf nicht nach dem ersten Trupp (${format(startOfMinute(firstSquadAt), DATE_TIME)}) liegen.`;
    }
    store.commit(
      events.operationStartTimeUpdated({ id: operation.id, startedAt: next }),
      log(
        `Einsatzbeginn geändert: ${format(next, DATE_TIME)}`,
        "start-time"
      )
    );
    return null;
  };

  const { locate, locating } = useLocate(saveLocation);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Einsatzdetails</CardTitle>
      </CardHeader>
      <CardContent className="bg-card-frame p-2 grid grid-cols-3 gap-2">
        <EditableTile
          label="Bezeichnung"
          value={operation.description}
          onSave={saveName}
          placeholder="B3 Oerel"
        />
        {/* Remount on change, so a located address ends editing. */}
        <EditableTile
          key={operation.location ?? ""}
          label="Einsatzort"
          value={operation.location ?? ""}
          display={operation.location && <Address value={operation.location} />}
          // Unchanged text keeps the coordinates from locating.
          onSave={(text) =>
            text.trim() === (operation.location ?? "")
              ? null
              : saveLocation({ text })
          }
          placeholder="Adresse"
          busy={locating}
          action={<LocateButton locate={locate} locating={locating} />}
        />
        <EditableTile
          label="Rufgruppe"
          value={operation.radioGroup ?? ""}
          onSave={saveRadioGroup}
          editable={!completed}
        />
      </CardContent>
      <CardFooter className="py-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <TimeField
          key={operationStart(operation).getTime()}
          label="Einsatzbeginn"
          value={operationStart(operation)}
          onSave={saveStart}
          disabled={completed}
        />
        {operation.completedAt ? (
          <TimeField
            label="Einsatzende"
            value={operation.completedAt}
            disabled
          />
        ) : (
          <EndOperationForm operation={operation} squads={squads} />
        )}
      </CardFooter>
    </Card>
  );
};

/**
 * KPI-style tile whose value turns into an input on click. Enter or leaving
 * the field saves, Escape cancels. `onSave` returns an error message to keep
 * editing.
 */
const EditableTile = ({
  label,
  value,
  display,
  onSave,
  editable = true,
  placeholder,
  mono,
  busy,
  action,
}: {
  label: string;
  value: string;
  /** Shown instead of `value` when not editing. */
  display?: ReactNode;
  onSave: (value: string) => string | null;
  editable?: boolean;
  placeholder?: string;
  mono?: boolean;
  busy?: boolean;
  action?: ReactNode;
}) => {
  const [draft, setDraft] = useState<string | null>(null);
  // Enter closes the field, which can still fire a blur: save only once.
  const closedRef = useRef(false);

  const edit = () => {
    closedRef.current = false;
    setDraft(value);
  };
  const cancel = () => {
    closedRef.current = true;
    setDraft(null);
  };
  const commit = () => {
    if (draft === null || closedRef.current) return;
    const error = onSave(draft);
    if (error) {
      toast.error(error);
      return;
    }
    closedRef.current = true;
    setDraft(null);
  };

  return (
    <div className="min-w-0 rounded-lg border bg-card shadow-sm px-4 py-4">
      <div className="flex h-9 items-center gap-1">
        {draft !== null ? (
          <input
            autoFocus
            aria-label={label}
            value={draft}
            placeholder={placeholder}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") cancel();
            }}
            className={cn(
              "min-w-0 flex-1 bg-transparent py-1 text-base font-medium text-foreground outline-none",
              mono && "font-mono"
            )}
          />
        ) : (
          <button
            type="button"
            disabled={!editable || busy}
            onClick={edit}
            title={value || undefined}
            className={cn(
              "min-w-0 flex-1 truncate py-1 text-left text-base font-medium text-foreground enabled:cursor-text",
              mono && "font-mono"
            )}
          >
            {display ||
              value || (
                <span className="font-mono text-3xl text-muted-foreground">–</span>
              )}
          </button>
        )}
        {editable && action}
      </div>
      <div className="mt-1.5 truncate text-xs uppercase tracking-wider text-muted-foreground/70">
        {label}
      </div>
    </div>
  );
};

const EndOperationForm = ({
  operation,
  squads,
}: {
  operation: Operation;
  squads: Squad[];
}) => {
  const { store } = useStore();
  const { currentTime } = useCurrentTime();

  // Follows the current time until the user edits the field.
  const [editedEndTime, setEditedEndTime] = useState<string | null>(null);
  const endTimeInput = editedEndTime ?? format(currentTime, DATE_TIME);
  const [showConfirm, setShowConfirm] = useState(false);

  const activeSquads = squads.filter(
    (s) => s.startedAt && s.status !== "ended" && s.status !== "archived"
  );
  const isBlocked = activeSquads.length > 0;

  const lastSquadEndedAt = squads.reduce<Date | null>((latest, squad) => {
    if (!squad.endedAt) return latest;
    if (!latest || squad.endedAt > latest) return squad.endedAt;
    return latest;
  }, null);
  // The input has minute precision, so compare against the minute of the
  // last squad end (15:24:31 → 15:24).
  const latestSquadEndTime =
    lastSquadEndedAt && startOfMinute(lastSquadEndedAt);

  const parsedEndTime = parse(endTimeInput, DATE_TIME, new Date());
  const isValidTime =
    !isNaN(parsedEndTime.getTime()) &&
    (!latestSquadEndTime || parsedEndTime >= latestSquadEndTime);

  const handleCompleteOperation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBlocked || !isValidTime) return;
    store.commit(
      events.operationCompleted({
        id: operation.id,
        // Same minute as the last squad end: don't end before it
        completedAt:
          lastSquadEndedAt && lastSquadEndedAt > parsedEndTime
            ? lastSquadEndedAt
            : parsedEndTime,
      })
    );
  };

  const handleFirstClick = () => {
    setShowConfirm(true);
    setTimeout(() => setShowConfirm(false), 3000);
  };

  return (
    <div className="flex flex-col items-end">
      <form className="flex gap-2 items-center" onSubmit={handleCompleteOperation}>
        <label htmlFor="completed-at" className="text-sm text-muted-foreground">
          Einsatzende
        </label>
        <Input
          id="completed-at"
          className="w-40 shrink-0"
          value={endTimeInput}
          onChange={(e) => {
            setEditedEndTime(e.target.value);
            setShowConfirm(false);
          }}
          disabled={isBlocked}
          placeholder={DATE_TIME}
        />
        <div className="relative">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleFirstClick}
            disabled={isBlocked || !isValidTime}
          >
            <SquareIcon className="size-3.5" />
            <span>Einsatz beenden</span>
          </Button>
          {showConfirm && (
            <div className="absolute inset-0 bg-card rounded-md overflow-hidden">
              <div className="bg-foreground/4">
                <Button
                  type="submit"
                  variant="destructive"
                  className="w-full"
                  disabled={!isValidTime}
                >
                  <SquareIcon className="size-3.5" />
                  <span>Beenden bestätigen</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </form>
      {isBlocked && (
        <p className="text-sm text-muted-foreground mt-2">
          Erst beenden, wenn alle Trupps ihren Einsatz beendet haben.
        </p>
      )}
      {!isBlocked &&
        !isNaN(parsedEndTime.getTime()) &&
        latestSquadEndTime &&
        parsedEndTime < latestSquadEndTime && (
          <p className="text-sm text-destructive mt-2">
            Das Einsatzende darf nicht vor dem letzten Trupp-Ende (
            {format(latestSquadEndTime, DATE_TIME)}) liegen.
          </p>
        )}
    </div>
  );
};

/** Street on the first line, postal code and city below (split at the first comma). */
const Address = ({ value }: { value: string }) => {
  const [street, ...rest] = value.split(", ");
  if (!rest.length) return <>{value}</>;
  return (
    <span className="block min-w-0">
      <span className="block truncate leading-5">{street}</span>
      <span className="block truncate text-sm leading-4 font-normal text-muted-foreground">
        {rest.join(", ")}
      </span>
    </span>
  );
};

/**
 * Date and time in the footer. Enter or leaving the field saves; an invalid
 * value shows a hint and keeps the input.
 */
const TimeField = ({
  label,
  value,
  onSave,
  disabled,
}: {
  label: string;
  value: Date;
  onSave?: (value: string) => string | null;
  disabled?: boolean;
}) => {
  const formatted = format(value, DATE_TIME);
  const [draft, setDraft] = useState(formatted);
  const id = `time-${label.toLowerCase()}`;

  const commit = () => {
    if (!onSave || draft === formatted) return;
    const error = onSave(draft);
    if (error) toast.error(error);
  };

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </label>
      <Input
        id={id}
        className="w-40"
        value={disabled ? formatted : draft}
        disabled={disabled}
        placeholder={DATE_TIME}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setDraft(formatted);
        }}
      />
    </div>
  );
};
