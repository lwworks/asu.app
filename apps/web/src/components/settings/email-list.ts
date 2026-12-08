const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Same rule as the server (`apps/auth/src/routes/invites.ts`). */
export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

export const SEPARATOR_RE = /[\s,;]+/;
const ANGLE_ADDRESS_RE = /<([^<>\s]+@[^<>\s]+)>/g;

/**
 * Splits pasted/typed text into normalized addresses. Understands plain
 * lists (comma, semicolon, newline, space) and mail-client formats like
 * `Max Muster <max@ff.de>; "Erika" <erika@ff.de>` or `mailto:` links.
 */
export function parseEmails(text: string): string[] {
  const angle = [...text.matchAll(ANGLE_ADDRESS_RE)].map((m) => m[1]);
  const tokens = angle.length > 0 ? angle : text.split(SEPARATOR_RE);
  return tokens
    .map((t) =>
      t
        .trim()
        .replace(/^mailto:/i, "")
        .replace(/^["'(<[]+|["')>\].]+$/g, "")
        .toLowerCase()
    )
    .filter(Boolean);
}

/** Adds `incoming` to `list` without duplicates. Returns the new list + how many were dupes. */
export function mergeEmails(list: string[], incoming: string[]) {
  const seen = new Set(list);
  const next = [...list];
  let duplicates = 0;
  for (const email of incoming) {
    if (seen.has(email)) {
      duplicates++;
      continue;
    }
    seen.add(email);
    next.push(email);
  }
  return { list: next, duplicates };
}
