import { describe, expect, it } from "vitest";
import { DEFAULT_MONITORING_RULES, type MonitoringRules } from "./monitoring-rules";
import {
  activeMs,
  computePressure,
  squadStartPressure,
  type PauseInterval,
  type PressureReading,
} from "./pressure";

const t0 = new Date("2026-12-08T10:00:00Z");
const at = (minutes: number) => new Date(t0.getTime() + minutes * 60_000);
const reading = (minutes: number, pressure: number): PressureReading => ({
  timestamp: at(minutes),
  pressure,
});

const compute = (
  now: number,
  readings: PressureReading[] = [],
  pauses: PauseInterval[] = [],
  startPressure = 300,
  rules: Partial<MonitoringRules> = {}
) =>
  computePressure({
    startPressure,
    startedAt: t0,
    readings,
    pauses,
    now: at(now),
    rules: { ...DEFAULT_MONITORING_RULES, ...rules },
  });

describe("computePressure", () => {
  it("uses the default rate without readings", () => {
    expect(compute(0).predicted).toBe(300);
    expect(compute(5).predicted).toBe(250);
    expect(compute(5).rateSource).toBe("default");
  });

  it("uses the organization's consumption rate without readings", () => {
    const state = compute(5, [], [], 300, { consumptionRate: 20 });
    expect(state.rate).toBe(20);
    expect(state.predicted).toBe(200);
  });

  it("never becomes negative", () => {
    expect(compute(120).predicted).toBe(0);
  });

  it("rounds down to 5 bar", () => {
    expect(compute(0, [], [], 283).predicted).toBe(280);
    expect(compute(0.5).predicted).toBe(295);
  });

  it("rounds down to the organization's step", () => {
    expect(compute(0, [], [], 287, { roundingStep: 10 }).predicted).toBe(280);
    expect(compute(0, [], [], 287, { roundingStep: 5 }).predicted).toBe(285);
    expect(compute(0, [], [], 287, { roundingStep: 1 }).predicted).toBe(287);
  });

  it("derives the rate from the latest readings", () => {
    // 300 -> 260 in 8 min = 5 bar/min
    const state = compute(12, [reading(8, 260)]);
    expect(state.rateSource).toBe("measured");
    expect(state.rate).toBe(5);
    expect(state.predicted).toBe(240);
  });

  it("uses the latest reading, not the lowest one (typo correction)", () => {
    const state = compute(6, [reading(5, 15), reading(5.5, 250)]);
    expect(state.anchor.pressure).toBe(250);
    expect(state.predicted).toBeGreaterThan(200);
  });

  it("accepts a higher reading and does not derive a rate across the rise", () => {
    const state = compute(21, [reading(10, 200), reading(20, 300)]);
    expect(state.anchor.pressure).toBe(300);
    expect(state.rateSource).toBe("default");
    expect(state.predicted).toBe(290);
  });

  it("never rises between readings", () => {
    const readings = [reading(3, 270), reading(9, 230)];
    let previous = Infinity;
    for (let minute = 9; minute <= 40; minute += 0.25) {
      const { predicted } = compute(minute, readings);
      expect(predicted).toBeLessThanOrEqual(previous);
      previous = predicted;
    }
  });

  it("never exceeds the latest reading", () => {
    expect(compute(10, [reading(10, 212)]).predicted).toBeLessThanOrEqual(212);
  });

  it("ignores readings before the start (no negative rate)", () => {
    const state = compute(10, [{ timestamp: at(-5), pressure: 200 }]);
    expect(state.anchor.pressure).toBe(300);
    expect(state.predicted).toBe(200);
  });

  it("does not derive a rate from readings too close together", () => {
    // 20 seconds after the start: would be 30 bar/min, use default instead
    const state = compute(1, [reading(1 / 3, 290)]);
    expect(state.rateSource).toBe("default");
    expect(Number.isFinite(state.predicted)).toBe(true);
  });

  it("clamps implausible measured rates", () => {
    expect(compute(3, [reading(2, 100)]).rate).toBe(40);
    expect(compute(10, [reading(10, 299)]).rate).toBe(3);
  });

  it("treats future readings (clock skew) as now", () => {
    const state = compute(10, [{ timestamp: at(10.1), pressure: 220 }]);
    expect(state.anchor.pressure).toBe(220);
    expect(state.minutesSinceReading).toBe(0);
    expect(state.predicted).toBe(220);
  });

  it("does not consume air while paused", () => {
    const pauses = [{ pausedAt: at(10), resumedAt: null }];
    const readings = [reading(10, 200)];
    expect(compute(10, readings, pauses).predicted).toBe(200);
    expect(compute(40, readings, pauses).predicted).toBe(200);
  });

  it("excludes past pauses after resuming", () => {
    // paused 10–30 with 200 bar, resumed: 5 active min since at 10 bar/min
    const pauses = [{ pausedAt: at(10), resumedAt: at(30) }];
    const state = compute(35, [reading(10, 200)], pauses);
    expect(state.minutesSinceReading).toBe(5);
    expect(state.rate).toBe(10);
    expect(state.predicted).toBe(150);
  });

  it("excludes pauses when deriving the rate", () => {
    // 300 -> 260 over 24 wall minutes, of which 20 paused: 10 bar/min
    const pauses = [{ pausedAt: at(2), resumedAt: at(22) }];
    const state = compute(24, [reading(24, 260)], pauses);
    expect(state.rate).toBe(10);
  });
});

describe("activeMs", () => {
  it("returns 0 for reversed intervals", () => {
    expect(activeMs(at(5), at(1), [])).toBe(0);
  });
});

describe("squadStartPressure", () => {
  it("ignores removed members and missing pressures", () => {
    expect(
      squadStartPressure(
        [
          { startPressure: 200, removedAt: at(1) },
          { startPressure: 280, removedAt: null },
          { startPressure: 0, removedAt: null },
        ],
        300
      )
    ).toBe(280);
  });

  it("falls back to the organization's default start pressure", () => {
    expect(squadStartPressure([], 200)).toBe(200);
  });
});
