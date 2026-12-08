import {
  AlertSoundSetting,
  FontSizeSetting,
  ModeSetting,
  SquadOrderSetting,
  ThemeSetting,
} from "../display-settings";
import { SettingsPageHeader, SettingsSection } from "../layout";

export function DisplaySettingsPage() {
  return (
    <>
      <SettingsPageHeader
        title="Darstellung"
        description="Diese Einstellungen gelten nur auf diesem Gerät. Du erreichst sie auch während eines Einsatzes über das Regler-Symbol oben rechts."
      />
      <div className="space-y-6">
        <SettingsSection title="Einsatz">
          <div className="space-y-6">
            <AlertSoundSetting />
            <SquadOrderSetting />
          </div>
        </SettingsSection>
        <SettingsSection title="Gerät & Anzeige">
          <div className="space-y-6">
            <ModeSetting />
            <ThemeSetting />
            <FontSizeSetting />
          </div>
        </SettingsSection>
      </div>
    </>
  );
}
