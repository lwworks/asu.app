import { handleWebSocket } from "@livestore/sync-cf/cf-worker";
import { jwtVerify } from "jose";
import type { OrgRole } from "@asu/shared";
import { USER_HEADER } from "./durable-object.ts";

export { WebSocketServer } from "./durable-object.ts";

export interface Env {
  SYNC_ACCESS: { roleFor(orgId: string, userId: string): Promise<OrgRole | null> };
  AUTH_JWT_SECRET: string;
  ADMIN_SECRET: string;
  WEBSOCKET_SERVER: DurableObjectNamespace;
  DB: D1Database;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === "/health") {
      return new Response("ok", { headers: corsHeaders });
    }

    if (url.pathname === "/time") {
      return new Response(JSON.stringify({ now: Date.now() }), {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      });
    }

    if (url.pathname.endsWith("/websocket")) {
      const stores = url.searchParams.getAll("storeId");
      if (stores.length !== 1 || !stores[0]) {
        return new Response("Invalid store", { status: 400, headers: corsHeaders });
      }
      const upgrade = new Request(request);
      upgrade.headers.delete(USER_HEADER);
      return handleWebSocket(upgrade, env, ctx, {
        headers: corsHeaders,
        validatePayload: async (payload) => {
          if (
            !payload ||
            typeof payload !== "object" ||
            !("authToken" in payload) ||
            typeof payload.authToken !== "string"
          ) {
            throw new Error("Missing auth token");
          }
          const secret = new TextEncoder().encode(env.AUTH_JWT_SECRET);
          const { payload: claims } = await jwtVerify(payload.authToken, secret, {
            algorithms: ["HS256"],
            requiredClaims: ["exp", "orgId", "userId"],
          });
          if (claims.orgId !== stores[0] || typeof claims.userId !== "string" || !claims.userId) {
            throw new Error("Invalid sync identity");
          }
          if ("userId" in payload && claims.userId !== payload.userId) {
            throw new Error("Sync account mismatch");
          }
          if (!(await env.SYNC_ACCESS.roleFor(stores[0], claims.userId))) {
            throw new Error("Organization access denied");
          }
          upgrade.headers.set(USER_HEADER, claims.userId);
        },
      });
    }

    return new Response("Not found", { status: 404, headers: corsHeaders });
  },
};
