import { useAuth } from "@/context/auth";
import { useOrg } from "@/context/org";
import { monitoringRules$ } from "@/livestore/queries/org-settings";
import type { RuleReceipt } from "@asu/shared";
import { ruleCache, validReceipt, type StartRules } from "./rule-cache";
import { useStore } from "@livestore/react";
import { useCallback, useEffect, useMemo, useState } from "react";

async function fetchReceipt(
  params: URLSearchParams
): Promise<RuleReceipt | null> {
  const signal = AbortSignal.timeout(3000);
  const auth = await fetch(
    `${import.meta.env.VITE_AUTH_URL}/api/sync-token?orgId=${encodeURIComponent(params.get("storeId")!)}`,
    { credentials: "include", cache: "no-store", signal }
  );
  if (auth.status === 401 || auth.status === 403) return null;
  if (!auth.ok) throw new Error("Sync unavailable");
  const { token } = await auth.json();
  const base = import.meta.env.VITE_SYNC_URL.replace(/^ws/i, "http").replace(
    /\/$/,
    ""
  );
  const response = await fetch(`${base}/rules?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal,
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error("Rules unavailable");
  const value = await response.json();
  if (!validReceipt(value)) throw new Error("Invalid rules");
  return value;
}

export function useVerifiedRules() {
  const { user } = useAuth();
  const { currentOrg } = useOrg();
  const { store } = useStore();
  const settings = store.useQuery(monitoringRules$);
  const storeId = currentOrg?.orgId;
  const userId = user?.id;
  const clientId = store.clientId;
  const scope = useMemo(() => {
    if (!storeId || !userId || !clientId) return null;
    const params = new URLSearchParams({ storeId, userId, clientId });
    const key = "asu:verified-rules:" + params;
    return { params, key, cache: ruleCache(key), active: false };
  }, [storeId, userId, clientId]);
  const [status, setStatus] = useState<{
    scope: typeof scope;
    rules: StartRules | null;
  }>();

  const refresh = useCallback(async (): Promise<StartRules | null> => {
    if (!scope?.active) return null;
    // Each submission gets a new read, even during a background refresh.
    const rules = await scope.cache.refresh(() =>
      navigator.onLine ? fetchReceipt(scope.params) : Promise.resolve(undefined)
    );
    if (!scope.active) return null;
    setStatus({ scope, rules });
    return rules;
  }, [scope]);

  useEffect(() => {
    if (!scope) return;
    scope.active = true;
    void refresh();
    const onStorage = (event: StorageEvent) => {
      if (event.key === scope.key || event.key === null) {
        setStatus({ scope, rules: scope.cache.cached() });
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      scope.active = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [scope, refresh, settings]);

  return { rules: status?.scope === scope ? status.rules : undefined, refresh };
}
