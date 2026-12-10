/* eslint-disable unicorn/no-process-exit */
import { livestoreDevtoolsPlugin } from "@livestore/devtools-vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : 60_001,
    // Docs (apps/site, `pnpm --filter @asu/site dev`) under the same origin,
    // like the /docs rewrite in production.
    proxy: { "/docs": "http://localhost:4321" },
  },
  worker: { format: "es" },
  // Lets open tabs detect a newer deploy (src/lib/app-version.ts)
  define: { __APP_BUILD__: JSON.stringify(Date.now()) },
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      verboseFileRoutes: false,
    }),
    livestoreDevtoolsPlugin({ schemaPath: "./src/livestore/schema/index.ts" }),
    tailwindcss(),
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
