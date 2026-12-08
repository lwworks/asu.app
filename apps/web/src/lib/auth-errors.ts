/**
 * Maps BetterAuth client errors (better-auth 1.5.x) to friendly German text.
 *
 * Error codes come from `@better-auth/core/error` (BASE_ERROR_CODES) and the
 * email-otp plugin (EMAIL_OTP_ERROR_CODES). The rate limiter responds with a
 * plain 429 `{ message }` and an `X-Retry-After` header, no code.
 */

type AuthClientError = {
  code?: string;
  message?: string;
  status?: number;
  statusText?: string;
} | null | undefined;

const MESSAGES: Record<string, string> = {
  // Sign-in
  INVALID_EMAIL_OR_PASSWORD: "E-Mail-Adresse oder Passwort ist falsch.",
  INVALID_PASSWORD: "Das Passwort ist falsch.",
  USER_NOT_FOUND: "Zu dieser E-Mail-Adresse gibt es kein Konto.",
  CREDENTIAL_ACCOUNT_NOT_FOUND:
    "Für dieses Konto ist kein Passwort hinterlegt. Melde dich mit einem E-Mail-Code an.",
  EMAIL_NOT_VERIFIED: "Bitte bestätige zuerst deine E-Mail-Adresse.",
  // Sign-up
  USER_ALREADY_EXISTS:
    "Zu dieser E-Mail-Adresse gibt es bereits ein Konto. Melde dich stattdessen an.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "Zu dieser E-Mail-Adresse gibt es bereits ein Konto. Melde dich stattdessen an.",
  PASSWORD_TOO_SHORT: "Das Passwort muss mindestens 8 Zeichen lang sein.",
  PASSWORD_TOO_LONG: "Das Passwort ist zu lang (maximal 128 Zeichen).",
  INVALID_EMAIL: "Bitte gib eine gültige E-Mail-Adresse ein.",
  FAILED_TO_CREATE_USER:
    "Das Konto konnte nicht erstellt werden. Bitte versuche es erneut.",
  FAILED_TO_CREATE_SESSION:
    "Die Anmeldung ist fehlgeschlagen. Bitte versuche es erneut.",
  MISSING_FIELD: "Bitte fülle alle Felder aus.",
  VALIDATION_ERROR: "Bitte prüfe deine Eingaben.",
  // Email OTP
  INVALID_OTP: "Der Code ist falsch. Bitte prüfe die E-Mail und versuche es erneut.",
  OTP_EXPIRED: "Der Code ist abgelaufen. Fordere einen neuen Code an.",
  TOO_MANY_ATTEMPTS:
    "Zu viele Fehlversuche mit diesem Code. Fordere einen neuen Code an.",
  // Misc
  SESSION_EXPIRED: "Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.",
  INVALID_ORIGIN:
    "Die Anfrage wurde vom Server abgelehnt (ungültiger Ursprung).",
};

/** Some errors arrive without a code; match on the English message instead. */
const MESSAGE_PATTERNS: [RegExp, string][] = [
  [/invalid email or password/i, MESSAGES.INVALID_EMAIL_OR_PASSWORD],
  [/user already exists/i, MESSAGES.USER_ALREADY_EXISTS],
  [/password too short/i, MESSAGES.PASSWORD_TOO_SHORT],
  [/password too long/i, MESSAGES.PASSWORD_TOO_LONG],
  [/invalid email/i, MESSAGES.INVALID_EMAIL],
  [/invalid otp/i, MESSAGES.INVALID_OTP],
  [/otp expired/i, MESSAGES.OTP_EXPIRED],
  [/too many attempts/i, MESSAGES.TOO_MANY_ATTEMPTS],
  [/too many requests/i, "Zu viele Versuche. Bitte warte kurz und versuche es dann erneut."],
];

/**
 * Turns a BetterAuth client error (`result.error`) or a thrown value into a
 * German sentence. `fallback` is used when nothing more specific is known.
 */
export function authErrorMessage(
  error: unknown,
  fallback = "Etwas ist schiefgelaufen. Bitte versuche es erneut."
): string {
  if (error instanceof TypeError) {
    // fetch() network failure
    return "Keine Verbindung zum Server. Bitte prüfe deine Internetverbindung.";
  }
  const err = error as AuthClientError;
  if (!err || typeof err !== "object") return fallback;

  if (err.code && MESSAGES[err.code]) return MESSAGES[err.code];

  if (err.status === 429) {
    return "Zu viele Versuche. Bitte warte kurz und versuche es dann erneut.";
  }

  if (err.message) {
    for (const [pattern, text] of MESSAGE_PATTERNS) {
      if (pattern.test(err.message)) return text;
    }
  }

  if (err.status && err.status >= 500) {
    return "Der Server hat ein Problem. Bitte versuche es später erneut.";
  }
  if (err.status === 0) {
    return "Keine Verbindung zum Server. Bitte prüfe deine Internetverbindung.";
  }
  return fallback;
}

/** True when the error means "an account with this email already exists". */
export function isUserExistsError(error: unknown): boolean {
  const err = error as AuthClientError;
  return (
    !!err &&
    (err.code === "USER_ALREADY_EXISTS" ||
      err.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ||
      /user already exists/i.test(err.message ?? ""))
  );
}

/**
 * Shown when sign-in succeeded but no session is visible afterwards —
 * usually the browser blocks the (cross-site) session cookie.
 */
export const SESSION_NOT_ESTABLISHED_MESSAGE =
  "Die Anmeldung konnte nicht abgeschlossen werden. Bitte prüfe, ob dein Browser Cookies blockiert, und versuche es erneut.";

/** Very small sanity check before hitting the server. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
