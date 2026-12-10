// @ts-check
import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// The site is served under asü.app/docs: the app's Vercel project rewrites
// /docs/* to this deployment, so every page and asset lives below /docs.
export default defineConfig({
  site: "https://www.xn--as-yka.app",
  base: "/docs",
  // Output below dist/docs so a static host serving dist/ matches the URLs.
  outDir: "./dist/docs",
  trailingSlash: "ignore",
  integrations: [mdx()],
  vite: { plugins: [tailwindcss()] },
});
