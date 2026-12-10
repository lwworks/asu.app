import { Button } from "@/components/ui/button";
import { useRouter } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";

/**
 * "Zurück" for full-page flows: goes back in history when there is a previous
 * page in this app, otherwise to `fallback` (default `/`).
 */
export function BackButton({
  fallback = "/einsaetze",
  label = "Zurück",
}: {
  fallback?: string;
  label?: string;
}) {
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="-ml-2 text-muted-foreground hover:text-foreground"
      onClick={() => {
        if (router.history.canGoBack()) router.history.back();
        else router.history.push(fallback);
      }}
    >
      <ArrowLeftIcon aria-hidden="true" />
      {label}
    </Button>
  );
}
