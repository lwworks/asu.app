import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Inline confirmation step (instead of a modal) for destructive actions.
 * Focuses "Abbrechen" when shown; Escape cancels.
 */
export function InlineConfirm({
  message,
  error,
  confirmLabel,
  loadingText,
  loading,
  onConfirm,
  onCancel,
  stacked = false,
  className,
}: {
  message: ReactNode;
  error?: ReactNode;
  confirmLabel: string;
  loadingText?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Always put the buttons below the message (for longer texts). */
  stacked?: boolean;
  className?: string;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <div
      role="group"
      aria-label="Bestätigung"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !loading) {
          e.stopPropagation();
          onCancel();
        }
      }}
      className={cn(
        "rounded-md border border-destructive/40 bg-destructive/5 p-3 flex flex-col gap-3",
        stacked ? "sm:items-end" : "sm:flex-row sm:items-center",
        className
      )}
    >
      <div className="flex-1 self-stretch space-y-1 text-sm text-muted-foreground">
        <p>{message}</p>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
      </div>
      <div className="flex gap-2 shrink-0">
        <Button
          ref={cancelRef}
          type="button"
          variant="outline"
          size="sm"
          className="flex-1 sm:flex-none"
          onClick={onCancel}
          disabled={loading}
        >
          Abbrechen
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="flex-1 sm:flex-none"
          onClick={onConfirm}
          loading={loading}
          loadingText={loadingText}
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
