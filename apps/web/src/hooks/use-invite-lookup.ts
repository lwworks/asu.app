import { ApiError, lookupInvite, type InviteLookup } from "@/lib/api";
import { useEffect, useState } from "react";

export type InviteLookupState =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "error"; error: ApiError }
  | { state: "done"; invite: InviteLookup };

/**
 * Looks up an invite code via the public endpoint (works signed out).
 * Pass `undefined` to skip. Re-runs when the code changes.
 */
export function useInviteLookup(code: string | undefined): InviteLookupState {
  const [result, setResult] = useState<InviteLookupState>(
    code ? { state: "loading" } : { state: "idle" }
  );

  useEffect(() => {
    if (!code) {
      setResult({ state: "idle" });
      return;
    }
    let cancelled = false;
    setResult({ state: "loading" });
    lookupInvite(code)
      .then((invite) => {
        if (!cancelled) setResult({ state: "done", invite });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setResult({
          state: "error",
          error:
            err instanceof ApiError
              ? err
              : new ApiError(0, "unknown", "Einladung konnte nicht geladen werden."),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  return result;
}
