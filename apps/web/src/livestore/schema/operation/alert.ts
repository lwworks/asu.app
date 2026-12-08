import { Events, Schema, State } from "@livestore/livestore";

/**
 * Alerts themselves are derived live from the operation state (see
 * `src/alerts/`). Only acknowledgements are persisted and synced, so every
 * device silences an alert at once and the event log documents who
 * acknowledged what.
 */
export const alertAcknowledgementsTable = State.SQLite.table({
  name: "alertAcknowledgement",
  columns: {
    id: State.SQLite.text({ primaryKey: true }),
    operationId: State.SQLite.text(),
    alertKey: State.SQLite.text(),
    alertType: State.SQLite.text(),
    squadId: State.SQLite.text({ nullable: true }),
    title: State.SQLite.text(),
    acknowledgedAt: State.SQLite.integer({ schema: Schema.DateFromNumber }),
    userId: State.SQLite.text({ nullable: true }),
    userName: State.SQLite.text({ nullable: true }),
  },
});

export type AlertAcknowledgement = typeof alertAcknowledgementsTable.Type;

export const alertEvents = {
  alertAcknowledged: Events.synced({
    name: "v1.AlertAcknowledged",
    schema: Schema.Struct({
      id: Schema.String,
      operationId: Schema.String,
      alertKey: Schema.String,
      alertType: Schema.String,
      squadId: Schema.optional(Schema.String),
      title: Schema.String,
      acknowledgedAt: Schema.Date,
      userId: Schema.optional(Schema.String),
      userName: Schema.optional(Schema.String),
    }),
  }),
};

export const alertMaterializers = State.SQLite.materializers(alertEvents, {
  "v1.AlertAcknowledged": ({ squadId, userId, userName, ...rest }) =>
    alertAcknowledgementsTable.insert({
      ...rest,
      squadId: squadId ?? null,
      userId: userId ?? null,
      userName: userName ?? null,
    }),
});
