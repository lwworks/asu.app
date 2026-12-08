import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * Uniform error response for all custom routes:
 * `{ error: string (German, user-facing), code: string (machine) }`.
 * `extra` fields are merged in (e.g. `invitedEmail`, `orgId`).
 */
export function apiError(
  c: Context,
  status: ContentfulStatusCode,
  code: string,
  error: string,
  extra?: Record<string, unknown>
) {
  return c.json({ ...extra, error, code }, status);
}

/** Parses a JSON body, returning `{}` for missing/invalid JSON. */
export async function readJson(c: Context): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export type Role = "admin" | "member";

export function isRole(value: unknown): value is Role {
  return value === "admin" || value === "member";
}
