import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { listPendingInvites, type PendingInvite } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useAuth } from "./auth";

export type Org = {
  orgId: string;
  name: string;
  slug: string;
  role: string;
  logoUrl: string | null;
};

type OrgContextValue = {
  orgs: Org[];
  currentOrg: Org | null;
  syncToken: string | null;
  isLoading: boolean;
  /**
   * True when the org list couldn't be loaded (e.g. offline) and there is no
   * cached copy. Distinguishes "no network" from "user has no orgs".
   */
  loadFailed: boolean;
  /** Retries the initial org load (after `loadFailed`). */
  retryLoad: () => void;
  /**
   * Makes `orgId` the current org. Works for orgs that were just created or
   * joined (re-fetches the org list if `orgId` isn't known yet). Throws if the
   * user isn't a member of that org.
   */
  switchOrg: (orgId: string) => Promise<void>;
  refreshOrgs: () => Promise<Org[] | undefined>;
  clearCurrentOrg: () => void;
  /** Open invites for the signed-in user's email (orgs they're not in yet). */
  pendingInvites: PendingInvite[];
  refreshPendingInvites: () => Promise<PendingInvite[]>;
};

const OrgContext = createContext<OrgContextValue | null>(null);

const AUTH_URL = import.meta.env.VITE_AUTH_URL;
const CURRENT_ORG_KEY = "asu-current-org-id";
/** Minimum time between background refreshes of pending invites. */
const PENDING_REFRESH_INTERVAL_MS = 60_000;

/**
 * Remembers which org to open. Pages outside the app shell (onboarding,
 * invite page) have their own OrgProvider; the app's provider reads this
 * when it mounts, so `switchOrg` there carries over to `/`.
 */
function rememberCurrentOrg(orgId: string) {
  try {
    localStorage.setItem(CURRENT_ORG_KEY, orgId);
  } catch {
    // Storage unavailable (private mode) — the first org is used instead.
  }
}

const orgsCacheKey = (userId: string) => `asu-orgs:${userId}`;

/** Last known org list per user, so the app still opens without network. */
function cacheOrgs(userId: string, orgs: Org[]) {
  try {
    localStorage.setItem(orgsCacheKey(userId), JSON.stringify(orgs));
  } catch {
    // ignore
  }
}

function readCachedOrgs(userId: string): Org[] | null {
  try {
    const raw = localStorage.getItem(orgsCacheKey(userId));
    return raw ? (JSON.parse(raw) as Org[]) : null;
  } catch {
    return null;
  }
}

function readRememberedOrg(): string | null {
  try {
    return localStorage.getItem(CURRENT_ORG_KEY);
  } catch {
    return null;
  }
}

export function OrgProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  // `user` is a fresh object on every auth render; only react to real changes.
  const userId = user?.id ?? null;
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [currentOrg, setCurrentOrg] = useState<Org | null>(null);
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const orgsRef = useRef<Org[]>([]);
  const userIdRef = useRef<string | null>(userId);
  userIdRef.current = userId;
  const pendingFetchedAt = useRef(0);

  const fetchSyncToken = useCallback(async (orgId: string) => {
    const res = await fetch(
      `${AUTH_URL}/api/sync-token?orgId=${encodeURIComponent(orgId)}`,
      { credentials: "include" }
    ).catch(() => null);
    if (!res?.ok) return null;
    const data = await res.json();
    return data.token as string;
  }, []);

  const refreshOrgs = useCallback(async () => {
    const res = await fetch(`${AUTH_URL}/api/orgs`, {
      credentials: "include",
    }).catch(() => null);
    if (!res?.ok) return;
    const data = (await res.json()) as Org[];
    if (userIdRef.current) cacheOrgs(userIdRef.current, data);
    orgsRef.current = data;
    setOrgs(data);
    setCurrentOrg((prev) =>
      prev ? (data.find((o) => o.orgId === prev.orgId) ?? prev) : prev
    );
    return data;
  }, []);

  const refreshPendingInvites = useCallback(async () => {
    try {
      const data = await listPendingInvites();
      pendingFetchedAt.current = Date.now();
      setPendingInvites(data);
      return data;
    } catch {
      // Not critical — keep showing what we had.
      return [];
    }
  }, []);

  const clearCurrentOrg = useCallback(() => {
    setCurrentOrg(null);
    setSyncToken(null);
    try {
      localStorage.removeItem(CURRENT_ORG_KEY);
    } catch {
      // ignore
    }
  }, []);

  const switchOrg = useCallback(
    async (orgId: string) => {
      let org = orgsRef.current.find((o) => o.orgId === orgId);
      if (!org) {
        const fresh = await refreshOrgs();
        org = fresh?.find((o) => o.orgId === orgId);
      }
      if (!org) throw new Error("Organisation nicht gefunden.");
      const token = await fetchSyncToken(orgId);
      setCurrentOrg(org);
      setSyncToken(token);
      rememberCurrentOrg(orgId);
    },
    [fetchSyncToken, refreshOrgs]
  );

  // Load orgs + pending invites on user change
  useEffect(() => {
    if (!userId) {
      orgsRef.current = [];
      setOrgs([]);
      setCurrentOrg(null);
      setSyncToken(null);
      setPendingInvites([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setIsLoading(true);
      setLoadFailed(false);
      const [fresh] = await Promise.all([refreshOrgs(), refreshPendingInvites()]);
      if (cancelled) return;
      let data = fresh;
      if (!data) {
        // Network/server failure — fall back to the last known org list
        // instead of treating the user as having no orgs.
        const cached = readCachedOrgs(userId);
        if (!cached) {
          setLoadFailed(true);
          setIsLoading(false);
          return;
        }
        data = cached;
        orgsRef.current = cached;
        setOrgs(cached);
      }
      if (data.length === 0) {
        setIsLoading(false);
        return;
      }

      const savedOrgId = readRememberedOrg();
      const targetOrg = data.find((o) => o.orgId === savedOrgId) ?? data[0];

      const token = await fetchSyncToken(targetOrg.orgId);
      if (cancelled) return;
      setCurrentOrg(targetOrg);
      setSyncToken(token);
      setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, loadAttempt, refreshOrgs, refreshPendingInvites, fetchSyncToken]);

  // Invites can arrive while the app is open: re-check when the tab regains
  // focus (throttled).
  useEffect(() => {
    if (!userId) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - pendingFetchedAt.current < PENDING_REFRESH_INTERVAL_MS)
        return;
      void refreshPendingInvites();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId, refreshPendingInvites]);

  return (
    <OrgContext.Provider
      value={{
        orgs,
        currentOrg,
        syncToken,
        isLoading,
        loadFailed,
        retryLoad: () => setLoadAttempt((n) => n + 1),
        switchOrg,
        refreshOrgs,
        clearCurrentOrg,
        pendingInvites,
        refreshPendingInvites,
      }}
    >
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg() {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error("useOrg must be used within OrgProvider");
  return ctx;
}

export function OrgGate({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) {
  const { currentOrg, isLoading, loadFailed, retryLoad } = useOrg();
  if (isLoading) return null;
  if (!currentOrg && loadFailed) return <OrgLoadFailed onRetry={retryLoad} />;
  if (!currentOrg) return fallback;
  return children;
}

function OrgLoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-4 text-center">
        <h1 className="text-xl font-bold text-foreground">
          Keine Verbindung zum Server
        </h1>
        <p className="text-sm text-muted-foreground">
          Deine Organisationen konnten nicht geladen werden. Prüfe deine
          Internetverbindung und versuche es erneut.
        </p>
        <Button onClick={onRetry} className="w-full">
          Erneut versuchen
        </Button>
      </div>
    </div>
  );
}
