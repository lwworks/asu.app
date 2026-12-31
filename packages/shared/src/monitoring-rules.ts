/** Rounding steps for displayed pressure (bar). Always rounded down. */
export const ROUNDING_STEPS = [1, 5, 10] as const;
export type RoundingStep = (typeof ROUNDING_STEPS)[number];

export type MonitoringRules = {
  readonly consumptionRate: number;
  readonly checkIntervalMinutes: number;
  readonly retreatPressure: number;
  readonly safetyTeamDelayMinutes: number;
  readonly roundingStep: RoundingStep;
  readonly muteMinutes: number;
  readonly toneRepeatSeconds: number;
  readonly defaultStartPressure: number;
  readonly minStartPressure: number;
};

export type RuleReceipt = {
  id: string;
  revision: number;
  rules: MonitoringRules;
};

export type MonitoringRuleKey = keyof MonitoringRules;

/** ASU-R02: the rules without an organization setting. */
export const DEFAULT_MONITORING_RULES: MonitoringRules = {
  consumptionRate: 10,
  checkIntervalMinutes: 10,
  retreatPressure: 60,
  safetyTeamDelayMinutes: 0,
  roundingStep: 5,
  muteMinutes: 2,
  toneRepeatSeconds: 5,
  defaultStartPressure: 300,
  minStartPressure: 270,
};

export const MONITORING_RULE_KEYS = Object.keys(
  DEFAULT_MONITORING_RULES
) as MonitoringRuleKey[];

/** Rules where zero is not allowed. */
export const POSITIVE_RULES: ReadonlySet<MonitoringRuleKey> = new Set([
  "consumptionRate",
  "checkIntervalMinutes",
  "toneRepeatSeconds",
  "defaultStartPressure",
]);

export function validRuleValue(key: MonitoringRuleKey, value: number) {
  return (
    Number.isSafeInteger(value) && value >= (POSITIVE_RULES.has(key) ? 1 : 0)
  );
}

/** Stored organization setting per rule; `null` means no setting. */
export type StoredMonitoringRules = Record<MonitoringRuleKey, number | null>;

/**
 * What a materializer stores for a rule value. A value SQLite or JavaScript
 * cannot hold exactly falls back to the default (`null`), so no synced event
 * can make the rules unreadable on replay.
 */
export const sanitizeRule = (value: number | null): number | null => {
  if (value === null) return null;
  const rounded = Math.max(0, Math.round(value));
  return Number.isSafeInteger(rounded) ? rounded : null;
};

const isRoundingStep = (value: number | null): value is RoundingStep =>
  ROUNDING_STEPS.some((step) => step === value);

export const resolveMonitoringRules = (
  stored: Partial<StoredMonitoringRules> | undefined
): MonitoringRules => {
  const value = (key: Exclude<MonitoringRuleKey, "roundingStep">) => {
    const raw = stored?.[key];
    return raw != null && validRuleValue(key, raw)
      ? raw
      : DEFAULT_MONITORING_RULES[key];
  };
  const roundingStep = stored?.roundingStep ?? null;
  return {
    consumptionRate: value("consumptionRate"),
    checkIntervalMinutes: value("checkIntervalMinutes"),
    retreatPressure: value("retreatPressure"),
    safetyTeamDelayMinutes: value("safetyTeamDelayMinutes"),
    roundingStep: isRoundingStep(roundingStep)
      ? roundingStep
      : DEFAULT_MONITORING_RULES.roundingStep,
    muteMinutes: value("muteMinutes"),
    toneRepeatSeconds: value("toneRepeatSeconds"),
    defaultStartPressure: value("defaultStartPressure"),
    minStartPressure: value("minStartPressure"),
  };
};
