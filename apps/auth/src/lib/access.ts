import { and, eq } from "drizzle-orm";
import type { Context } from "hono";
import { membership } from "../schema.ts";
import type { AppEnv } from "../types.ts";
import { apiError } from "./http.ts";

export type Membership = typeof membership.$inferSelect;

export async function getMembership(
  db: AppEnv["Variables"]["db"],
  orgId: string,
  userId: string
): Promise<Membership | undefined> {
  const [row] = await db
    .select()
    .from(membership)
    .where(and(eq(membership.orgId, orgId), eq(membership.userId, userId)));
  return row;
}

/**
 * Loads the signed-in user's membership in `orgId`. Returns the membership,
 * or an error Response (403) if the user isn't a member / isn't an admin
 * when `admin` is required.
 *
 *   const access = await requireOrgAccess(c, orgId, "admin");
 *   if (access instanceof Response) return access;
 */
export async function requireOrgAccess(
  c: Context<AppEnv>,
  orgId: string,
  level: "member" | "admin" = "member"
): Promise<Membership | Response> {
  const row = await getMembership(c.get("db"), orgId, c.get("user").id);
  if (!row) {
    return apiError(
      c,
      403,
      "not_member",
      "Du bist kein Mitglied dieser Organisation."
    );
  }
  if (level === "admin" && row.role !== "admin") {
    return apiError(
      c,
      403,
      "admin_required",
      "Dafür brauchst du Admin-Rechte in dieser Organisation."
    );
  }
  return row;
}
