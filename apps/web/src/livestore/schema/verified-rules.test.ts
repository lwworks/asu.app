import { describe, expect, it } from "vitest";
import {
  DEFAULT_MONITORING_RULES as defaults,
  MONITORING_RULE_KEYS,
} from "@asu/shared";
import {
  effectiveRules,
  matchesReceipt,
} from "../../../../sync/src/rule-snapshot";

describe("verified operation rules", () => {
  const receipt = { rules: defaults, revision: 3, id: "verified" };
  const args = {
    monitoringRules: defaults,
    rulesRevision: 3,
    rulesReceipt: receipt.id,
  };
  it("uses only settings in log order, including legacy values and resets", () => {
    expect(effectiveRules([])).toEqual({ rules: defaults, revision: 0 });
    expect(
      effectiveRules([
        {
          seqNum: 2,
          name: "v1.SafetyTeamAlertDelaySet",
          args: '{"minutes":4}',
        },
        {
          seqNum: 7,
          name: "v1.MonitoringRulesSet",
          args: '{"retreatPressure":80,"muteMinutes":0}',
        },
        {
          seqNum: 9,
          name: "v1.MonitoringRulesSet",
          args: '{"retreatPressure":null}',
        },
      ])
    ).toEqual({
      rules: { ...defaults, safetyTeamDelayMinutes: 4, muteMinutes: 0 },
      revision: 9,
    });
  });
  it("requires a matching receipt and a complete snapshot", () => {
    expect(matchesReceipt(args, receipt)).toBe(true);
    expect(
      matchesReceipt({ ...args, startedWithCachedRules: true }, receipt)
    ).toBe(true);
    expect(
      matchesReceipt({ ...args, startedWithCachedRules: "false" }, receipt)
    ).toBe(false);
    expect(matchesReceipt(args, undefined)).toBe(false);
    expect(matchesReceipt({}, receipt)).toBe(false);
    expect(matchesReceipt({ ...args, rulesRevision: 4 }, receipt)).toBe(false);
    expect(
      matchesReceipt({ ...args, rulesReceipt: "different" }, receipt)
    ).toBe(false);
    expect(
      matchesReceipt(
        { ...args, monitoringRules: { ...defaults, muteMinutes: undefined } },
        receipt
      )
    ).toBe(false);
  });
  it.each(MONITORING_RULE_KEYS)("refuses a change to %s", (key) => {
    expect(
      matchesReceipt(
        {
          ...args,
          monitoringRules: { ...defaults, [key]: defaults[key] + 1 },
        },
        receipt
      )
    ).toBe(false);
  });
});
