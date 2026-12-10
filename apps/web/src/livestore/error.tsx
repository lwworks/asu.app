import { IconLoading } from "@/components/visuals/icon-loading";
import { Button } from "@/components/ui/button";
import { requestDatabaseReset } from "./reset";

export const StoreError = ({ error }: { error: string }) => {
  return (
    <div className="w-screen h-screen flex flex-col items-center justify-center pb-16 gap-8">
      <IconLoading className="h-12 text-destructive" />
      <div className="flex flex-col items-center gap-4 max-w-md text-center">
        <p className="text-foreground">
          Die Datenbank konnte nicht geladen werden.
        </p>
        <pre className="text-xs text-muted-foreground whitespace-pre-wrap break-all">
          {error}
        </pre>
        <Button onClick={() => void requestDatabaseReset()}>Datenbank zurücksetzen</Button>
      </div>
    </div>
  );
};
