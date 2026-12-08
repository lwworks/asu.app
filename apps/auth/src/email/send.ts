import type { Bindings } from "../types.ts";

export type EmailMessage = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
};

const DEFAULT_FROM = "ASÜ.APP <noreply@xn--as-yka.app>";

/**
 * Sends an email via the Resend HTTP API.
 *
 * Without RESEND_API_KEY (local dev), the message is logged instead of sent,
 * so OTP codes and invite links stay visible in the wrangler console.
 */
export async function sendEmail(env: Bindings, message: EmailMessage) {
  if (!env.RESEND_API_KEY) {
    console.log(
      `[email:dev] to=${[message.to].flat().join(",")} subject="${message.subject}"\n${message.text}`
    );
    return;
  }

  const send = () =>
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM || DEFAULT_FROM,
        to: [message.to].flat(),
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });

  let res = await send();
  // Resend rate-limits per second; bulk invites can hit that. Back off briefly.
  for (let attempt = 1; res.status === 429 && attempt <= 3; attempt++) {
    const retryAfter = Number(res.headers.get("retry-after"));
    const waitMs =
      retryAfter > 0 ? Math.min(retryAfter * 1000, 5000) : 600 * attempt;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    res = await send();
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`Resend error ${res.status}: ${body}`);
    throw new Error("E-Mail konnte nicht gesendet werden");
  }
}
