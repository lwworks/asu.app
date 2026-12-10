import { Button } from "@/components/ui/button";
import { requestDatabaseReset } from "@/livestore/reset";
import { RotateCcwIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { SettingsPageHeader, SettingsSection } from "../layout";

export function DatabaseSettingsPage() {
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!confirm) return;
    const timeout = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(timeout);
  }, [confirm]);

  return (
    <>
      <SettingsPageHeader
        title="Datenbank"
        description="Die Daten deiner Organisation werden auf diesem Gerät zwischengespeichert."
      />
      <SettingsSection
        title="Datenbank zurücksetzen"
        description="Löscht die lokale Kopie und lädt alle Daten neu vom Server."
        destructive
      >
        {confirm ? (
          <Button variant="destructive" onClick={() => void requestDatabaseReset()}>
            <RotateCcwIcon />
            Zurücksetzen bestätigen
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setConfirm(true)}>
            <RotateCcwIcon />
            Datenbank zurücksetzen
          </Button>
        )}
      </SettingsSection>
    </>
  );
}
