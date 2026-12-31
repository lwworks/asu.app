import { makeAuthorizedDurableObject } from "@livestore/sync-cf/cf-worker";
import type { Env } from "./index.ts";
import { canPush } from "./permissions.ts";
import { issueReceipt, verifyStarts } from "./verified-rules.ts";

export const USER_HEADER = "X-ASU-Sync-User";

export const WebSocketServer = makeAuthorizedDurableObject<Env>({
  // The worker sets this after JWT verification. Tags survive socket hibernation.
  socketTags(request) {
    const userId = request.headers.get(USER_HEADER);
    if (!userId) throw new Error("Missing verified sync identity");
    return [userId];
  },
  async readStore(request, { dbName, storage, env }) {
    const url = new URL(request.url);
    const user = request.headers.get(USER_HEADER);
    const client = url.searchParams.get("clientId");
    if (url.pathname !== "/rules" || !user || !client) return new Response(null, { status: 403 });
    return Response.json(await issueReceipt(storage, env.DB, dbName, user, client));
  },
  async authorizePush({ batch }, { storeId, tags, storage, env }) {
    if (tags.length !== 1 || !tags[0]) return false;
    const role = await env.SYNC_ACCESS.roleFor(storeId, tags[0]);
    return canPush(role, batch) && verifyStarts(storage, tags[0], batch);
  },
});
