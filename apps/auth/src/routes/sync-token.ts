import { Hono } from "hono";
import type { AppEnv } from "../types.ts";
import { SignJWT } from "jose";
import { requireAuth } from "../middleware/auth.ts";
import { requireOrgAccess } from "../lib/access.ts";
import { apiError } from "../lib/http.ts";
import type { SyncTokenPayload } from "@asu/shared";

const app = new Hono<AppEnv>();

app.use("*", requireAuth);

app.get("/", async (c) => {
  const user = c.get("user");
  const orgId = c.req.query("orgId");

  if (!orgId) {
    return apiError(c, 400, "missing_org", "orgId fehlt.");
  }

  const access = await requireOrgAccess(c, orgId);
  if (access instanceof Response) return access;

  const secret = new TextEncoder().encode(c.env.JWT_SECRET);
  const payload: Omit<SyncTokenPayload, "exp"> = {
    userId: user.id,
    orgId,
  };

  const token = await new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("1h")
    .sign(secret);

  return c.json({ token });
});

export default app;
