import type { MonitoringRules } from "@/lib/monitoring-rules";
import {
  computePressure,
  squadStartPressure,
  type PauseInterval,
  type PressureReading,
  type PressureState,
} from "@/lib/pressure";
import type { Squad } from "@/livestore/schema/operation/squad";
import type { SquadMember } from "@/livestore/schema/operation/squad-member";
import type { ActiveAlert, Alert, AlertSeverity } from "./types";

const MINUTE = 60_000;

export type SquadSnapshot = {
  squad: Pick<
    Squad,
    "id" | "name" | "status" | "safetyTeam" | "startedAt" | "operationId"
  >;
  members: Pick<SquadMember, "startPressure" | "removedAt">[];
  readings: PressureReading[];
  pauses: PauseInterval[];
};

export const squadPressureState = (
  { squad, members, readings, pauses }: SquadSnapshot,
  now: Date,
  rules: Pick<
    MonitoringRules,
    "consumptionRate" | "roundingStep" | "defaultStartPressure"
  >
): PressureState | null => {
  if (!squad.startedAt) return null;
  return computePressure({
    startPressure: squadStartPressure(members, rules.defaultStartPressure),
    startedAt: squad.startedAt,
    readings,
    pauses,
    now,
    rules,
  });
};

export const evaluateAlerts = ({
  operationId,
  squads,
  now,
  rules,
}: {
  operationId: string;
  squads: SquadSnapshot[];
  now: Date;
  rules: MonitoringRules;
}): Alert[] => {
  const alerts: Alert[] = [];

  const active = squads.filter(({ squad }) => squad.status === "active");
  // A paused safety team (mask off, outside the hazard area) is available too.
  const availableSafetyTeams = squads.filter(
    ({ squad, members }) =>
      squad.safetyTeam &&
      (squad.status === "standby" || squad.status === "paused") &&
      members.some((member) => member.removedAt === null)
  );

  const firstStart = Math.min(
    ...squads.map(({ squad }) => squad.startedAt?.getTime() ?? Infinity)
  );
  const safetyTeamRequired =
    now.getTime() - firstStart >= rules.safetyTeamDelayMinutes * MINUTE;

  if (
    active.length > 0 &&
    availableSafetyTeams.length === 0 &&
    safetyTeamRequired
  ) {
    alerts.push({
      key: `safety-team-missing:${operationId}`,
      type: "safety-team-missing",
      severity: "critical",
      operationId,
      text: "Kein Sicherheitstrupp in Bereitstellung.",
    });
  }

  for (const snapshot of active) {
    const { squad } = snapshot;
    const state = squadPressureState(snapshot, now, rules);
    if (!state) continue;

    if (state.predicted <= rules.retreatPressure) {
      alerts.push({
        key: `pressure-critical:${squad.id}`,
        type: "pressure-critical",
        severity: "critical",
        operationId,
        squadId: squad.id,
        text: `${squad.name} muss den Rückzug antreten.`,
      });
    }

    if (state.minutesSinceReading >= rules.checkIntervalMinutes) {
      alerts.push({
        key: `pressure-check-overdue:${squad.id}:${state.anchor.timestamp.getTime()}`,
        type: "pressure-check-overdue",
        severity: "warning",
        operationId,
        squadId: squad.id,
        text: `Druckabfrage bei ${squad.name} erforderlich.`,
      });
    }
  }

  return alerts;
};

const severityOrder: Record<AlertSeverity, number> = {
  critical: 0,
  warning: 1,
};

export const applyAcknowledgements = (
  alerts: Alert[],
  acknowledgements: { alertKey: string; acknowledgedAt: Date }[],
  now: Date,
  /** How long an acknowledged but unresolved alert stays muted. */
  muteMinutes: number
): ActiveAlert[] => {
  const latest = new Map<string, Date>();
  for (const { alertKey, acknowledgedAt } of acknowledgements) {
    const previous = latest.get(alertKey);
    if (!previous || acknowledgedAt > previous) {
      latest.set(alertKey, acknowledgedAt);
    }
  }
  return alerts
    .map((alert) => {
      const acknowledgedAt = latest.get(alert.key) ?? null;
      const muted =
        acknowledgedAt !== null &&
        now.getTime() - acknowledgedAt.getTime() < muteMinutes * MINUTE;
      return { ...alert, acknowledgedAt, muted };
    })
    .sort(
      (a, b) =>
        Number(a.muted) - Number(b.muted) ||
        severityOrder[a.severity] - severityOrder[b.severity]
    );
};
