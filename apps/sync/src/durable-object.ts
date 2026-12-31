import { makeAuthorizedDurableObject } from "@livestore/sync-cf/cf-worker";
import type { Env } from "./index.ts";
import { canPush } from "./permissions.ts";

export const USER_HEADER = "X-ASU-Sync-User";

export const WebSocketServer = makeAuthorizedDurableObject<Env>({
  // The worker sets this after JWT verification. Tags survive socket hibernation.
  socketTags(request) {
    const userId = request.headers.get(USER_HEADER);
    if (!userId) throw new Error("Missing verified sync identity");
    return [userId];
  },
  async authorizePush({ batch }, { storeId, tags, env }) {
    if (tags.length !== 1 || !tags[0]) return false;
    const role = await env.SYNC_ACCESS.roleFor(storeId, tags[0]);
    return canPush(role, batch);
  },
});
