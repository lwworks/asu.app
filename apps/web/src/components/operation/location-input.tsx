import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/cn";
import { LocateFixedIcon } from "lucide-react";
import { useLocate, type LocationValue } from "./use-locate";

export type { LocationValue };

export const LocateButton = ({
  locate,
  locating,
  className,
}: {
  locate: () => void;
  locating: boolean;
  className?: string;
}) => (
  <button
    type="button"
    onClick={locate}
    // Don't blur a field being edited next to it.
    onMouseDown={(e) => e.preventDefault()}
    disabled={locating}
    title="Aktuellen Standort verwenden"
    aria-label="Aktuellen Standort verwenden"
    className={cn(
      "flex w-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:cursor-default",
      className
    )}
  >
    {locating ? <Spinner /> : <LocateFixedIcon className="size-4" />}
  </button>
);

/**
 * Einsatzort: free-text address, or the device position turned into an
 * address. Typing drops the coordinates, since they no longer match.
 */
export const LocationInput = ({
  id,
  value,
  onChange,
  disabled,
  placeholder = "Adresse",
}: {
  id: string;
  value: LocationValue;
  onChange: (value: LocationValue) => void;
  disabled?: boolean;
  placeholder?: string;
}) => {
  const { locate, locating } = useLocate(onChange);

  return (
    <div className="relative">
      <Input
        id={id}
        value={value.text}
        onChange={(e) => onChange({ text: e.target.value })}
        placeholder={placeholder}
        autoComplete="off"
        disabled={disabled || locating}
        className="pr-10"
      />
      {!disabled && (
        <LocateButton
          locate={locate}
          locating={locating}
          className="absolute inset-y-0 right-0 rounded-l-none"
        />
      )}
    </div>
  );
};
