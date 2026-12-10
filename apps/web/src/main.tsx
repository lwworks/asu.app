import { RouterProvider, createRouter } from "@tanstack/react-router";

import { createRoot } from "react-dom/client";
import "./index.css";

// Import the generated route tree
import { NotFoundPage } from "./components/pages/not-found";
import { watchAppVersion } from "./lib/app-version";
import { routeTree } from "./routeTree.gen";

// The app's own Vercel domain is only the rewrite target behind
// www.asü.app. Browsers that land there directly move over, so sessions and
// local data live on one origin.
if (location.hostname === "app.xn--as-yka.app") {
  location.replace(
    `https://www.xn--as-yka.app${location.pathname}${location.search}${location.hash}`
  );
}

watchAppVersion();

// Create a new router instance
const router = createRouter({
  routeTree,
  defaultNotFoundComponent: NotFoundPage,
});

// Register the router instance for type safety
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <RouterProvider router={router} />
);
