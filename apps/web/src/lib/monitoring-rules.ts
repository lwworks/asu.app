/** Rounding steps for displayed pressure (bar). Always rounded down. */
export const ROUNDING_STEPS = [1, 5, 10] as const;
export type RoundingStep = (typeof ROUNDING_STEPS)[number];

/** Monitoring rules an organization maintains (ASU-R01). */
export type MonitoringRules = {
  /** Assumed air consumption (bar/min) when no measured rate is available. */
  consumptionRate: number;
  /** A new pressure reading is required after this many active minutes. */
  checkIntervalMinutes: number;
  /** At or below this predicted pressure (bar) the squad must retreat. */
  retreatPressure: number;
  /** Minutes after the first squad started before a missing safety team alerts. */
  safetyTeamDelayMinutes: number;
  roundingStep: RoundingStep;
  /** How long an acknowledged alert stays muted. */
  muteMinutes: number;
  /** How often an unmuted alert repeats its tone. */
  toneRepeatSeconds: number;
  /** Start pressure (bar) assumed when no member has one. */
  defaultStartPressure: number;
  /** Start pressures (bar) below this are flagged. */
  minStartPressure: number;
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
  stored: StoredMonitoringRules | undefined
): MonitoringRules => {
  const value = (key: Exclude<MonitoringRuleKey, "roundingStep">) =>
    stored?.[key] ?? DEFAULT_MONITORING_RULES[key];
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
