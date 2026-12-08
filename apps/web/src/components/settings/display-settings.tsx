import { playAlertTone, unlockAudio } from "@/alerts/sound";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { uiSettings$ } from "@/livestore/queries/ui-settings";
import {
  uiSettingsEvents,
  type FontSize,
  type Mode,
  type SquadOrder,
  type Theme,
} from "@/livestore/schema/ui-settings";
import { useStore } from "@livestore/react";
import {
  ArrowDownAZIcon,
  CircleIcon,
  ClockIcon,
  MonitorIcon,
  MoonIcon,
  PlayIcon,
  SunIcon,
  TabletIcon,
  TabletSmartphoneIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import type { ReactNode } from "react";

/** Display preferences, stored per device (LiveStore client document). */
function useUiSettings() {
  const { store } = useStore();
  const settings = store.useQuery(uiSettings$);
  const update = (value: Partial<typeof settings>) =>
    store.commit(uiSettingsEvents.uiSettingsUpdated(value));
  return [settings, update] as const;
}

function Setting({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label className="leading-tight">{label}</Label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function AlertSoundSetting() {
  const [settings, update] = useUiSettings();
  return (
    <Setting label="Warnton">
      <div className="flex gap-2">
        <ToggleGroup
          value={settings.alertSound === false ? "off" : "on"}
          onValueChange={(v: "on" | "off") =>
            v && update({ alertSound: v === "on" })
          }
          type="single"
          variant="outline"
          className="grow"
        >
          <ToggleGroupItem value="on" className="grow">
            <Volume2Icon className="size-4 opacity-50" />
            <span>An</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="off" className="grow">
            <VolumeXIcon className="size-4 opacity-50" />
            <span>Aus</span>
          </ToggleGroupItem>
        </ToggleGroup>
        <Button
          variant="outline"
          onClick={async () => {
            await unlockAudio();
            playAlertTone();
          }}
        >
          <PlayIcon className="size-4 opacity-50" />
          <span>Testen</span>
        </Button>
      </div>
    </Setting>
  );
}

export function SquadOrderSetting() {
  const [settings, update] = useUiSettings();
  return (
    <Setting label="Trupp-Sortierung">
      <ToggleGroup
        value={settings.squadOrder}
        onValueChange={(v: SquadOrder) => v && update({ squadOrder: v })}
        type="single"
        variant="outline"
        className="w-full"
      >
        <ToggleGroupItem value="status" className="grow">
          <CircleIcon className="size-4 opacity-50" />
          <span>Status</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="createdAt" className="grow">
          <ClockIcon className="size-4 opacity-50" />
          <span>Erstellt</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="alphabetical" className="grow">
          <ArrowDownAZIcon className="size-4 opacity-50" />
          <span>Name</span>
        </ToggleGroupItem>
      </ToggleGroup>
    </Setting>
  );
}

const SOON = "Demnächst";

export function ModeSetting() {
  const [settings, update] = useUiSettings();
  return (
    <Setting label="App-Modus" hint={SOON}>
      <ToggleGroup
        disabled
        value={settings.mode}
        onValueChange={(v: Mode) => v && update({ mode: v })}
        type="single"
        variant="outline"
        className="w-full"
      >
        <ToggleGroupItem value="desktop" className="grow">
          <MonitorIcon className="size-4 opacity-50" />
          <span>Desktop</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="tablet-only" className="grow">
          <TabletIcon className="size-4 opacity-50" />
          <span>Nur Tablet</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="tablet-additional" className="grow">
          <TabletSmartphoneIcon className="size-4 opacity-50" />
          <span>Zusatz-Gerät</span>
        </ToggleGroupItem>
      </ToggleGroup>
    </Setting>
  );
}

export function ThemeSetting() {
  const [settings, update] = useUiSettings();
  return (
    <Setting label="Farbmodus" hint={SOON}>
      <ToggleGroup
        disabled
        value={settings.theme}
        onValueChange={(v: Theme) => v && update({ theme: v })}
        type="single"
        variant="outline"
        className="w-full"
      >
        <ToggleGroupItem value="dark" className="grow">
          <MoonIcon className="size-4 opacity-50" />
          <span>Dunkel</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="light" className="grow">
          <SunIcon className="size-4 opacity-50" />
          <span>Hell</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="system" className="grow">
          <MonitorIcon className="size-4 opacity-50" />
          <span>System</span>
        </ToggleGroupItem>
      </ToggleGroup>
    </Setting>
  );
}

export function FontSizeSetting() {
  const [settings, update] = useUiSettings();
  return (
    <Setting label="Schriftgröße" hint={SOON}>
      <ToggleGroup
        disabled
        value={settings.fontSize}
        onValueChange={(v: FontSize) => v && update({ fontSize: v })}
        type="single"
        variant="outline"
        className="w-full"
      >
        <ToggleGroupItem value="default" className="grow">
          <span>Normal</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="lg" className="grow">
          <span>Groß</span>
        </ToggleGroupItem>
        <ToggleGroupItem value="xl" className="grow">
          <span>Extra groß</span>
        </ToggleGroupItem>
      </ToggleGroup>
    </Setting>
  );
}
