/**
 * Resetting the local database: shut LiveStore down (here and in other tabs)
 * so its worker releases the OPFS files, delete them, then reload. Everything
 * synced is pulled again from the server.
 *
 * Deleting while a leader still holds the files fails with
 * NoModificationAllowedError, which is why LiveStore's own reset on boot
 * (`resetPersistence`) is only the fallback.
 */
const RESET_FLAG = "asu-livestore-reset";
const CHANNEL = "asu-livestore-reset";

type ResetMessage = "shutdown" | "done";

let stopStore: (() => Promise<void>) | null = null;

/** Called by the LiveStore wrapper: unmounts the store until reload. */
export const registerStoreStop = (stop: () => Promise<void>) => {
  stopStore = stop;
  return () => {
    if (stopStore === stop) stopStore = null;
  };
};

/** Other tabs: stop on "shutdown", reload once the reset is "done". */
export const listenForResetInOtherTabs = (onShutdown: () => void) => {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (event: MessageEvent<ResetMessage>) => {
    if (event.data === "shutdown") onShutdown();
    if (event.data === "done") window.location.reload();
  };
  return () => channel.close();
};

const broadcast = (message: ResetMessage) => {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(message);
  channel.close();
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Deletes all LiveStore directories, retrying while files are still locked. */
const deleteLocalDatabases = async () => {
  const root = await navigator.storage.getDirectory();
  for (let attempt = 0; attempt < 20; attempt++) {
    let remaining = 0;
    for await (const name of (
      root as unknown as { keys(): AsyncIterable<string> }
    ).keys()) {
      if (!name.startsWith("livestore-")) continue;
      try {
        await root.removeEntry(name, { recursive: true });
      } catch (error) {
        if (error instanceof DOMException && error.name === "NotFoundError") {
          continue;
        }
        remaining++;
      }
    }
    if (remaining === 0) return true;
    await sleep(500);
  }
  return false;
};

export const requestDatabaseReset = async () => {
  broadcast("shutdown");
  await stopStore?.();
  let deleted = false;
  try {
    deleted = await deleteLocalDatabases();
  } catch {
    // Fall through to the reset on boot
  }
  if (!deleted) {
    try {
      sessionStorage.setItem(RESET_FLAG, "1");
    } catch {
      // Without sessionStorage the reload alone has to do
    }
  }
  broadcast("done");
  window.location.reload();
};

/** Read once per page load; true if the reset has to happen on boot. */
export const databaseResetRequested = (() => {
  try {
    const requested = sessionStorage.getItem(RESET_FLAG) !== null;
    sessionStorage.removeItem(RESET_FLAG);
    return requested;
  } catch {
    return false;
  }
})();
