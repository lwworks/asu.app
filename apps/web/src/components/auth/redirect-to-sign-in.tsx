import { safeRedirectPath } from "@/lib/post-auth-redirect";
import { Navigate, useRouterState } from "@tanstack/react-router";
import { useState } from "react";

/**
 * AuthGate fallback: sends signed-out users to `/anmelden` and remembers
 * where they wanted to go (`?redirect=`), so deep links survive the login.
 */
export function RedirectToSignIn() {
  const href = useRouterState({ select: (s) => s.location.href });
  // Captured once: while navigating, the router location already points to
  // `/anmelden` before this component unmounts.
  const [redirect] = useState(() =>
    href === "/" || href === "/einsaetze" ? undefined : safeRedirectPath(href)
  );
  return (
    <Navigate to="/anmelden" search={redirect ? { redirect } : {}} replace />
  );
}
