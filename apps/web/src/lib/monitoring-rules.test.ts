import { describe, expect, it } from "vitest";
import {
  DEFAULT_MONITORING_RULES,
  MONITORING_RULE_KEYS,
  resolveMonitoringRules,
  sanitizeRule,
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
