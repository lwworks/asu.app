/**
 * Search params shared by `/anmelden` and `/registrieren`:
 *
 * - `redirect`  — relative path to return to after auth (e.g. `/personal`)
 * - `einladung` — invite code; after auth the user lands on the invite page
 *                 with `?annehmen=1` so it is accepted automatically
 * - `email`     — prefills the email field (e.g. from an invite link)
 */
export type AuthSearch = {
  redirect?: string;
  einladung?: string;
  email?: string;
};

/**
 * Only allows same-origin relative paths: must start with exactly one `/`
 * (no `//host`, no `/\host`), no control characters, and never point back
 * to the auth pages themselves.
 */
export function safeRedirectPath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (!value.startsWith("/")) return undefined;
  if (value.startsWith("//") || value.startsWith("/\\")) return undefined;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) return undefined;
  const pathname = value.split(/[?#]/)[0];
  if (pathname === "/anmelden" || pathname === "/registrieren") return undefined;
  return value;
}

/** Normalizes an invite code (trim, uppercase); rejects anything odd. */
export function normalizeInviteCode(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9-]{1,64}$/.test(code) ? code : undefined;
}

function normalizeEmail(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const email = value.trim();
  return email.length > 0 && email.length <= 254 && email.includes("@")
    ? email
    : undefined;
}

/**
 * Use as `validateSearch` on auth routes. Drops invalid values so they never
 * reach the UI or the redirect.
 */
export function validateAuthSearch(search: Record<string, unknown>): AuthSearch {
  const result: AuthSearch = {};
  const redirect = safeRedirectPath(search.redirect);
  const einladung = normalizeInviteCode(search.einladung);
  const email = normalizeEmail(search.email);
  if (redirect) result.redirect = redirect;
  if (einladung) result.einladung = einladung;
  if (email) result.email = email;
  return result;
}

/** Where to go after a successful sign-in / sign-up. Returns an href. */
export function getPostAuthTarget(search: AuthSearch): string {
  const code = normalizeInviteCode(search.einladung);
  if (code) return `/einladung/${encodeURIComponent(code)}?annehmen=1`;
  return safeRedirectPath(search.redirect) ?? "/einsaetze";
}
