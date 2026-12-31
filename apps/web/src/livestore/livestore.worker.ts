import { makeWorker } from "@livestore/adapter-web/worker";
import { makeCfSync } from "@livestore/sync-cf";
import { FATAL_ERROR_CHANNEL, isFatalLivestoreError } from "./fatal-errors.ts";
import { forcesEvents } from "./schema/force.ts";
import { orgSettingsEvents } from "./schema/org-settings.ts";
import { schema } from "./schema/index.ts";

// Forward fatal leader errors to the app (see fatal-errors.ts).
const fatalErrors = new BroadcastChannel(FATAL_ERROR_CHANNEL);
const consoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  consoleError(...args);
  const message = args.map(String).join(" ");
  if (isFatalLivestoreError(message)) fatalErrors.postMessage(message);
};

const restricted = new Set(
  [...Object.values(forcesEvents), ...Object.values(orgSettingsEvents)].map(({ name }) => String(name))
);
const sync = makeCfSync({
  url: import.meta.env.VITE_SYNC_URL,
  isRestricted: (name) => restricted.has(name),
});

makeWorker({
  schema,
  sync: {
    // The remote log is shared by the organization. Only the local store includes the user ID.
    backend: (args) => sync({ ...args, storeId: args.storeId.split("_")[0] }),
    // Let new devices pull settings before the first operation. Keep offline startup bounded.
    initialSyncOptions: { _tag: "Blocking", timeout: 3000 },
  },
});
