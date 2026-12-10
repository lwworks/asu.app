// @ts-check
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// Website and docs for asü.app. This project owns the domain; its vercel.json
// rewrites the app's paths (/einsaetze, /einstellungen, …) to the app project.
export default defineConfig({
  site: "https://www.xn--as-yka.app",
  trailingSlash: "ignore",
  // React only renders the homepage to static HTML; nothing ships to the client.
  integrations: [mdx(), react(), sitemap()],
  vite: { plugins: [tailwindcss()] },
});
