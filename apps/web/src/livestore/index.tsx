import LiveStoreWorker from "@/livestore/livestore.worker.ts?worker";
import OpfsCleanupWorker from "@/livestore/opfs-cleanup.worker.ts?worker";
import { schema } from "@/livestore/schema/index.ts";
import { makePersistedAdapter } from "@livestore/adapter-web";
import LiveStoreSharedWorker from "@livestore/adapter-web/shared-worker?sharedworker";
import { LiveStoreProvider } from "@livestore/react";
import { useEffect, useMemo, useState } from "react";
import { unstable_batchedUpdates as batchUpdates } from "react-dom";
import { StoreError } from "./error";
import { FATAL_ERROR_CHANNEL } from "./fatal-errors";
import {
  databaseResetRequested,
  listenForResetInOtherTabs,
  registerStoreStop,
} from "./reset";
import { Loading } from "./loading";
import { ThemeSync } from "@/components/layout/theme-sync";

let cleanup: Promise<void> | undefined;

/**
 * Releases OPFS pool slots of outdated state databases before LiveStore
 * boots (see opfs-cleanup.worker.ts). Runs once per page load.
 */
const cleanupOpfs = () => {
  cleanup ??= new Promise<void>((resolve) => {
    let worker: Worker;
    try {
      worker = new OpfsCleanupWorker();
    } catch {
      return resolve();
    }
    const done = () => {
      worker.terminate();
      resolve();
    };
    const timeout = setTimeout(done, 3000);
    worker.onmessage = (event: MessageEvent<{ released: string[] }>) => {
      clearTimeout(timeout);
      if (event.data.released.length > 0) {
        console.info("Released outdated LiveStore state files", event.data.released);
      }
      done();
    };
    worker.onerror = () => {
      clearTimeout(timeout);
      done();
    };
    worker.postMessage({
      currentStateFile: `state${schema.state.sqlite.hash}.db`,
    });
  });
  return cleanup;
};

type Props = {
  children: React.ReactNode;
  userId: string;
  orgId: string;
  syncToken: string;
};

export const Livestore = ({ children, userId, orgId, syncToken }: Props) => {
  // Scope OPFS, shared workers and pending events to the signed-in account.
  const storeId = `${orgId}_${userId}`;
  const adapter = useMemo(() => {
    const resetFromUrl =
      import.meta.env.DEV &&
      new URLSearchParams(window.location.search).get("reset") !== null;
    const resetPersistence = resetFromUrl || databaseResetRequested;

    if (resetFromUrl) {
      const searchParams = new URLSearchParams(window.location.search);
      searchParams.delete("reset");
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}?${searchParams.toString()}`
      );
    }

    return makePersistedAdapter({
      storage: { type: "opfs" },
      worker: LiveStoreWorker,
      sharedWorker: LiveStoreSharedWorker,
      resetPersistence,
    });
  }, []);

  const syncPayload = useMemo(() => ({ authToken: syncToken, userId }), [syncToken, userId]);

  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    cleanupOpfs().then(() => active && setReady(true));
    return () => {
      active = false;
    };
  }, []);

  const [fatalError, setFatalError] = useState<string | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(FATAL_ERROR_CHANNEL);
    channel.onmessage = (event: MessageEvent<unknown>) =>
      setFatalError(String(event.data));
    return () => channel.close();
  }, []);

  // Unmounting the provider shuts the store down and frees its OPFS files
  // for a database reset (see reset.ts).
  const [stopped, setStopped] = useState(false);
  useEffect(
    () =>
      registerStoreStop(async () => {
        setStopped(true);
        await new Promise((resolve) => setTimeout(resolve, 500));
      }),
    []
  );
  useEffect(() => listenForResetInOtherTabs(() => setStopped(true)), []);

  if (stopped) return <Loading stage="loading" />;
  if (fatalError) return <StoreError error={fatalError} />;
  if (!ready) return <Loading stage="loading" />;

  return (
    <LiveStoreProvider
      key={storeId}
      schema={schema}
      adapter={adapter}
      renderLoading={(_) => <Loading stage={_.stage} />}
      renderError={(_) => <StoreError error={String(_)} />}
      batchUpdates={batchUpdates}
      storeId={storeId}
      syncPayload={syncPayload}
    >
      <ThemeSync />
      {children}
    </LiveStoreProvider>
  );
};
