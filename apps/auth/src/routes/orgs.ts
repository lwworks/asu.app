import { Hono } from "hono";
import type { AppEnv } from "../types.ts";
import { organization, membership, invite, user } from "../schema.ts";
import { requireAuth } from "../middleware/auth.ts";
import { and, eq, like, or, sql } from "drizzle-orm";
import { requireOrgAccess } from "../lib/access.ts";
import { apiError, isRole, readJson, type Role } from "../lib/http.ts";
import { nextFreeSlug, slugify } from "../lib/slug.ts";

const app = new Hono<AppEnv>();

app.use("*", requireAuth);

const NAME_MIN = 2;
const NAME_MAX = 80;

function validateName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name.length >= NAME_MIN && name.length <= NAME_MAX ? name : null;
}

const INVALID_NAME = `Der Name muss zwischen ${NAME_MIN} und ${NAME_MAX} Zeichen lang sein.`;

/** SQL condition: the org has more than one admin. */
const hasOtherAdmin = (orgId: string) =>
  sql`(select count(*) from ${membership} where ${membership.orgId} = ${orgId} and ${membership.role} = 'admin') > 1`;

async function loadMember(
  db: AppEnv["Variables"]["db"],
  orgId: string,
  userId: string
) {
  const [row] = await db
    .select({
      userId: membership.userId,
      name: user.name,
      email: user.email,
      image: user.image,
      role: membership.role,
      joinedAt: membership.createdAt,
    })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.orgId, orgId), eq(membership.userId, userId)));
  return row;
}

// Create org (creator becomes admin)
app.post("/", async (c) => {
  const db = c.get("db");
  const currentUser = c.get("user");
  const body = await readJson(c);

  const name = validateName(body.name);
  if (!name) {
    return apiError(c, 400, "invalid_name", INVALID_NAME);
  }

  const base = slugify(name);
  const orgId = crypto.randomUUID();

  // Retry in case a concurrent request grabbed the same slug.
  for (let attempt = 0; ; attempt++) {
    const taken = await db
      .select({ slug: organization.slug })
      .from(organization)
      .where(
        or(eq(organization.slug, base), like(organization.slug, `${base}-%`))
      );
    const slug = nextFreeSlug(
      base,
      taken.map((r) => r.slug)
    );

    try {
      await db.batch([
        db.insert(organization).values({ id: orgId, name, slug }),
        db.insert(membership).values({
          id: crypto.randomUUID(),
          userId: currentUser.id,
          orgId,
          role: "admin",
        }),
      ]);
    } catch (err) {
      if (attempt < 2 && String(err).includes("UNIQUE")) continue;
      throw err;
    }

    return c.json(
      { orgId, name, slug, role: "admin" as Role, logoUrl: null },
      201
    );
  }
});

// List user's orgs
app.get("/", async (c) => {
  const db = c.get("db");
  const currentUser = c.get("user");

  const memberships = await db
    .select({
      orgId: membership.orgId,
      role: membership.role,
      name: organization.name,
      slug: organization.slug,
      logoUrl: organization.logoUrl,
    })
    .from(membership)
    .innerJoin(organization, eq(membership.orgId, organization.id))
    .where(eq(membership.userId, currentUser.id));

  return c.json(memberships);
});

// Update org (admin only)
app.patch("/:orgId", async (c) => {
  const db = c.get("db");
  const orgId = c.req.param("orgId");

  const access = await requireOrgAccess(c, orgId, "admin");
  if (access instanceof Response) return access;

  const body = await readJson(c);

  const updates: { name?: string; logoUrl?: string | null } = {};
  if (body.name !== undefined) {
    const name = validateName(body.name);
    if (!name) {
      return apiError(c, 400, "invalid_name", INVALID_NAME);
    }
    updates.name = name;
  }
  if (body.logoUrl === null || typeof body.logoUrl === "string") {
    updates.logoUrl = body.logoUrl;
  }
  if (Object.keys(updates).length === 0) {
    return apiError(c, 400, "no_updates", "Keine Änderungen angegeben.");
  }

  await db.update(organization).set(updates).where(eq(organization.id, orgId));

  const [updated] = await db
    .select()
    .from(organization)
    .where(eq(organization.id, orgId));

  return c.json(updated);
});

// Delete org (admin only)
app.delete("/:orgId", async (c) => {
  const db = c.get("db");
  const orgId = c.req.param("orgId");

  const access = await requireOrgAccess(c, orgId, "admin");
  if (access instanceof Response) return access;

  await db.batch([
    db.delete(invite).where(eq(invite.orgId, orgId)),
    db.delete(membership).where(eq(membership.orgId, orgId)),
    db.delete(organization).where(eq(organization.id, orgId)),
  ]);

  return c.json({ success: true });
});

// List org members (any member)
app.get("/:orgId/members", async (c) => {
  const db = c.get("db");
  const orgId = c.req.param("orgId");

  const access = await requireOrgAccess(c, orgId);
  if (access instanceof Response) return access;

  const members = await db
    .select({
      userId: membership.userId,
      name: user.name,
      email: user.email,
      image: user.image,
      role: membership.role,
      joinedAt: membership.createdAt,
    })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(eq(membership.orgId, orgId));

  members.sort((a, b) => {
    if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
    return a.name.localeCompare(b.name, "de", { sensitivity: "base" });
  });

  return c.json(members);
});

// Change a member's role (admin only)
app.patch("/:orgId/members/:userId", async (c) => {
  const db = c.get("db");
  const orgId = c.req.param("orgId");
  const userId = c.req.param("userId");

  const access = await requireOrgAccess(c, orgId, "admin");
  if (access instanceof Response) return access;

  const body = await readJson(c);
  if (!isRole(body.role)) {
    return apiError(c, 400, "invalid_role", "Ungültige Rolle.");
  }
  const role = body.role;

  const target = await loadMember(db, orgId, userId);
  if (!target) {
    return apiError(c, 404, "not_found", "Mitglied nicht gefunden.");
  }
  if (target.role === role) {
    return c.json(target);
  }

  const result = await db
    .update(membership)
    .set({ role })
    .where(
      and(
        eq(membership.orgId, orgId),
        eq(membership.userId, userId),
        // Demoting an admin requires another admin to remain.
        target.role === "admin" ? hasOtherAdmin(orgId) : undefined
      )
    );

  if (result.meta.changes === 0) {
    return apiError(
      c,
      409,
      "last_admin",
      "Die Organisation braucht mindestens einen Admin. Ernenne zuerst ein anderes Mitglied zum Admin."
    );
  }

  return c.json({ ...target, role });
});

// Remove a member (admin) or leave the org (the member themself)
app.delete("/:orgId/members/:userId", async (c) => {
  const db = c.get("db");
  const orgId = c.req.param("orgId");
  const userId = c.req.param("userId");

  const access = await requireOrgAccess(c, orgId);
  if (access instanceof Response) return access;

  const isSelf = userId === access.userId;
  if (!isSelf && access.role !== "admin") {
    return apiError(
      c,
      403,
      "admin_required",
      "Dafür brauchst du Admin-Rechte in dieser Organisation."
    );
  }

  const target = isSelf
    ? access
    : (
        await db
          .select()
          .from(membership)
          .where(
            and(eq(membership.orgId, orgId), eq(membership.userId, userId))
          )
      )[0];
  if (!target) {
    return apiError(c, 404, "not_found", "Mitglied nicht gefunden.");
  }

  const result = await db
    .delete(membership)
    .where(
      and(
        eq(membership.id, target.id),
        target.role === "admin" ? hasOtherAdmin(orgId) : undefined
      )
    );

  if (result.meta.changes === 0) {
    return apiError(
      c,
      409,
      "last_admin",
      isSelf
        ? "Du bist der letzte Admin. Ernenne zuerst ein anderes Mitglied zum Admin, bevor du die Organisation verlässt."
        : "Die Organisation braucht mindestens einen Admin."
    );
  }

  return c.json({ success: true });
});

export default app;
