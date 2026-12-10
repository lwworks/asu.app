import { redirect } from "@tanstack/react-router";

// In production "/" is the website (apps/site); the app starts at /einsaetze.
// Locally and on the app's own domain, send "/" there.
export const Route = createFileRoute({
  beforeLoad: () => {
    throw redirect({ to: "/einsaetze", replace: true });
  },
});
