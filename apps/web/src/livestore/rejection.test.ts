import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

// Test the exact pinned implementation the browser uses, including its private
// rebase helper. An upgrade which removes our patch must break this test.
const requireFromStore = createRequire(createRequire(import.meta.url).resolve("@livestore/livestore"));
const common = pathToFileURL(requireFromStore.resolve("@livestore/common"));
const { rejectPending, SyncState } = await import(new URL("./sync/syncstate.js", common).href);
const { EncodedWithMeta } = await import(new URL("./schema/LiveStoreEvent.js", common).href);

const sequence = (global: number) => ({ global, client: 0 });
const event = (name: string, n: number) => new EncodedWithMeta({
  name, args: {}, clientId: "test", sessionId: "local",
  seqNum: sequence(n), parentSeqNum: sequence(n - 1),
});

describe("LiveStore write rejection", () => {
  it("preserves operations before and after a denied edit and later queued readings", () => {
    const inFlight = event("v1.OperationCreated", 1);
    const note = event("v1.OperationNoteCreated", 2);
    const denied = event("v1.MonitoringRulesSet", 3);
    const start = event("v1.SquadStarted", 4);
    const reading = event("v1.SquadLogCreatedWithPressure", 5);
    const state = new SyncState({
      pending: [inFlight, note, denied, start, reading],
      upstreamHead: sequence(0), localHead: sequence(5),
    });
    const result = rejectPending(state, { batch: [note, denied, start], events: [denied] }, () => false);
    expect(result.rollbackEvents).toEqual([note, denied, start, reading]);
    expect(result.newSyncState.pending).toHaveLength(4);
    expect(result.newSyncState.pending[0]).toBe(inFlight);
    expect(result.newSyncState.localHead).toEqual(sequence(4));
    for (const [i, original] of [note, start, reading].entries()) {
      expect(result.newEvents[i]).toMatchObject({
        name: original.name, parentSeqNum: sequence(i + 1), seqNum: sequence(i + 2),
      });
    }
  });

  it("recovers a mixed replay even if a pull already confirmed the first operation", () => {
    const confirmed = event("v1.OperationCreated", 1);
    const denied = event("v1.MonitoringRulesSet", 2);
    const reading = event("v1.SquadLogCreatedWithPressure", 3);
    const state = new SyncState({
      pending: [denied, reading], upstreamHead: sequence(1), localHead: sequence(3),
    });
    const batch = [confirmed, denied, reading];
    const result = rejectPending(state, { batch, events: [denied] }, () => false);
    expect(result.newEvents).toHaveLength(1);
    expect(result.newEvents[0]).toMatchObject({ name: reading.name, seqNum: sequence(2) });
    expect(rejectPending(result.newSyncState, { batch, events: [denied] }, () => false)).toBeUndefined();
  });

  it("retains the local sequence of a display preference preceding an admin edit", () => {
    const pref = event("uiSettings", 1).rebase(sequence(3), true);
    const denied = event("v1.ForceArchived", 4);
    const state = new SyncState({
      pending: [pref, denied], upstreamHead: sequence(3), localHead: sequence(4),
    });
    const result = rejectPending(state, { batch: [denied], events: [denied] },
      (item: { name: string }) => item.name === pref.name);
    expect(result.newSyncState.localHead).toEqual({ global: 3, client: 1 });
    expect(pref.rebase(result.newSyncState.localHead, true).seqNum).toEqual({ global: 3, client: 2 });
  });

  it("returns to the last synced head when only a denied edit is pending", () => {
    const denied = event("v1.ForceArchived", 4);
    const state = new SyncState({
      pending: [denied], upstreamHead: sequence(3), localHead: sequence(4),
    });
    const result = rejectPending(state, { batch: [denied], events: [denied] }, () => false);
    expect(result.newSyncState.pending).toEqual([]);
    expect(result.newSyncState.localHead).toEqual(sequence(3));
  });
});
