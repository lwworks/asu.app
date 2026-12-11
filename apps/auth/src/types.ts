import type { DrizzleD1Database } from "drizzle-orm/d1";
import type * as schema from "./schema.ts";

export type Bindings = {
  DB: D1Database;
  UPLOADS: R2Bucket;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  JWT_SECRET: string;
  CORS_ORIGINS: string;
  /** Resend API key. If unset (local dev), emails are logged instead of sent. */
  RESEND_API_KEY?: string;
  /** Sender, e.g. `ASÜ.APP <noreply@xn--as-yka.app>`. Domain must be verified in Resend. */
  EMAIL_FROM?: string;
  /** Public web app URL used for links in emails, e.g. https://www.xn--as-yka.app */
  APP_URL?: string;
  /** Google Geocoding API key for reverse geocoding (Einsatzort from GPS). */
  GOOGLE_MAPS_API_KEY?: string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Auth = { handler: (request: Request) => any; api: { getSession: (opts: { headers: Headers }) => any } };

export type AppEnv = {
  Bindings: Bindings;
  Variables: {
    db: DrizzleD1Database<typeof schema>;
    auth: Auth;
    user: { id: string; email: string; name: string };
    session: { id: string };
  };
};
