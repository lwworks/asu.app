type Rendered = { subject: string; html: string; text: string };

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Minimal, email-client-safe layout (tables + inline styles). */
function layout(content: string) {
  return `<!doctype html>
<html lang="de">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:8px;overflow:hidden;">
        <tr><td style="background:#18181b;padding:16px 24px;">
          <span style="color:#F1FF00;font-weight:700;font-size:18px;letter-spacing:0.02em;">ASÜ.APP</span>
        </td></tr>
        <tr><td style="padding:32px 24px;font-size:15px;line-height:1.6;">
          ${content}
        </td></tr>
      </table>
      <p style="max-width:480px;margin:16px auto 0;font-size:12px;color:#71717a;line-height:1.5;">
        Du erhältst diese E-Mail, weil sie über ASÜ.APP angefordert wurde. Falls du damit nichts anfangen kannst, kannst du sie ignorieren.
      </p>
    </td></tr>
  </table>
</body>
</html>`;
}

function button(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td style="background:#F1FF00;border-radius:6px;">
  <a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 20px;color:#18181b;font-weight:600;text-decoration:none;">${escapeHtml(label)}</a>
</td></tr></table>`;
}

export function otpEmail({
  otp,
  type,
}: {
  otp: string;
  type: "sign-in" | "email-verification" | "forget-password" | string;
}): Rendered {
  const purpose =
    type === "sign-in"
      ? "zum Anmelden"
      : type === "forget-password"
        ? "zum Zurücksetzen deines Passworts"
        : "zum Bestätigen deiner E-Mail-Adresse";

  return {
    subject: `${otp} ist dein ASÜ.APP-Code`,
    text: `Dein Code ${purpose}: ${otp}\n\nDer Code ist 5 Minuten gültig.`,
    html: layout(`
      <p style="margin:0 0 16px;">Dein Code ${purpose}:</p>
      <p style="margin:0 0 16px;font-size:32px;font-weight:700;letter-spacing:0.2em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${escapeHtml(otp)}</p>
      <p style="margin:0;color:#71717a;">Der Code ist 5 Minuten gültig.</p>
    `),
  };
}

export function inviteEmail({
  orgName,
  inviterName,
  url,
  code,
  expiresAt,
}: {
  orgName: string;
  inviterName: string;
  url: string;
  code: string;
  expiresAt: Date;
}): Rendered {
  const expires = expiresAt.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Berlin",
  });

  return {
    subject: `Einladung zu ${orgName} auf ASÜ.APP`,
    text: `${inviterName} hat dich zu „${orgName}“ auf ASÜ.APP eingeladen.\n\nEinladung annehmen: ${url}\n\nEinladungscode: ${code}\nGültig bis ${expires}. Die Einladung gilt nur für diese E-Mail-Adresse.`,
    html: layout(`
      <p style="margin:0 0 16px;"><strong>${escapeHtml(inviterName)}</strong> hat dich zu <strong>${escapeHtml(orgName)}</strong> auf ASÜ.APP eingeladen.</p>
      ${button(url, "Einladung annehmen")}
      <p style="margin:0 0 8px;color:#71717a;">Oder gib diesen Code in der App ein: <strong style="color:#18181b;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${escapeHtml(code)}</strong></p>
      <p style="margin:0;color:#71717a;">Gültig bis ${expires}. Die Einladung gilt nur für diese E-Mail-Adresse.</p>
    `),
  };
}
