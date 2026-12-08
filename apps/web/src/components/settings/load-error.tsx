import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { AlertCircleIcon, RotateCwIcon } from "lucide-react";

export function LoadError({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm sm:flex-row sm:items-center",
        className
      )}
    >
      <div className="flex flex-1 items-start gap-2 text-foreground">
        <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
        <span>{message}</span>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRetry}
        className="shrink-0"
      >
        <RotateCwIcon />
        Erneut versuchen
      </Button>
    </div>
  );
}
