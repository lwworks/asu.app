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
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

async function verifiedUser(env: Env, token: string, storeId: string) {
  const secret = new TextEncoder().encode(env.AUTH_JWT_SECRET);
  const claims = await jwtVerify(token, secret, {
    algorithms: ["HS256"],
    requiredClaims: ["exp", "orgId", "userId"],
  }).then(result => result.payload, () => null);
  if (!claims || claims.orgId !== storeId || typeof claims.userId !== "string" || !claims.userId) {
    return null;
  }
  return (await env.SYNC_ACCESS.roleFor(storeId, claims.userId)) ? claims.userId : null;
}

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

    if (url.pathname === "/rules" && request.method === "GET") {
      const org = url.searchParams.get("storeId");
      const client = url.searchParams.get("clientId");
      const bearer = request.headers.get("Authorization");
      const headers = { ...corsHeaders, "Cache-Control": "no-store" };
      if (!org || !client || client.length > 128 || !bearer?.startsWith("Bearer ")) {
        return new Response("Invalid request", { status: 400, headers });
      }
      const user = await verifiedUser(env, bearer.slice(7), org);
      if (!user || url.searchParams.get("userId") !== user) {
        return new Response("Access denied", { status: 403, headers });
      }
      const room = env.WEBSOCKET_SERVER.get(env.WEBSOCKET_SERVER.idFromName(org));
      const target = new URL("/rules", url);
      target.searchParams.set("storeId", org);
      target.searchParams.set("clientId", client);
      const result = await room.fetch(target.toString(), { headers: { [USER_HEADER]: user } });
      return new Response(result.body, {
        status: result.status,
        headers: { ...headers, "Content-Type": "application/json" },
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
          const user = await verifiedUser(env, payload.authToken, stores[0]);
          if (!user || ("userId" in payload && user !== payload.userId)) {
            throw new Error("Invalid sync identity");
          }
          upgrade.headers.set(USER_HEADER, user);
        },
      });
    }

    return new Response("Not found", { status: 404, headers: corsHeaders });
  },
};
