/**
 * Prediction of a squad's remaining breathing-air pressure.
 *
 * Invariants (covered by `pressure.test.ts`):
 * - The latest measured reading is the anchor, never the lowest one. A higher
 *   reading than before is accepted as-is (correction / cylinder change).
 * - Between readings the prediction only ever decreases.
 * - The prediction is never negative and never above the latest reading.
 * - No air is consumed while the squad is paused (mask off).
 * - The consumption rate is only derived from readings that lie far enough
 *   apart and is clamped to a plausible range; otherwise a default is used.
 * - The displayed value is rounded down (conservative).
 */

export const PRESSURE_CONFIG = {
  /** bar/min assumed when no measured rate is available. */
  defaultRate: 10,
  /** Lower / upper bound for a measured consumption rate (bar/min). */
  minRate: 3,
  maxRate: 40,
  /** Minimum active time between two readings to derive a rate. */
  minRateWindowMinutes: 2,
  /** Displayed pressure is rounded down to this step. */
  step: 5,
  /** At or below this predicted pressure the squad must retreat. */
  criticalPressure: 60,
  /** A new pressure reading is required after this many active minutes. */
  checkIntervalMinutes: 10,
  /** Start pressure assumed when no member has one. */
  defaultStartPressure: 300,
} as const;

export type PressureReading = { pressure: number; timestamp: Date };
export type PauseInterval = { pausedAt: Date; resumedAt: Date | null };

export type PressureState = {
  /** Predicted pressure, rounded down to `step`. */
  predicted: number;
  /** Latest measured reading the prediction is based on. */
  anchor: PressureReading;
  /** Consumption rate in bar/min used for the prediction. */
  rate: number;
  rateSource: "measured" | "default";
  /** Active (non-paused) minutes since the anchor reading. */
  minutesSinceReading: number;
};

const MINUTE = 60_000;

/** Milliseconds between `from` and `to` that were not spent paused. */
export const activeMs = (
  from: Date,
  to: Date,
  pauses: PauseInterval[],
  now: Date = to
): number => {
  const start = from.getTime();
  const end = to.getTime();
  if (end <= start) return 0;
  let paused = 0;
  for (const pause of pauses) {
    const pauseStart = Math.max(pause.pausedAt.getTime(), start);
    const pauseEnd = Math.min((pause.resumedAt ?? now).getTime(), end);
    if (pauseEnd > pauseStart) paused += pauseEnd - pauseStart;
  }
  return Math.max(0, end - start - paused);
};

const isValidPressure = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Lowest start pressure of the given (non-removed) members. */
export const squadStartPressure = (
  members: { startPressure: number | null; removedAt: Date | null }[]
): number => {
  const pressures = members
    .filter((member) => member.removedAt === null)
    .map((member) => member.startPressure)
    .filter((pressure): pressure is number => isValidPressure(pressure) && pressure > 0);
  return pressures.length > 0
    ? Math.min(...pressures)
    : PRESSURE_CONFIG.defaultStartPressure;
};

export const computePressure = ({
  startPressure,
  startedAt,
  readings,
  pauses,
  now,
}: {
  startPressure: number;
  startedAt: Date;
  readings: PressureReading[];
  pauses: PauseInterval[];
  now: Date;
}): PressureState => {
  const nowMs = now.getTime();
  const startMs = startedAt.getTime();

  // Readings at/before the start are covered by the start pressure itself.
  // Readings "from the future" (clock skew between devices) count as now.
  const series: PressureReading[] = [
    { pressure: Math.max(0, startPressure), timestamp: startedAt },
    ...readings
      .filter(
        (reading) =>
          isValidPressure(reading.pressure) &&
          reading.timestamp.getTime() > startMs
      )
      .map((reading) => ({
        pressure: reading.pressure,
        timestamp:
          reading.timestamp.getTime() > nowMs ? now : reading.timestamp,
      }))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()),
  ];

  const anchorIndex = series.length - 1;
  const anchor = series[anchorIndex];

  // A rise starts a new segment: readings before it are not comparable.
  let segmentStart = 0;
  for (let i = 1; i < series.length; i++) {
    if (series[i].pressure > series[i - 1].pressure) segmentStart = i;
  }

  let rate: number = PRESSURE_CONFIG.defaultRate;
  let rateSource: PressureState["rateSource"] = "default";
  for (let i = anchorIndex - 1; i >= segmentStart; i--) {
    const minutes =
      activeMs(series[i].timestamp, anchor.timestamp, pauses, now) / MINUTE;
    if (minutes >= PRESSURE_CONFIG.minRateWindowMinutes) {
      const measured = (series[i].pressure - anchor.pressure) / minutes;
      rate = Math.min(
        PRESSURE_CONFIG.maxRate,
        Math.max(PRESSURE_CONFIG.minRate, measured)
      );
      rateSource = "measured";
      break;
    }
  }

  const minutesSinceReading =
    activeMs(anchor.timestamp, now, pauses, now) / MINUTE;
  const raw = anchor.pressure - rate * minutesSinceReading;
  const clamped = Math.min(anchor.pressure, Math.max(0, raw));
  const predicted =
    Math.floor(clamped / PRESSURE_CONFIG.step) * PRESSURE_CONFIG.step;

  return { predicted, anchor, rate, rateSource, minutesSinceReading };
};
