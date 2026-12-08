import { getDownloadUrl } from "@/lib/s3";
import { useEffect, useState } from "react";

/**
 * Stored images (org logos, avatars) are served by the auth worker behind the
 * session cookie, so they're fetched once and shown via blob URLs.
 */
const urlCache = new Map<string, { url: string; expiresAt: number }>();
const URL_TTL_MS = 30 * 60_000;

function cachedUrl(key: string): string | null {
  const cached = urlCache.get(key);
  return cached && cached.expiresAt > Date.now() ? cached.url : null;
}

const inFlight = new Map<string, Promise<string>>();

/**
 * Several components often show the same image at once (header, nav, page),
 * so concurrent requests share one download and one blob URL.
 */
function resolveImageUrl(key: string): Promise<string> {
  const cached = cachedUrl(key);
  if (cached) return Promise.resolve(cached);
  const pending = inFlight.get(key);
  if (pending) return pending;
  const promise = getDownloadUrl(key)
    .then((url) => {
      invalidateStoredImage(key);
      urlCache.set(key, { url, expiresAt: Date.now() + URL_TTL_MS });
      return url;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}

export function invalidateStoredImage(key: string) {
  const cached = urlCache.get(key);
  if (cached?.url.startsWith("blob:")) URL.revokeObjectURL(cached.url);
  urlCache.delete(key);
}

/** Resolves a stored file key to a displayable URL (`null` while loading/failed). */
export function useStoredImage(key: string | null | undefined): string | null {
  const [resolved, setResolved] = useState<string | null>(() =>
    key ? cachedUrl(key) : null
  );

  useEffect(() => {
    if (!key) {
      setResolved(null);
      return;
    }
    let cancelled = false;
    resolveImageUrl(key)
      .then((url) => {
        if (!cancelled) setResolved(url);
      })
      .catch(() => {
        if (!cancelled) setResolved(null);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return resolved;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
