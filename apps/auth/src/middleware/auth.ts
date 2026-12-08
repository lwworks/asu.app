import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types.ts";
import { apiError } from "../lib/http.ts";

/**
 * Resolves the session from the request cookies and stores `user`/`session`
 * on the context. Returns whether the request is authenticated.
 */
export async function loadSession(c: Context<AppEnv>): Promise<boolean> {
  if (c.get("user")) return true;
  const session = await c.get("auth").api.getSession({
    headers: c.req.raw.headers,
  });
  if (!session) return false;
  c.set("user", session.user as AppEnv["Variables"]["user"]);
  c.set("session", session.session as AppEnv["Variables"]["session"]);
  return true;
}

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  if (!(await loadSession(c))) {
    return apiError(c, 401, "unauthorized", "Bitte melde dich an.");
  }
  return next();
});
