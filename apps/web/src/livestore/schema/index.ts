import {
  orgSettingsEvents,
  orgSettingsMaterializers,
  orgSettingsTable,
} from "./org-settings";
import { makeSchema, State } from "@livestore/livestore";
import { forcesEvents, forcesMaterializers, forcesTable } from "./force";
import {
  operationsEvents,
  operationsMaterializers,
  operationsTable,
} from "./operation";
import {
  alertAcknowledgementsTable,
  alertEvents,
  alertMaterializers,
} from "./operation/alert";
import {
  operationNotesEvents,
  operationNotesMaterializers,
  operationNotesTable,
} from "./operation/note";
import {
  squadsEvents,
  squadPausesTable,
  squadsMaterializers,
  squadsTable,
} from "./operation/squad";
import {
  squadLogsEvents,
  squadLogsMaterializers,
  squadLogsTable,
} from "./operation/squad-log";
import {
  squadMembersEvents,
  squadMembersMaterializers,
  squadMembersTable,
} from "./operation/squad-member";
import { uiSettingsEvents, uiSettingsTable } from "./ui-settings";

export const tables = {
  uiSettings: uiSettingsTable,
  operations: operationsTable,
  operationNotes: operationNotesTable,
  squads: squadsTable,
  squadPauses: squadPausesTable,
  alertAcknowledgements: alertAcknowledgementsTable,
  squadLogs: squadLogsTable,
  squadMembers: squadMembersTable,
  forces: forcesTable,
  orgSettings: orgSettingsTable,
};

export const events = {
  ...uiSettingsEvents,
  ...operationsEvents,
  ...operationNotesEvents,
  ...squadsEvents,
  ...alertEvents,
  ...squadLogsEvents,
  ...squadMembersEvents,
  ...forcesEvents,
  ...orgSettingsEvents,
};

const materializers = {
  ...operationsMaterializers,
  ...operationNotesMaterializers,
  ...squadsMaterializers,
  ...alertMaterializers,
  ...squadLogsMaterializers,
  ...squadMembersMaterializers,
  ...forcesMaterializers,
  ...orgSettingsMaterializers,
};

const state = State.SQLite.makeState({ tables, materializers });

export const schema = makeSchema({ events, state });
