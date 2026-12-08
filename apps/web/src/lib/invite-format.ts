import type { Role } from "@/lib/api";
import { format } from "date-fns";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  member: "Mitglied",
};

/** "lukas@example.de" → "l•••@example.de" (same format as the server). */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) return "•••";
  return `${email[0]}•••${email.slice(at)}`;
}

/** ISO date → "15.12.2026". */
export function formatInviteDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : format(date, "dd.MM.yyyy");
}

/**
 * Accepts a bare code or a pasted invite link (`…/einladung/ABCD2345`) and
 * returns the normalized code, or `undefined` if it doesn't look like one.
 */
export function parseInviteInput(value: string): string | undefined {
  let raw = value.trim();
  const fromLink = raw.match(/\/einladung\/([^/?#\s]+)/i);
  if (fromLink) raw = decodeURIComponent(fromLink[1]);
  const code = raw.replace(/\s/g, "").toUpperCase();
  return /^[A-Z0-9-]{4,64}$/.test(code) ? code : undefined;
}
