import {
  MONITORING_RULE_KEYS,
  MonitoringRulesSchema,
  resolveMonitoringRules,
} from "@/lib/monitoring-rules";
import { ORG_SETTINGS_ID, orgSettingsTable } from "../org-settings";
import { Events, Schema, State } from "@livestore/livestore";

export const operationsTable = State.SQLite.table({
  name: "operation",
  columns: {
    id: State.SQLite.text({ primaryKey: true }),
    monitoringRules: State.SQLite.json({ schema: MonitoringRulesSchema }),
    rulesPossiblyStale: State.SQLite.boolean({ default: false }),
    description: State.SQLite.text({ default: "" }),
    slug: State.SQLite.text({ default: "" }),
    /** When the operation was actually created (log order). Never changes. */
    createdAt: State.SQLite.integer({
      schema: Schema.DateFromNumber,
    }),
    /** Einsatzbeginn, if it differs from `createdAt` (e.g. the alarm time). */
    startedAt: State.SQLite.integer({
      nullable: true,
      schema: Schema.DateFromNumber,
    }),
    /** Display name of the record keeper (Überwachende/r). */
    recordKeeper: State.SQLite.text({ nullable: true }),
    /** User id of the record keeper; `null` for legacy free-text entries. */
    recordKeeperId: State.SQLite.text({ nullable: true }),
    /** Einsatzort: address, free text. */
    location: State.SQLite.text({ nullable: true }),
    /** Coordinates when the location came from the device position. */
    locationLat: State.SQLite.real({ nullable: true }),
    locationLng: State.SQLite.real({ nullable: true }),
    /** Radio channel (Rufgruppe), free text. */
    radioGroup: State.SQLite.text({ nullable: true }),
    completedAt: State.SQLite.integer({
      nullable: true,
      schema: Schema.DateFromNumber,
    }),
    archivedAt: State.SQLite.integer({
      nullable: true,
      schema: Schema.DateFromNumber,
    }),
  },
});

export type Operation = typeof operationsTable.Type;

export const operationsEvents = {
  operationCreated: Events.synced({
    name: "v1.OperationCreated",
    schema: Schema.Struct({
      id: Schema.String,
      monitoringRules: Schema.optional(MonitoringRulesSchema),
      rulesRevision: Schema.optional(Schema.Number),
      rulesReceipt: Schema.optional(Schema.String),
      startedWithCachedRules: Schema.optional(Schema.Boolean),
      description: Schema.String,
      slug: Schema.String,
      createdAt: Schema.Date,
      startedAt: Schema.optional(Schema.Date),
      recordKeeper: Schema.String,
      recordKeeperId: Schema.optional(Schema.String),
      radioGroup: Schema.optional(Schema.String),
      location: Schema.optional(Schema.String),
      locationLat: Schema.optional(Schema.Number),
      locationLng: Schema.optional(Schema.Number),
    }),
  }),
  /** Empty location clears it. Coordinates only when taken from the device. */
  operationLocationSet: Events.synced({
    name: "v1.OperationLocationSet",
    schema: Schema.Struct({
      id: Schema.String,
      location: Schema.String,
      lat: Schema.optional(Schema.Number),
      lng: Schema.optional(Schema.Number),
    }),
  }),
  /** Empty string clears the description (Bezeichnung). The slug stays. */
  operationDescriptionUpdated: Events.synced({
    name: "v1.OperationDescriptionUpdated",
    schema: Schema.Struct({ id: Schema.String, description: Schema.String }),
  }),
  operationStartTimeUpdated: Events.synced({
    name: "v1.OperationStartTimeUpdated",
    schema: Schema.Struct({
      id: Schema.String,
      startedAt: Schema.optional(Schema.Date),
      /** Same as `startedAt`, only in events from local builds before it. */
      createdAt: Schema.optional(Schema.Date),
    }),
  }),
  /** Empty string clears the radio group. */
  radioGroupSet: Events.synced({
    name: "v1.RadioGroupSet",
    schema: Schema.Struct({ id: Schema.String, radioGroup: Schema.String }),
  }),
  /** @deprecated Free-text record keeper. Use `recordKeeperAssigned`. */
  recordKeeperUpdated: Events.synced({
    name: "v1.RecordKeeperUpdated",
    schema: Schema.Struct({ id: Schema.String, recordKeeper: Schema.String }),
  }),
  recordKeeperAssigned: Events.synced({
    name: "v1.RecordKeeperAssigned",
    schema: Schema.Struct({
      id: Schema.String,
      userId: Schema.String,
      name: Schema.String,
    }),
  }),
  operationCompleted: Events.synced({
    name: "v1.OperationCompleted",
    schema: Schema.Struct({ id: Schema.String, completedAt: Schema.Date }),
  }),
  operationArchived: Events.synced({
    name: "v1.OperationArchived",
    schema: Schema.Struct({ id: Schema.String, archivedAt: Schema.Date }),
  }),
};

export const operationsMaterializers = State.SQLite.materializers(
  operationsEvents,
  {
    "v1.OperationCreated": (
      {
        monitoringRules,
        rulesReceipt,
        startedWithCachedRules,
        id,
        description,
        slug,
        createdAt,
        startedAt,
        recordKeeper,
        recordKeeperId,
        radioGroup,
        location,
        locationLat,
        locationLng,
      },
      { query }
    ) => {
      // Compare at creation in log order, never against later admin changes.
      // An older receipt must show a warning even if its sender omitted the flag.
      const current =
        rulesReceipt || !monitoringRules
          ? resolveMonitoringRules(
              query(orgSettingsTable.where({ id: ORG_SETTINGS_ID }))[0]
            )
          : undefined;
      const snapshot = resolveMonitoringRules(monitoringRules ?? current);
      return operationsTable.insert({
        id,
        monitoringRules: snapshot,
        rulesPossiblyStale:
          !!startedWithCachedRules ||
          (!!current &&
            MONITORING_RULE_KEYS.some((key) => snapshot[key] !== current[key])),
        description,
        slug,
        createdAt,
        startedAt: startedAt ?? null,
        recordKeeper,
        recordKeeperId: recordKeeperId ?? null,
        radioGroup: radioGroup?.trim() || null,
        location: location?.trim() || null,
        locationLat: location?.trim() ? (locationLat ?? null) : null,
        locationLng: location?.trim() ? (locationLng ?? null) : null,
      });
    },
    "v1.OperationLocationSet": ({ id, location, lat, lng }) =>
      operationsTable
        .update({
          location: location.trim() || null,
          locationLat: location.trim() ? (lat ?? null) : null,
          locationLng: location.trim() ? (lng ?? null) : null,
        })
        .where({ id }),
    "v1.OperationDescriptionUpdated": ({ id, description }) =>
      operationsTable.update({ description: description.trim() }).where({ id }),
    "v1.OperationStartTimeUpdated": ({ id, startedAt, createdAt }) =>
      operationsTable
        .update({ startedAt: startedAt ?? createdAt ?? null })
        .where({ id }),
    "v1.RadioGroupSet": ({ id, radioGroup }) =>
      operationsTable
        .update({ radioGroup: radioGroup.trim() || null })
        .where({ id }),
    "v1.RecordKeeperUpdated": ({ id, recordKeeper }) =>
      operationsTable
        .update({ recordKeeper, recordKeeperId: null })
        .where({ id }),
    "v1.RecordKeeperAssigned": ({ id, userId, name }) =>
      operationsTable
        .update({ recordKeeper: name, recordKeeperId: userId })
        .where({ id }),
    "v1.OperationCompleted": ({ id, completedAt }) =>
      operationsTable.update({ completedAt }).where({ id }),
    "v1.OperationArchived": ({ id, archivedAt }) =>
      operationsTable.update({ archivedAt }).where({ id }),
  }
);
