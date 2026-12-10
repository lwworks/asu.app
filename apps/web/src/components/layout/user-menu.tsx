import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/user/avatar";
import { useAuth } from "@/context/auth";
import { Link } from "@tanstack/react-router";
import {
  BuildingIcon,
  LogOutIcon,
  SlidersHorizontalIcon,
  UserIcon,
} from "lucide-react";
import { useState } from "react";
import { UiSettingsDrawer } from "./ui-settings-drawer";

export const UserMenu = () => {
  const { user, signOut } = useAuth();
  const [displaySettingsOpen, setDisplaySettingsOpen] = useState(false);
  if (!user) return null;

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="ml-2 rounded-full"
          aria-label="Konto"
        >
          <UserAvatar name={user.name} image={user.image} size="md" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60"
        // Don't pull focus back to the avatar while the drawer takes over
        onCloseAutoFocus={(event) => {
          if (displaySettingsOpen) event.preventDefault();
        }}
      >
        <DropdownMenuLabel className="flex items-center gap-3 font-normal">
          <UserAvatar name={user.name} image={user.image} size="lg" />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-foreground">
              {user.name}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {user.email}
            </div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setDisplaySettingsOpen(true)}>
          <SlidersHorizontalIcon />
          Darstellung
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/einstellungen/profil">
            <UserIcon />
            Profil
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/einstellungen/organisation">
            <BuildingIcon />
            Organisation
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOutIcon />
          Abmelden
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <UiSettingsDrawer
      open={displaySettingsOpen}
      onOpenChange={setDisplaySettingsOpen}
    />
    </>
  );
};
