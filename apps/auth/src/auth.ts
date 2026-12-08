import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type * as schema from "./schema.ts";
import type { Bindings } from "./types.ts";
import { sendEmail } from "./email/send.ts";
import { otpEmail } from "./email/templates.ts";

export function getAuth(
  db: DrizzleD1Database<typeof schema>,
  env: Bindings,
  ctx: ExecutionContext
) {
  return betterAuth({
    database: drizzleAdapter(db, { provider: "sqlite" }),
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    emailAndPassword: {
      enabled: true,
    },
    plugins: [
      emailOTP({
        // Accounts are created via /registrieren only (with a name). Without this,
        // an OTP sign-in for an unknown email silently creates a nameless user.
        disableSignUp: true,
        async sendVerificationOTP({ email, otp, type }) {
          await sendEmail(env, { to: email, ...otpEmail({ otp, type }) });
        },
      }),
    ],
    trustedOrigins: env.CORS_ORIGINS?.split(",") ?? [],
    advanced: {
      // BetterAuth sends emails (e.g. OTP) after responding. On Workers, the
      // isolate may be torn down once the response is sent unless the
      // promise is registered with waitUntil.
      backgroundTasks: {
        handler: (promise) => ctx.waitUntil(promise),
      },
      defaultCookieAttributes: {
        sameSite: "none",
        secure: true,
      },
    },
  });
}
