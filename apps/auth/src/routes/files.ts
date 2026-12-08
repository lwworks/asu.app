import { and, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";
import type { Context } from "hono";
import { loadSession, requireAuth } from "../middleware/auth.ts";
import { membership, organization } from "../schema.ts";
import type { AppEnv } from "../types.ts";
import { requireOrgAccess } from "../lib/access.ts";
import { apiError } from "../lib/http.ts";

const MAX_BYTES = 25 * 1024 * 1024;
const KEY_RE =
  /^(organizations|operations|users)\/[A-Za-z0-9._-]+\/[A-Za-z0-9._/-]+$/;

function isValidKey(key: string) {
  return KEY_RE.test(key) && !key.includes("..") && !key.endsWith("/");
}

async function denyUnlessOrgMember(c: Context<AppEnv>, orgId: string) {
  const access = await requireOrgAccess(c, orgId);
  return access instanceof Response ? access : null;
}

/**
 * Avatars live under `users/<userId>/`. Only the user may write there; anyone
 * who shares an organization with them may read (to show it next to their
 * name, e.g. as record keeper of an operation).
 */
async function denyUnlessSharesOrg(c: Context<AppEnv>, ownerId: string) {
  const selfId = c.get("user").id;
  if (selfId === ownerId) return null;
  const own = alias(membership, "own");
  const [row] = await c
    .get("db")
    .select({ orgId: own.orgId })
    .from(own)
    .innerJoin(membership, eq(membership.orgId, own.orgId))
    .where(and(eq(own.userId, selfId), eq(membership.userId, ownerId)))
    .limit(1);
  return row
    ? null
    : apiError(c, 403, "forbidden", "Kein Zugriff auf diese Datei.");
}

/**
 * An org's current logo (Wappen) is readable without auth, so the public
 * invite page can show it to people who aren't members (yet).
 */
async function isCurrentOrgLogo(c: Context<AppEnv>, key: string) {
  if (!key.startsWith("organizations/")) return false;
  const [org] = await c
    .get("db")
    .select({ logoUrl: organization.logoUrl })
    .from(organization)
    .where(eq(organization.id, key.split("/")[1]!));
  const logo = org?.logoUrl?.replace(/^\//, "");
  return !!logo && (logo === key || logo.endsWith(`/${key}`));
}

const app = new Hono<AppEnv>();

app.put("/", requireAuth, async (c) => {
  const key = c.req.query("key");
  if (!key || !isValidKey(key)) {
    return apiError(c, 400, "invalid_key", "Ungültiger Dateipfad.");
  }

  const length = Number(c.req.header("content-length") ?? 0);
  if (length > MAX_BYTES) {
    return apiError(c, 413, "too_large", "Die Datei ist zu groß (max. 25 MB).");
  }

  if (key.startsWith("organizations/")) {
    const denied = await denyUnlessOrgMember(c, key.split("/")[1]!);
    if (denied) return denied;
  }

  if (key.startsWith("users/") && key.split("/")[1] !== c.get("user").id) {
    return apiError(c, 403, "forbidden", "Kein Zugriff auf diese Datei.");
  }

  const body = c.req.raw.body;
  if (!body) {
    return apiError(c, 400, "missing_body", "Keine Datei übermittelt.");
  }

  await c.env.UPLOADS.put(key, body, {
    httpMetadata: {
      contentType: c.req.header("content-type") ?? "application/octet-stream",
    },
  });

  return c.json({ key });
});

app.get("/", async (c) => {
  const key = c.req.query("key");
  if (!key || !isValidKey(key)) {
    return apiError(c, 400, "invalid_key", "Ungültiger Dateipfad.");
  }

  const isPublic = await isCurrentOrgLogo(c, key);
  if (!isPublic && !(await loadSession(c))) {
    return apiError(c, 401, "unauthorized", "Bitte melde dich an.");
  }

  if (!isPublic && key.startsWith("organizations/")) {
    const denied = await denyUnlessOrgMember(c, key.split("/")[1]!);
    if (denied) return denied;
  }

  if (key.startsWith("users/")) {
    const denied = await denyUnlessSharesOrg(c, key.split("/")[1]!);
    if (denied) return denied;
  }

  const object = await c.env.UPLOADS.get(key);
  if (!object) {
    return apiError(c, 404, "not_found", "Datei nicht gefunden.");
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("Cache-Control", "private, max-age=300");
  for (const [name, value] of headers) {
    c.header(name, value);
  }

  return c.body(object.body);
});

export default app;
