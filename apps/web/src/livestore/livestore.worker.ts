import { makeWorker } from "@livestore/adapter-web/worker";
import { makeCfSync } from "@livestore/sync-cf";
import { FATAL_ERROR_CHANNEL, isFatalLivestoreError } from "./fatal-errors.ts";
import { schema } from "./schema/index.ts";

// Forward fatal leader errors to the app (see fatal-errors.ts).
const fatalErrors = new BroadcastChannel(FATAL_ERROR_CHANNEL);
const consoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  consoleError(...args);
  const message = args.map(String).join(" ");
  if (isFatalLivestoreError(message)) fatalErrors.postMessage(message);
};

makeWorker({
  schema,
  sync: {
    backend: makeCfSync({ url: import.meta.env.VITE_SYNC_URL }),
    // Let new devices pull settings before the first operation. Keep offline startup bounded.
    initialSyncOptions: { _tag: "Blocking", timeout: 3000 },
  },
});
