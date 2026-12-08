import { AuthGate } from "@/context/auth";
import { OrgProvider, OrgGate, useOrg } from "@/context/org";
import { CurrentTimeProvider } from "@/context/current-time";
import { Livestore } from "@/livestore";
import { FirstStepsChecklist } from "@/components/onboarding/first-steps";
import { RedirectToSignIn } from "@/components/auth/redirect-to-sign-in";
import { Outlet, Navigate } from "@tanstack/react-router";

function AppShell() {
  const { currentOrg, syncToken } = useOrg();

  return (
    <Livestore orgId={currentOrg!.orgId} syncToken={syncToken!}>
      <Outlet />
      <FirstStepsChecklist />
    </Livestore>
  );
}

export const Route = createFileRoute({
  component: () => (
    <AuthGate fallback={<RedirectToSignIn />}>
      <OrgProvider>
        <CurrentTimeProvider>
          <OrgGate fallback={<Navigate to="/willkommen" replace />}>
            <AppShell />
          </OrgGate>
        </CurrentTimeProvider>
      </OrgProvider>
    </AuthGate>
  ),
});
