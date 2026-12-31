import {
  MONITORING_RULE_KEYS,
  resolveMonitoringRules,
  sanitizeRule,
  validRuleValue,
  type RuleReceipt,
  type StoredMonitoringRules,
} from "@asu/shared";

export type RuleEvent = { seqNum: number; name: string; args: string };

export function effectiveRules(events: RuleEvent[]) {
  const values: Partial<StoredMonitoringRules> = {};
  for (const { name, args } of events) {
    const data = JSON.parse(args);
    if (name === "v1.SafetyTeamAlertDelaySet") {
      values.safetyTeamDelayMinutes = sanitizeRule(data.minutes);
    } else if (name === "v1.MonitoringRulesSet") {
      for (const key of MONITORING_RULE_KEYS) {
        const value = data[key];
        if (value !== undefined)
          values[key] = validRuleValue(key, value) ? value : null;
      }
    }
  }
  return {
    rules: resolveMonitoringRules(values),
    revision: events[events.length - 1]?.seqNum ?? 0,
  };
}

export type Snapshot = {
  monitoringRules?: unknown;
  rulesReceipt?: unknown;
  rulesRevision?: unknown;
  startedWithCachedRules?: unknown;
};

export function matchesReceipt(
  args: Snapshot,
  receipt: RuleReceipt | undefined
) {
  const rules = args.monitoringRules;
  return (
    !!receipt &&
    (args.startedWithCachedRules === undefined ||
      typeof args.startedWithCachedRules === "boolean") &&
    args.rulesReceipt === receipt.id &&
    args.rulesRevision === receipt.revision &&
    !!rules &&
    typeof rules === "object" &&
    Object.keys(rules).length === MONITORING_RULE_KEYS.length &&
    MONITORING_RULE_KEYS.every(
      (key) => (rules as Record<string, unknown>)[key] === receipt.rules[key]
    )
  );
}
