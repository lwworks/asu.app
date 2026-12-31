import type { OrgRole } from "@asu/shared";

// A new synced event must explicitly declare who may write it.
const operationEvents = new Set([
  "v1.OperationCreated",
  "v1.OperationLocationSet",
  "v1.OperationDescriptionUpdated",
  "v1.OperationStartTimeUpdated",
  "v1.RadioGroupSet",
  "v1.RecordKeeperUpdated",
  "v1.RecordKeeperAssigned",
  "v1.OperationCompleted",
  "v1.OperationArchived",
  "v1.OperationNoteCreated",
  "v1.SquadCreated",
  "v1.SquadStarted",
  "v1.SquadEnded",
  "v1.EndPressuresCompleted",
  "v1.SquadArchived",
  "v1.SquadPaused",
  "v1.SquadResumed",
  "v1.SquadNameUpdated",
  "v1.SquadSafetyTeamChanged",
  "v1.SquadMemberCreated",
  "v1.SquadMemberUpdated",
  "v1.SquadMemberRemoved",
  "v1.SquadMemberStartPressureUpdated",
  "v1.SquadMemberEndPressureUpdated",
  "v1.SquadLogCreatedWithText",
  "v1.SquadLogCreatedWithPressure",
  "v1.SquadLogCreatedWithTextAndPressure",
  "v1.AlertAcknowledged",
]);

const adminEvents = new Set([
  "v1.DefaultRadioGroupSet",
  "v1.MonitoringRulesSet",
  "v1.SafetyTeamAlertDelaySet",
  "v1.ForceCreated",
  "v1.ForceUpdated",
  "v1.ForceArchived",
]);

export function canPush(
  role: OrgRole | null,
  batch: readonly { name: string }[]
): boolean {
  if (role !== "admin" && role !== "member") return false;
  return batch.every(({ name }) =>
    operationEvents.has(name) || (role === "admin" && adminEvents.has(name))
  );
}
