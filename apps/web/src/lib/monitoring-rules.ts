import { Schema } from "@livestore/livestore";

import { ROUNDING_STEPS, type MonitoringRules } from "@asu/shared";
export {
  DEFAULT_MONITORING_RULES,
  MONITORING_RULE_KEYS,
  POSITIVE_RULES,
  ROUNDING_STEPS,
  resolveMonitoringRules,
  sanitizeRule,
  validRuleValue,
  type MonitoringRuleKey,
  type MonitoringRules,
  type RoundingStep,
  type StoredMonitoringRules,
} from "@asu/shared";

/** Monitoring rules an organization maintains (ASU-R01). */
export const MonitoringRulesSchema = Schema.Struct({
  /** Assumed air consumption (bar/min) when no measured rate is available. */
  consumptionRate: Schema.Number,
  /** A new pressure reading is required after this many active minutes. */
  checkIntervalMinutes: Schema.Number,
  /** At or below this predicted pressure (bar) the squad must retreat. */
  retreatPressure: Schema.Number,
  /** Minutes after the first squad started before a missing safety team alerts. */
  safetyTeamDelayMinutes: Schema.Number,
  roundingStep: Schema.Literal(...ROUNDING_STEPS),
  /** How long an acknowledged alert stays muted. */
  muteMinutes: Schema.Number,
  /** How often an unmuted alert repeats its tone. */
  toneRepeatSeconds: Schema.Number,
  /** Start pressure (bar) assumed when no member has one. */
  defaultStartPressure: Schema.Number,
  /** Start pressures (bar) below this are flagged. */
  minStartPressure: Schema.Number,
}) satisfies Schema.Schema<MonitoringRules>;
