import { DEFAULT_MONITORING_RULES } from "@/lib/monitoring-rules";
import { Schema } from "@livestore/livestore";
import { describe, expect, it, vi } from "vitest";
import { operationsEvents, operationsMaterializers } from "./index";

const created = operationsEvents.operationCreated;
const event = {
  id: "op",
  slug: "exercise",
  description: "Exercise",
  createdAt: "2026-12-01T10:00:00.000Z",
  recordKeeper: "Demo",
};

function replay(input: unknown, rows: unknown[]) {
  const args = Schema.decodeUnknownSync(created.schema)(input);
  const query = vi.fn().mockReturnValue(rows);
  const result = operationsMaterializers["v1.OperationCreated"](args, {
    currentFacts: new Map(),
    eventDef: created,
    query,
  });
  if (typeof result !== "object" || !("asSql" in result)) {
    throw new Error("Expected an operation insert");
  }
  return { values: result.asSql().bindValues, query };
}

describe("operation rule snapshots", () => {
  it("keeps all captured values even when replay sees different settings", () => {
    const rules = { ...DEFAULT_MONITORING_RULES, retreatPressure: 80 };
    const { values, query } = replay({ ...event, monitoringRules: rules }, []);
    expect(query).not.toHaveBeenCalled();
    expect(values).toContain(JSON.stringify(rules));
  });

  it("flags cached or superseded receipts without changing the saved rules", () => {
    const start = {
      ...event,
      monitoringRules: DEFAULT_MONITORING_RULES,
      rulesRevision: 0,
      rulesReceipt: "issued",
    };
    const online = replay(start, []);
    const cached = replay({ ...start, startedWithCachedRules: true }, []);
    const late = replay(start, [{ retreatPressure: 80 }]);
    expect(online.values).toContain(0);
    expect(cached.values).toContain(1);
    expect(late.values).toEqual(cached.values);
    expect(late.values).toContain(JSON.stringify(DEFAULT_MONITORING_RULES));
  });

  it("uses defaults for invalid snapshot fields without losing valid settings", () => {
    const monitoringRules = {
      ...DEFAULT_MONITORING_RULES,
      consumptionRate: 0,
      retreatPressure: -1,
      minStartPressure: 0,
      muteMinutes: 1e23,
      checkIntervalMinutes: 7,
    };
    const { values, query } = replay({ ...event, monitoringRules }, []);
    expect(query).not.toHaveBeenCalled();
    expect(values).toContain(
      JSON.stringify({
        ...DEFAULT_MONITORING_RULES,
        minStartPressure: 0,
        checkIntervalMinutes: 7,
      })
    );
  });

  it("reconstructs legacy operations from the settings at creation", () => {
    const { values } = replay(event, [{ safetyTeamDelayMinutes: 3 }]);
    expect(values).toContain(
      JSON.stringify({
        ...DEFAULT_MONITORING_RULES,
        safetyTeamDelayMinutes: 3,
      })
    );
  });

  it("can replay a legacy operation before the first settings event", () => {
    expect(replay(event, []).values).toContain(
      JSON.stringify(DEFAULT_MONITORING_RULES)
    );
  });
});
