import {
  AlertSoundSetting,
  FontSizeSetting,
  ModeSetting,
  SquadOrderSetting,
  ThemeSetting,
} from "@/components/settings/display-settings";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";

/** Quick access to the display settings while working in an operation. */
export const UiSettingsDrawer = () => {
  return (
    <Drawer direction="right">
      <DrawerTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Darstellung">
          <SlidersHorizontalIcon className="size-4" />
        </Button>
      </DrawerTrigger>
      <DrawerContent className="p-0">
        <DrawerHeader className="px-6 py-4 bg-white/4 border-b flex flex-row items-center justify-between">
          <DrawerTitle className="text-lg">Darstellung</DrawerTitle>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon" aria-label="Schließen">
              <XIcon className="size-4" />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <div className="p-6 border-b space-y-6">
          <AlertSoundSetting />
        </div>
        <div className="p-6 border-b space-y-6">
          <SquadOrderSetting />
        </div>
        <div className="p-6 border-b space-y-6">
          <ModeSetting />
          <ThemeSetting />
          <FontSizeSetting />
        </div>
        <DrawerFooter className="p-6 bg-white/4 border-t">
          <DrawerClose asChild>
            <Button variant="outline" className="w-full" asChild>
              <Link to="/einstellungen/darstellung">
                <span>Alle Einstellungen</span>
                <ArrowRightIcon className="size-4" />
              </Link>
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
};
