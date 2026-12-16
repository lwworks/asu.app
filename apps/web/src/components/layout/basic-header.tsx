import { Button } from "@/components/ui/button";
import { Logo } from "@/components/visuals/logo";
import { useAuth } from "@/context/auth";
import { useCurrentTime } from "@/context/current-time";
import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ClockIcon, LogOutIcon } from "lucide-react";

export const BasicHeader = () => {
  const { currentTime } = useCurrentTime();
  const { signOut } = useAuth();

  return (
    <header className="border-b px-8">
      <div className="flex items-center justify-between h-16">
        <Link to="/einsaetze">
          <Logo className="h-4 text-foreground" />
        </Link>
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-2">
            <ClockIcon className="size-4 text-highlight" />
            {/* Fixed width: room for the widest time, so ticking seconds don't shift the header. */}
            <div className="grid whitespace-nowrap text-sm text-foreground">
              <span aria-hidden className="invisible col-start-1 row-start-1">
                00.00.0000 00:00:00
              </span>
              <span className="col-start-1 row-start-1">
                {format(currentTime, "dd.MM.yyyy HH:mm:ss")}
              </span>
            </div>
          </div>
          <Button variant="outline" size="icon" onClick={signOut}>
            <LogOutIcon className="size-4" />
          </Button>
        </div>
      </div>
    </header>
  );
};
