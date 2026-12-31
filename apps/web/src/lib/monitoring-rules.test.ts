import { describe, expect, it } from "vitest";
import {
  DEFAULT_MONITORING_RULES,
  MONITORING_RULE_KEYS,
  ROUNDING_STEPS,
  resolveMonitoringRules,
  sanitizeRule,
  validRuleValue,
  type StoredMonitoringRules,
} from "./monitoring-rules";

const noSettings = Object.fromEntries(
  MONITORING_RULE_KEYS.map((key) => [key, null])
) as StoredMonitoringRules;

describe("resolveMonitoringRules", () => {
  it("uses the ASU-R02 defaults without an organization setting", () => {
    expect(resolveMonitoringRules(undefined)).toEqual(DEFAULT_MONITORING_RULES);
    expect(resolveMonitoringRules(noSettings)).toEqual(DEFAULT_MONITORING_RULES);
  });

  it("uses the organization setting where present", () => {
    expect(
      resolveMonitoringRules({
        ...noSettings,
        retreatPressure: 80,
        roundingStep: 10,
        safetyTeamDelayMinutes: 0,
      })
    ).toEqual({
      ...DEFAULT_MONITORING_RULES,
      retreatPressure: 80,
      roundingStep: 10,
      safetyTeamDelayMinutes: 0,
    });
  });

  it("ignores an unknown rounding step", () => {
    expect(
      resolveMonitoringRules({ ...noSettings, roundingStep: 7 }).roundingStep
    ).toBe(DEFAULT_MONITORING_RULES.roundingStep);
  });
});

describe("ASU-R01 input limits", () => {
  it.each([
    ["consumptionRate", false],
    ["checkIntervalMinutes", false],
    ["toneRepeatSeconds", false],
    ["defaultStartPressure", false],
    ["retreatPressure", true],
    ["minStartPressure", true],
    ["safetyTeamDelayMinutes", true],
    ["muteMinutes", true],
  ] as const)("checks the full input range for %s", (key, allowZero) => {
    expect(validRuleValue(key, 0)).toBe(allowZero);
    expect(validRuleValue(key, 1)).toBe(true);
    expect(validRuleValue(key, Number.MAX_SAFE_INTEGER)).toBe(true);
    for (const invalid of [-1, 7.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(validRuleValue(key, invalid)).toBe(false);
    }
  });

  it("only offers 1, 5 and 10 bar rounding steps", () => {
    expect(ROUNDING_STEPS).toEqual([1, 5, 10]);
    for (const roundingStep of ROUNDING_STEPS) {
      expect(resolveMonitoringRules({ ...noSettings, roundingStep }).roundingStep)
        .toBe(roundingStep);
    }
  });
});

describe("sanitizeRule", () => {
  it("stores whole, non-negative numbers", () => {
    expect(sanitizeRule(80.4)).toBe(80);
    expect(sanitizeRule(-3)).toBe(0);
    expect(sanitizeRule(null)).toBeNull();
  });

  it("falls back to the default for values that cannot be stored exactly", () => {
    expect(sanitizeRule(Number.MAX_SAFE_INTEGER + 2)).toBeNull();
    expect(sanitizeRule(1e23)).toBeNull();
    expect(sanitizeRule(Number.NaN)).toBeNull();
    expect(sanitizeRule(Number.POSITIVE_INFINITY)).toBeNull();
  });
});
