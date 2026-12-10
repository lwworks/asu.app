import { Hono } from "hono";
import type { Context } from "hono";
import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  ne,
  notInArray,
  sql,
} from "drizzle-orm";
import type { AppEnv, Bindings } from "../types.ts";
import { invite, membership, organization, user } from "../schema.ts";
import { requireAuth } from "../middleware/auth.ts";
import { getMembership, requireOrgAccess } from "../lib/access.ts";
import { apiError, isRole, readJson, type Role } from "../lib/http.ts";
import { sendEmail } from "../email/send.ts";
import { inviteEmail } from "../email/templates.ts";

type Db = AppEnv["Variables"]["db"];
type InviteRow = typeof invite.$inferSelect;
type InviteStatus = "valid" | "expired" | "used" | "revoked";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_EMAILS_PER_REQUEST = 20;
const RATE_LIMIT_PER_DAY = 50;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function generateCode(): string {
  // Rejection sampling keeps the distribution uniform over the alphabet.
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let code = "";
  while (code.length < CODE_LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2));
    for (const b of bytes) {
      if (b < limit) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
      if (code.length === CODE_LENGTH) break;
    }
  }
  return code;
}

const normalizeCode = (code: string) => code.trim().toUpperCase();
const normalizeEmail = (email: string) => email.trim().toLowerCase();
const isValidEmail = (email: string) =>
  email.length <= 254 && EMAIL_RE.test(email);

/** "lukas@example.de" → "l•••@example.de" */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) return "•••";
  return `${email[0]}•••${email.slice(at)}`;
}

function appBaseUrl(env: Bindings): string {
  return (
    env.APP_URL ||
    env.CORS_ORIGINS?.split(",")[0]?.trim() ||
    "https://www.xn--as-yka.app"
  );
}

/** `new URL` punycodes unicode hosts (asü.app → xn--as-yka.app). */
function inviteUrl(env: Bindings, code: string): string {
  return new URL(`/einladung/${code}`, appBaseUrl(env)).href;
}

function inviteStatus(inv: InviteRow, now = new Date()): InviteStatus {
  if (inv.usedAt) return "used";
  // Legacy invites without an email can't be redeemed under the strict rules.
  if (inv.revokedAt || !inv.email) return "revoked";
  if (inv.expiresAt <= now) return "expired";
  return "valid";
}

const STATUS_ERRORS: Record<Exclude<InviteStatus, "valid">, string> = {
  expired: "Diese Einladung ist abgelaufen. Bitte frage nach einer neuen Einladung.",
  used: "Diese Einladung wurde bereits verwendet.",
  revoked: "Diese Einladung wurde zurückgezogen.",
};

/** SQL condition for invites that can still be accepted. */
const isOpen = (now: Date) =>
  and(
    isNotNull(invite.email),
    isNull(invite.usedAt),
    isNull(invite.revokedAt),
    gt(invite.expiresAt, now)
  );

async function findInviteByCode(db: Db, code: string) {
  const [row] = await db
    .select({
      invite,
      org: {
        id: organization.id,
        name: organization.name,
        logoUrl: organization.logoUrl,
      },
      invitedByName: user.name,
    })
    .from(invite)
    .innerJoin(organization, eq(organization.id, invite.orgId))
    .leftJoin(user, eq(user.id, invite.createdBy))
    .where(eq(invite.code, normalizeCode(code)));
  return row;
}

/** Remaining invites the org may create in the rolling 24h window. */
async function remainingQuota(db: Db, orgId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ n: count() })
    .from(invite)
    .where(and(eq(invite.orgId, orgId), gte(invite.createdAt, since)));
  return RATE_LIMIT_PER_DAY - (row?.n ?? 0);
}

function rateLimited(c: Context) {
  return apiError(
    c,
    429,
    "rate_limited",
    `Es können höchstens ${RATE_LIMIT_PER_DAY} Einladungen pro Tag verschickt werden. Bitte versuche es später erneut.`
  );
}

/**
 * Creates an invite, emails it and — only once the email went out — revokes
 * any older open invites for the same org + email. If sending fails, the new
 * invite is revoked again and `null` is returned (older invites stay valid).
 */
async function issueInvite(
  c: Context<AppEnv>,
  opts: { orgId: string; orgName: string; email: string; role: Role }
): Promise<InviteRow | null> {
  const db = c.get("db");
  const inviter = c.get("user");

  let row: InviteRow | undefined;
  for (let attempt = 0; !row; attempt++) {
    try {
      [row] = await db
        .insert(invite)
        .values({
          id: crypto.randomUUID(),
          orgId: opts.orgId,
          code: generateCode(),
          email: opts.email,
          role: opts.role,
          createdBy: inviter.id,
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + INVITE_TTL_MS),
        })
        .returning();
    } catch (err) {
      // Code collision (unique index) — astronomically rare, just retry.
      if (attempt < 2 && String(err).includes("UNIQUE")) continue;
      throw err;
    }
  }

  try {
    await sendEmail(c.env, {
      to: opts.email,
      ...inviteEmail({
        orgName: opts.orgName,
        inviterName: inviter.name,
        url: inviteUrl(c.env, row.code),
        code: row.code,
        expiresAt: row.expiresAt,
      }),
    });
  } catch (err) {
    console.error(`Invite email to ${opts.email} failed:`, err);
    await db
      .update(invite)
      .set({ revokedAt: new Date() })
      .where(eq(invite.id, row.id));
    return null;
  }

  await db
    .update(invite)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(invite.orgId, opts.orgId),
        eq(invite.email, opts.email),
        ne(invite.id, row.id),
        isNull(invite.usedAt),
        isNull(invite.revokedAt)
      )
    );

  return row;
}

function toOpenInvite(inv: InviteRow, invitedByName: string | null) {
  return {
    id: inv.id,
    email: inv.email!,
    role: inv.role,
    createdAt: (inv.createdAt ?? inv.expiresAt).toISOString(),
    expiresAt: inv.expiresAt.toISOString(),
    invitedByName: invitedByName ?? "",
  };
}

async function loadOrg(db: Db, orgId: string) {
  const [org] = await db
    .select()
    .from(organization)
    .where(eq(organization.id, orgId));
  return org;
}

// ---------------------------------------------------------------------------
// Admin routes, mounted at /api/orgs/:orgId/invites
// ---------------------------------------------------------------------------

export const orgInvitesRoutes = new Hono<AppEnv>();

orgInvitesRoutes.use("*", requireAuth);

orgInvitesRoutes.use("*", async (c, next) => {
  const access = await requireOrgAccess(c, c.req.param("orgId")!, "admin");
  if (access instanceof Response) return access;
  return next();
});

// Invite one or more email addresses
orgInvitesRoutes.post("/", async (c) => {
  const db = c.get("db");
  const orgId = c.req.param("orgId")!;
  const body = await readJson(c);

  if (
    !Array.isArray(body.emails) ||
    !body.emails.every((e) => typeof e === "string")
  ) {
    return apiError(
      c,
      400,
      "invalid_emails",
      "Bitte gib mindestens eine E-Mail-Adresse an."
    );
  }
  if (body.role !== undefined && !isRole(body.role)) {
    return apiError(c, 400, "invalid_role", "Ungültige Rolle.");
  }
  const role: Role = body.role ?? "member";

  const emails = [
    ...new Set((body.emails as string[]).map(normalizeEmail).filter(Boolean)),
  ];
  if (emails.length === 0) {
    return apiError(
      c,
      400,
      "invalid_emails",
      "Bitte gib mindestens eine E-Mail-Adresse an."
    );
  }
  if (emails.length > MAX_EMAILS_PER_REQUEST) {
    return apiError(
      c,
      400,
      "too_many",
      `Du kannst höchstens ${MAX_EMAILS_PER_REQUEST} Personen auf einmal einladen.`
    );
  }

  type SkipReason = "invalid" | "already_member" | "send_failed";
  const skipped: { email: string; reason: SkipReason }[] = [];
  const created: { id: string; email: string; expiresAt: string }[] = [];

  const valid = emails.filter((email) => {
    if (isValidEmail(email)) return true;
    skipped.push({ email, reason: "invalid" });
    return false;
  });

  const memberEmails = new Set(
    valid.length === 0
      ? []
      : (
          await db
            .select({ email: sql<string>`lower(${user.email})` })
            .from(membership)
            .innerJoin(user, eq(user.id, membership.userId))
            .where(
              and(
                eq(membership.orgId, orgId),
                inArray(sql`lower(${user.email})`, valid)
              )
            )
        ).map((r) => r.email)
  );

  const toInvite = valid.filter((email) => {
    if (!memberEmails.has(email)) return true;
    skipped.push({ email, reason: "already_member" });
    return false;
  });

  if (toInvite.length > 0) {
    if (toInvite.length > (await remainingQuota(db, orgId))) {
      return rateLimited(c);
    }

    const org = (await loadOrg(db, orgId))!;
    // Sequential on purpose: keeps us under Resend's per-second rate limit.
    for (const email of toInvite) {
      const row = await issueInvite(c, {
        orgId,
        orgName: org.name,
        email,
        role,
      });
      if (row) {
        created.push({
          id: row.id,
          email,
          expiresAt: row.expiresAt.toISOString(),
        });
      } else {
        skipped.push({ email, reason: "send_failed" });
      }
    }
  }

  return c.json({ created, skipped });
});

// List open invites (newest first)
orgInvitesRoutes.get("/", async (c) => {
  const db = c.get("db");
  const orgId = c.req.param("orgId")!;

  const rows = await db
    .select({ invite, invitedByName: user.name })
    .from(invite)
    .leftJoin(user, eq(user.id, invite.createdBy))
    .where(and(eq(invite.orgId, orgId), isOpen(new Date())))
    .orderBy(desc(invite.createdAt));

  return c.json(rows.map((r) => toOpenInvite(r.invite, r.invitedByName)));
});

// Resend: issue a fresh code + expiry, email it, revoke the old invite
orgInvitesRoutes.post("/:inviteId/resend", async (c) => {
  const db = c.get("db");
  const orgId = c.req.param("orgId")!;
  const inviteId = c.req.param("inviteId");

  const [old] = await db
    .select()
    .from(invite)
    .where(and(eq(invite.id, inviteId), eq(invite.orgId, orgId)));
  if (!old || !old.email) {
    return apiError(c, 404, "not_found", "Einladung nicht gefunden.");
  }
  if (old.usedAt) {
    return apiError(c, 410, "used", STATUS_ERRORS.used);
  }
  if (old.revokedAt) {
    return apiError(c, 410, "revoked", STATUS_ERRORS.revoked);
  }

  const [alreadyMember] = await db
    .select({ id: membership.id })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(
      and(
        eq(membership.orgId, orgId),
        eq(sql`lower(${user.email})`, old.email)
      )
    );
  if (alreadyMember) {
    return apiError(
      c,
      409,
      "already_member",
      "Diese Person ist bereits Nutzer der Organisation."
    );
  }

  if ((await remainingQuota(db, orgId)) < 1) {
    return rateLimited(c);
  }

  const org = (await loadOrg(db, orgId))!;
  // issueInvite revokes the old invite once the new email went out.
  const row = await issueInvite(c, {
    orgId,
    orgName: org.name,
    email: old.email,
    role: old.role,
  });
  if (!row) {
    return apiError(
      c,
      502,
      "send_failed",
      "Die E-Mail konnte nicht gesendet werden. Bitte versuche es später erneut."
    );
  }

  return c.json(toOpenInvite(row, c.get("user").name));
});

// Revoke
orgInvitesRoutes.delete("/:inviteId", async (c) => {
  const db = c.get("db");
  const orgId = c.req.param("orgId")!;
  const inviteId = c.req.param("inviteId");

  const [inv] = await db
    .select()
    .from(invite)
    .where(and(eq(invite.id, inviteId), eq(invite.orgId, orgId)));
  if (!inv) {
    return apiError(c, 404, "not_found", "Einladung nicht gefunden.");
  }
  if (inv.usedAt) {
    return apiError(c, 410, "used", STATUS_ERRORS.used);
  }

  if (!inv.revokedAt) {
    await db
      .update(invite)
      .set({ revokedAt: new Date() })
      .where(eq(invite.id, inv.id));
  }

  return c.json({ success: true });
});

// ---------------------------------------------------------------------------
// Invitee routes, mounted at /api/invites
// ---------------------------------------------------------------------------

const app = new Hono<AppEnv>();

// Pending invites for the signed-in user's email.
// Registered before `/:code` so "pending" is never treated as a code.
app.get("/pending", requireAuth, async (c) => {
  const db = c.get("db");
  const currentUser = c.get("user");

  const rows = await db
    .select({
      code: invite.code,
      role: invite.role,
      expiresAt: invite.expiresAt,
      invitedByName: user.name,
      org: {
        id: organization.id,
        name: organization.name,
        logoUrl: organization.logoUrl,
      },
    })
    .from(invite)
    .innerJoin(organization, eq(organization.id, invite.orgId))
    .leftJoin(user, eq(user.id, invite.createdBy))
    .where(
      and(
        eq(invite.email, normalizeEmail(currentUser.email)),
        isOpen(new Date()),
        notInArray(
          invite.orgId,
          db
            .select({ orgId: membership.orgId })
            .from(membership)
            .where(eq(membership.userId, currentUser.id))
        )
      )
    )
    .orderBy(desc(invite.createdAt));

  // One entry per org (newest invite wins).
  const seen = new Set<string>();
  const pending = rows
    .filter((r) => !seen.has(r.org.id) && !!seen.add(r.org.id))
    .map((r) => ({
      code: r.code,
      role: r.role,
      expiresAt: r.expiresAt.toISOString(),
      invitedByName: r.invitedByName ?? "",
      org: r.org,
    }));

  return c.json(pending);
});

// Public lookup (no auth) — always 200
app.get("/:code", async (c) => {
  const row = await findInviteByCode(c.get("db"), c.req.param("code"));
  if (!row) {
    return c.json({ status: "not_found" as const });
  }

  const status = inviteStatus(row.invite);
  if (status !== "valid") {
    return c.json({ status, org: row.org });
  }

  return c.json({
    status,
    email: row.invite.email!,
    role: row.invite.role,
    expiresAt: row.invite.expiresAt.toISOString(),
    invitedByName: row.invitedByName ?? "",
    org: row.org,
  });
});

/**
 * Shared checks for redeem/decline. Returns the invite or an error Response.
 */
async function loadRedeemableInvite(
  c: Context<AppEnv>,
  opts: { allowMember: boolean }
): Promise<InviteRow | Response> {
  const db = c.get("db");
  const currentUser = c.get("user");

  const row = await findInviteByCode(db, c.req.param("code")!);
  if (!row) {
    return apiError(c, 404, "not_found", "Diese Einladung gibt es nicht.");
  }
  const inv = row.invite;

  if (!opts.allowMember && (await getMembership(db, inv.orgId, currentUser.id))) {
    return apiError(
      c,
      409,
      "already_member",
      `Du bist bereits Nutzer von „${row.org.name}“.`,
      { orgId: inv.orgId }
    );
  }

  const status = inviteStatus(inv);
  if (status !== "valid") {
    return apiError(c, 410, status, STATUS_ERRORS[status]);
  }

  if (inv.email !== normalizeEmail(currentUser.email)) {
    const invitedEmail = maskEmail(inv.email!);
    return apiError(
      c,
      403,
      "email_mismatch",
      `Diese Einladung wurde an ${invitedEmail} gesendet. Bitte melde dich mit dieser E-Mail-Adresse an.`,
      { invitedEmail }
    );
  }

  return inv;
}

// Accept an invite
app.post("/:code/redeem", requireAuth, async (c) => {
  const db = c.get("db");
  const currentUser = c.get("user");

  const inv = await loadRedeemableInvite(c, { allowMember: false });
  if (inv instanceof Response) return inv;

  const now = new Date();
  const nowSec = Math.floor(now.getTime() / 1000);

  // Atomic: claim the invite; the membership insert and email verification
  // only happen if this user actually holds the claim (guards double submits).
  const claimedByMe = sql`(select ${invite.usedBy} from ${invite} where ${invite.id} = ${inv.id}) = ${currentUser.id}`;
  const [claim] = await db.batch([
    db
      .update(invite)
      .set({ usedAt: now, usedBy: currentUser.id })
      .where(
        and(
          eq(invite.id, inv.id),
          isNull(invite.usedAt),
          isNull(invite.revokedAt)
        )
      ),
    // Columns in table order: id, user_id, org_id, role, created_at.
    db.insert(membership).select(sql`
      select ${crypto.randomUUID()}, ${currentUser.id}, ${inv.orgId}, ${inv.role}, ${nowSec}
      where ${claimedByMe}
        and not exists (
          select 1 from ${membership}
          where ${membership.orgId} = ${inv.orgId} and ${membership.userId} = ${currentUser.id}
        )
    `),
    // The code arrived by email, so it proves inbox access.
    db
      .update(user)
      .set({ emailVerified: 1, updatedAt: now })
      .where(and(eq(user.id, currentUser.id), claimedByMe)),
    // Any other open invites for this org + email are now obsolete.
    db
      .update(invite)
      .set({ revokedAt: now })
      .where(
        and(
          eq(invite.orgId, inv.orgId),
          eq(invite.email, inv.email!),
          ne(invite.id, inv.id),
          isNull(invite.usedAt),
          isNull(invite.revokedAt)
        )
      ),
  ]);

  if (claim.meta.changes === 0) {
    // Lost a race (used/revoked in the meantime).
    return apiError(c, 410, "used", STATUS_ERRORS.used);
  }

  return c.json({ orgId: inv.orgId });
});

// Decline an invite
app.post("/:code/decline", requireAuth, async (c) => {
  const db = c.get("db");

  const inv = await loadRedeemableInvite(c, { allowMember: true });
  if (inv instanceof Response) return inv;

  await db
    .update(invite)
    .set({ revokedAt: new Date() })
    .where(and(eq(invite.id, inv.id), isNull(invite.usedAt)));

  return c.json({ success: true });
});

export default app;
