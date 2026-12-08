import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

/**
 * Client-side redirect to a raw href (path + search), e.g. the result of
 * `getPostAuthTarget()`. `<Navigate>` needs a typed `to`, which an arbitrary
 * `redirect` path can't satisfy — going through router history works for any
 * same-origin path and still avoids a full page reload.
 */
export function RedirectTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    router.history.replace(href);
  }, [router, href]);
  return null;
}
