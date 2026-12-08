import { AuthGate } from "@/context/auth";
import { OrgProvider } from "@/context/org";
import { CurrentTimeProvider } from "@/context/current-time";
import { RedirectToSignIn } from "@/components/auth/redirect-to-sign-in";
import { Outlet } from "@tanstack/react-router";

export const Route = createFileRoute({
  component: () => (
    <AuthGate fallback={<RedirectToSignIn />}>
      <OrgProvider>
        <CurrentTimeProvider>
          <Outlet />
        </CurrentTimeProvider>
      </OrgProvider>
    </AuthGate>
  ),
});
