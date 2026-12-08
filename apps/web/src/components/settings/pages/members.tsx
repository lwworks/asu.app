import { useOrg } from "@/context/org";
import { SettingsPageHeader } from "../layout";
import { MembersCard } from "../members-card";

export function MembersSettingsPage() {
  const { currentOrg } = useOrg();
  if (!currentOrg) return null;

  return (
    <>
      <SettingsPageHeader
        title="Mitglieder"
        description={
          <>
            Alle Personen mit Zugriff auf{" "}
            <span className="text-foreground">{currentOrg.name}</span>.
          </>
        }
      />
      <MembersCard
        key={currentOrg.orgId}
        orgId={currentOrg.orgId}
        isAdmin={currentOrg.role === "admin"}
      />
    </>
  );
}
