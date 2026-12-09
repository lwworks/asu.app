import { Events, Schema, State } from "@livestore/livestore";

export const operationsTable = State.SQLite.table({
  name: "operation",
  columns: {
    id: State.SQLite.text({ primaryKey: true }),
    description: State.SQLite.text({ default: "" }),
    slug: State.SQLite.text({ default: "" }),
    createdAt: State.SQLite.integer({
      schema: Schema.DateFromNumber,
    }),
    /** Display name of the record keeper (Überwachende/r). */
    recordKeeper: State.SQLite.text({ nullable: true }),
    /** User id of the record keeper; `null` for legacy free-text entries. */
    recordKeeperId: State.SQLite.text({ nullable: true }),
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
      description: Schema.String,
      slug: Schema.String,
      createdAt: Schema.Date,
      recordKeeper: Schema.String,
      recordKeeperId: Schema.optional(Schema.String),
      radioGroup: Schema.optional(Schema.String),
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
    "v1.OperationCreated": ({
      id,
      description,
      slug,
      createdAt,
      recordKeeper,
      recordKeeperId,
      radioGroup,
    }) =>
      operationsTable.insert({
        id,
        description,
        slug,
        createdAt,
        recordKeeper,
        recordKeeperId: recordKeeperId ?? null,
        radioGroup: radioGroup?.trim() || null,
      }),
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
