import { describe, expect, it } from "vitest";
import {
  applyAcknowledgements,
  evaluateAlerts,
  type SquadSnapshot,
} from "./rules";

const t0 = new Date("2026-12-08T10:00:00Z");
const at = (minutes: number) => new Date(t0.getTime() + minutes * 60_000);

const squad = (
  id: string,
  overrides: Partial<SquadSnapshot["squad"]> = {},
  extra: Partial<Omit<SquadSnapshot, "squad">> = {}
): SquadSnapshot => ({
  squad: {
    id,
    name: `Trupp ${id}`,
    status: "standby",
    safetyTeam: false,
    startedAt: null,
    operationId: "op",
    ...overrides,
  },
  members: [{ startPressure: 300, removedAt: null }],
  readings: [],
  pauses: [],
  ...extra,
});

const types = (squads: SquadSnapshot[], now = at(1)) =>
  evaluateAlerts({ operationId: "op", squads, now }).map((a) => a.type);

describe("safety team rule", () => {
  it("is quiet without active squads", () => {
    expect(types([squad("1")])).toEqual([]);
  });

  it("requires a standby safety team while a squad is active", () => {
    expect(types([squad("1", { status: "active", startedAt: t0 })])).toEqual([
      "safety-team-missing",
    ]);
  });

  it("is satisfied by a standby safety team with members", () => {
    expect(
      types([
        squad("1", { status: "active", startedAt: t0 }),
        squad("2", { safetyTeam: true }),
      ])
    ).toEqual([]);
  });

  it("counts a paused safety team as available", () => {
    expect(
      types([
        squad("1", { status: "active", startedAt: t0 }),
        squad("2", { safetyTeam: true, status: "paused", startedAt: t0 }),
      ])
    ).toEqual([]);
  });

  it("does not count an empty safety team", () => {
    expect(
      types([
        squad("1", { status: "active", startedAt: t0 }),
        squad("2", { safetyTeam: true }, { members: [] }),
      ])
    ).toEqual(["safety-team-missing"]);
  });

  it("fires when the safety team itself is deployed", () => {
    expect(
      types([squad("2", { safetyTeam: true, status: "active", startedAt: t0 })])
    ).toEqual(["safety-team-missing"]);
  });

  it("waits for the configured delay after the first squad started", () => {
    const squads = [
      squad("1", { status: "ended", startedAt: t0 }),
      squad("2", { status: "active", startedAt: at(3) }),
    ];
    const typesWithDelay = (now: Date) =>
      evaluateAlerts({
        operationId: "op",
        squads,
        now,
        safetyTeamAlertDelayMinutes: 5,
      }).map((a) => a.type);
    expect(typesWithDelay(at(4))).toEqual([]);
    expect(typesWithDelay(at(5))).toEqual(["safety-team-missing"]);
  });

  it("ignores paused squads (mask off)", () => {
    expect(types([squad("1", { status: "paused", startedAt: t0 })])).toEqual(
      []
    );
  });
});

describe("pressure rules", () => {
  const safety = squad("s", { safetyTeam: true });

  it("warns when the last reading is 10 active minutes old", () => {
    const active = squad("1", { status: "active", startedAt: t0 }, {
      members: [{ startPressure: 300, removedAt: null }],
      readings: [{ pressure: 280, timestamp: at(2) }],
    });
    expect(types([active, safety], at(11))).toEqual([]);
    expect(types([active, safety], at(12))).toEqual(["pressure-check-overdue"]);
  });

  it("uses a new key per reading", () => {
    const base = squad("1", { status: "active", startedAt: t0 });
    const first = evaluateAlerts({ operationId: "op", squads: [base], now: at(10) });
    const later = evaluateAlerts({
      operationId: "op",
      squads: [{ ...base, readings: [{ pressure: 250, timestamp: at(10) }] }],
      now: at(20),
    });
    const key = (alerts: typeof first) =>
      alerts.find((a) => a.type === "pressure-check-overdue")?.key;
    expect(key(first)).toBeDefined();
    expect(key(later)).toBeDefined();
    expect(key(first)).not.toEqual(key(later));
  });

  it("flags critical pressure", () => {
    const active = squad("1", { status: "active", startedAt: t0 }, {
      readings: [{ pressure: 80, timestamp: at(5) }],
    });
    expect(types([active, safety], at(8))).toContain("pressure-critical");
  });
});

describe("applyAcknowledgements", () => {
  const [alert] = evaluateAlerts({
    operationId: "op",
    squads: [squad("1", { status: "active", startedAt: t0 })],
    now: at(1),
  });

  it("mutes for two minutes, then sounds again", () => {
    const acks = [{ alertKey: alert.key, acknowledgedAt: at(1) }];
    expect(applyAcknowledgements([alert], acks, at(2))[0].muted).toBe(true);
    expect(applyAcknowledgements([alert], acks, at(3.5))[0].muted).toBe(false);
  });

  it("is unmuted without acknowledgement", () => {
    expect(applyAcknowledgements([alert], [], at(2))[0].muted).toBe(false);
  });
});
