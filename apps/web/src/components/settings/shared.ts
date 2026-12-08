import { ApiError, type Role } from "@/lib/api";
import { useCallback, useEffect, useRef, useState } from "react";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  member: "Mitglied",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  member: "Kann Einsätze führen und das Personal verwalten.",
  admin:
    "Kann zusätzlich Mitglieder einladen und verwalten sowie die Organisation bearbeiten und löschen.",
};

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** "2026-12-08T…" → "08.12.2026" */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "–" : dateFormat.format(date);
}

/** "Läuft heute ab" / "Läuft morgen ab" / "Läuft ab am 15.12.2026" */
export function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Läuft bald ab";
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round(
    (startOfDay(date) - startOfDay(new Date())) / 86_400_000
  );
  if (diffDays <= 0) return "Läuft heute ab";
  if (diffDays === 1) return "Läuft morgen ab";
  return `Läuft ab am ${dateFormat.format(date)}`;
}

/** Whether the ISO date lies less than `hours` in the future. */
export function isWithinHours(iso: string, hours: number): boolean {
  const ms = new Date(iso).getTime() - Date.now();
  return ms < hours * 60 * 60 * 1000;
}

export type RequestState<T> =
  | { status: "loading"; data?: undefined; error?: undefined }
  | { status: "error"; data?: undefined; error: ApiError }
  | { status: "success"; data: T; error?: undefined };

/**
 * Minimal fetch-state hook. Re-runs whenever `key` changes; pass `null` to
 * skip. `setData` allows optimistic updates after mutations.
 */
export function useRequest<T>(key: string | null, fetcher: () => Promise<T>) {
  const [state, setState] = useState<RequestState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const loadedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    setState((prev) =>
      // Keep showing the current data while revalidating the same key.
      prev.status === "success" && loadedKeyRef.current === key
        ? prev
        : { status: "loading" }
    );
    fetcherRef
      .current()
      .then((data) => {
        if (cancelled) return;
        loadedKeyRef.current = key;
        setState({ status: "success", data });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          status: "error",
          error:
            err instanceof ApiError
              ? err
              : new ApiError(0, "unknown", "Daten konnten nicht geladen werden."),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [key, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback(
    (update: (prev: T) => T) =>
      setState((prev) =>
        prev.status === "success"
          ? { status: "success", data: update(prev.data) }
          : prev
      ),
    []
  );

  return { ...state, reload, setData } as RequestState<T> & {
    reload: () => void;
    setData: (update: (prev: T) => T) => void;
  };
}
