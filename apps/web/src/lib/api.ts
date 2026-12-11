/**
 * Typed client for the custom routes of the auth server (`apps/auth`).
 * BetterAuth's own routes (`/api/auth/*`) go through `authClient` instead.
 *
 * Every function throws an `ApiError` on failure (HTTP error or network
 * failure). `ApiError.message` is always a German, user-facing sentence.
 */

const AUTH_URL = import.meta.env.VITE_AUTH_URL;

// ─── Types ────────────────────────────────────────────────────────────────

export type Role = "admin" | "member";

export type OrgSummary = {
  orgId: string;
  name: string;
  slug: string;
  role: Role;
  logoUrl: string | null;
};

export type Member = {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
  joinedAt: string;
};

export type OpenInvite = {
  id: string;
  email: string;
  role: Role;
  createdAt: string;
  expiresAt: string;
  invitedByName: string;
};

export type InviteOrg = { id: string; name: string; logoUrl: string | null };

export type PendingInvite = {
  code: string;
  role: Role;
  expiresAt: string;
  invitedByName: string;
  org: InviteOrg;
};

export type InviteLookup =
  | {
      status: "valid";
      email: string;
      role: Role;
      expiresAt: string;
      invitedByName: string;
      org: InviteOrg;
    }
  | { status: "expired" | "used" | "revoked"; org: InviteOrg }
  | { status: "not_found" };

export type InviteSkipReason = "invalid" | "already_member" | "send_failed";

export type CreateInvitesResult = {
  created: { id: string; email: string; expiresAt: string }[];
  skipped: { email: string; reason: InviteSkipReason }[];
};

export type UpdateOrgInput = { name?: string; logoUrl?: string | null };

// ─── Errors ───────────────────────────────────────────────────────────────

/** Extra fields the server may send alongside `{ error, code }`. */
export type ApiErrorData = {
  /** Redeem 403 `email_mismatch`: masked address, e.g. `l•••@example.de`. */
  invitedEmail?: string;
  /** Redeem 409 `already_member`: org the user already belongs to. */
  orgId?: string;
  [key: string]: unknown;
};

export class ApiError extends Error {
  /** HTTP status, `0` for network failures. */
  readonly status: number;
  /** Machine-readable code from the server (e.g. `last_admin`), or `network_error` / `unknown`. */
  readonly code: string;
  /** Additional fields from the error body (everything except `error` and `code`). */
  readonly data: ApiErrorData;

  constructor(
    status: number,
    code: string,
    message: string,
    data: ApiErrorData = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

/** German, user-facing message for any thrown value. */
export function errorMessage(
  err: unknown,
  fallback = "Etwas ist schiefgelaufen. Bitte versuche es erneut."
): string {
  if (err instanceof ApiError) return err.message;
  return fallback;
}

function fallbackMessage(status: number): string {
  if (status === 0)
    return "Keine Verbindung zum Server. Bitte prüfe deine Internetverbindung.";
  if (status === 400) return "Die Eingabe ist ungültig.";
  if (status === 401) return "Bitte melde dich erneut an.";
  if (status === 403) return "Dafür fehlt dir die Berechtigung.";
  if (status === 404) return "Nicht gefunden.";
  if (status === 409) return "Das ist aktuell nicht möglich.";
  if (status === 410) return "Das ist nicht mehr gültig.";
  if (status === 429)
    return "Zu viele Anfragen. Bitte warte einen Moment und versuche es erneut.";
  if (status >= 500)
    return "Der Server hat ein Problem. Bitte versuche es später erneut.";
  return "Etwas ist schiefgelaufen. Bitte versuche es erneut.";
}

// ─── Request helper ───────────────────────────────────────────────────────

async function request<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${AUTH_URL}${path}`, {
      method,
      credentials: "include",
      headers:
        body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "network_error", fallbackMessage(0));
  }

  const json: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const { error, code, ...data } =
      json && typeof json === "object" ? (json as Record<string, unknown>) : {};
    throw new ApiError(
      res.status,
      typeof code === "string" ? code : "unknown",
      typeof error === "string" && error.trim()
        ? error
        : fallbackMessage(res.status),
      data
    );
  }

  return json as T;
}

const enc = encodeURIComponent;

// ─── Geocoding ────────────────────────────────────────────────────────────

/** Address for coordinates; `null` if there is none. */
export const reverseGeocode = (lat: number, lng: number) =>
  request<{ address: string | null }>(
    "GET",
    `/api/geocode/reverse?lat=${lat}&lng=${lng}`
  );

// ─── Orgs ─────────────────────────────────────────────────────────────────

export const listOrgs = () => request<OrgSummary[]>("GET", "/api/orgs");

export const createOrg = (name: string) =>
  request<OrgSummary>("POST", "/api/orgs", { name });

/** Returns the updated org row (note: `id`, not `orgId`). */
export const updateOrg = (orgId: string, input: UpdateOrgInput) =>
  request<{ id: string; name: string; slug: string; logoUrl: string | null }>("PATCH", `/api/orgs/${enc(orgId)}`, input);

export const deleteOrg = (orgId: string) =>
  request<{ success: true }>("DELETE", `/api/orgs/${enc(orgId)}`);

// ─── Members ──────────────────────────────────────────────────────────────

export const listMembers = (orgId: string) =>
  request<Member[]>("GET", `/api/orgs/${enc(orgId)}/members`);

export const updateMemberRole = (orgId: string, userId: string, role: Role) =>
  request<Member>(
    "PATCH",
    `/api/orgs/${enc(orgId)}/members/${enc(userId)}`,
    { role }
  );

/** Removes a member. Pass the own user id to leave the org. */
export const removeMember = (orgId: string, userId: string) =>
  request<{ success: true }>(
    "DELETE",
    `/api/orgs/${enc(orgId)}/members/${enc(userId)}`
  );

// ─── Invites (admin) ──────────────────────────────────────────────────────

export const createInvites = (
  orgId: string,
  emails: string[],
  role: Role = "member"
) =>
  request<CreateInvitesResult>("POST", `/api/orgs/${enc(orgId)}/invites`, {
    emails,
    role,
  });

export const listInvites = (orgId: string) =>
  request<OpenInvite[]>("GET", `/api/orgs/${enc(orgId)}/invites`);

export const resendInvite = (orgId: string, inviteId: string) =>
  request<OpenInvite>(
    "POST",
    `/api/orgs/${enc(orgId)}/invites/${enc(inviteId)}/resend`
  );

export const revokeInvite = (orgId: string, inviteId: string) =>
  request<{ success: true }>(
    "DELETE",
    `/api/orgs/${enc(orgId)}/invites/${enc(inviteId)}`
  );

// ─── Invites (invitee) ────────────────────────────────────────────────────

/** Public — works signed out. Always resolves for known/unknown codes (status field). */
export const lookupInvite = (code: string) =>
  request<InviteLookup>("GET", `/api/invites/${enc(code)}`);

export const listPendingInvites = () =>
  request<PendingInvite[]>("GET", "/api/invites/pending");

/**
 * Errors: 404 `not_found`, 410 `expired` | `used` | `revoked`,
 * 403 `email_mismatch` (`err.data.invitedEmail`),
 * 409 `already_member` (`err.data.orgId`).
 */
export const redeemInvite = (code: string) =>
  request<{ orgId: string }>("POST", `/api/invites/${enc(code)}/redeem`);

export const declineInvite = (code: string) =>
  request<{ success: true }>("POST", `/api/invites/${enc(code)}/decline`);

/** Groups all calls, e.g. `api.createOrg(name)`. */
export const api = {
  listOrgs,
  createOrg,
  updateOrg,
  deleteOrg,
  listMembers,
  updateMemberRole,
  removeMember,
  createInvites,
  listInvites,
  resendInvite,
  revokeInvite,
  lookupInvite,
  listPendingInvites,
  redeemInvite,
  declineInvite,
};
