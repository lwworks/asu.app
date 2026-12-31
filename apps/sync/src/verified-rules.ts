import type { RuleReceipt } from "@asu/shared";
import {
  effectiveRules,
  matchesReceipt,
  type RuleEvent,
  type Snapshot,
} from "./rule-snapshot.ts";

// The Durable Object is organization-specific. Only the authenticated account
// and its LiveStore client can submit a receipt issued for this revision.
function key(user: string, client: string, revision: number) {
  return JSON.stringify(["rules", user, client, revision]);
}

export async function issueReceipt(
  storage: DurableObjectStorage,
  db: D1Database,
  dbName: string,
  user: string,
  client: string
) {
  // The adapter supplies the physical table name. Never use a request parameter as SQL.
  if (!/^eventlog_[0-9]+_[a-zA-Z0-9_]+$/.test(dbName))
    throw new Error("Invalid event table");
  const { results } = await db
    .prepare(
      `SELECT seqNum, name, args FROM ${dbName}
     WHERE name IN ('v1.MonitoringRulesSet','v1.SafetyTeamAlertDelaySet') ORDER BY seqNum`
    )
    .all<RuleEvent>();
  const current = effectiveRules(results);
  const id = key(user, client, current.revision);
  return storage.transaction(async (tx) => {
    const existing = await tx.get<RuleReceipt>(id);
    if (existing) return existing;
    const receipt = { ...current, id: crypto.randomUUID() };
    await tx.put(id, receipt);
    return receipt;
  });
}

export async function verifyStarts(
  storage: DurableObjectStorage,
  user: string,
  batch: readonly { name: string; clientId: string; args: unknown }[]
) {
  for (const event of batch) {
    if (event.name !== "v1.OperationCreated") continue;
    const args = event.args as Snapshot | null;
    const revision = args?.rulesRevision;
    if (
      !args ||
      typeof revision !== "number" ||
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      !event.clientId ||
      event.clientId.length > 128
    )
      return false;
    const receipt = await storage.get<RuleReceipt>(
      key(user, event.clientId, revision)
    );
    if (!matchesReceipt(args, receipt)) return false;
  }
  return true;
}
