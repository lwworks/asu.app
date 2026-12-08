import { Events, Schema, State } from "@livestore/livestore";

export const squadsTable = State.SQLite.table({
  name: "squad",
  columns: {
    id: State.SQLite.text({ primaryKey: true }),
    name: State.SQLite.text(),
    operationId: State.SQLite.text(),
    createdAt: State.SQLite.integer({
      schema: Schema.DateFromNumber,
    }),
    status: State.SQLite.text({
      schema: Schema.Literal("active", "standby", "paused", "ended", "archived"),
    }),
    safetyTeam: State.SQLite.boolean(),
    startedAt: State.SQLite.integer({
      schema: Schema.DateFromNumber,
      nullable: true,
    }),
    pausedAt: State.SQLite.integer({
      schema: Schema.DateFromNumber,
      nullable: true,
    }),
    totalPausedMs: State.SQLite.integer({ default: 0 }),
    endedAt: State.SQLite.integer({
      schema: Schema.DateFromNumber,
      nullable: true,
    }),
    endPressuresCompletedAt: State.SQLite.integer({
      schema: Schema.DateFromNumber,
      nullable: true,
    }),
    archivedAt: State.SQLite.integer({
      schema: Schema.DateFromNumber,
      nullable: true,
    }),
  },
});

export type Squad = typeof squadsTable.Type;

/** One row per pause, derived from the pause/resume events. */
export const squadPausesTable = State.SQLite.table({
  name: "squadPause",
  columns: {
    id: State.SQLite.text({ primaryKey: true }),
    squadId: State.SQLite.text(),
    pausedAt: State.SQLite.integer({ schema: Schema.DateFromNumber }),
    resumedAt: State.SQLite.integer({
      schema: Schema.DateFromNumber,
      nullable: true,
    }),
  },
});

export type SquadPause = typeof squadPausesTable.Type;

export const squadsEvents = {
  squadCreated: Events.synced({
    name: "v1.SquadCreated",
    schema: Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      operationId: Schema.String,
      createdAt: Schema.Date,
      status: Schema.Literal("active", "standby", "ended"),
      safetyTeam: Schema.Boolean,
    }),
  }),
  squadStarted: Events.synced({
    name: "v1.SquadStarted",
    schema: Schema.Struct({ id: Schema.String, startedAt: Schema.Date }),
  }),
  squadEnded: Events.synced({
    name: "v1.SquadEnded",
    schema: Schema.Struct({ id: Schema.String, endedAt: Schema.Date }),
  }),
  endPressuresCompleted: Events.synced({
    name: "v1.EndPressuresCompleted",
    schema: Schema.Struct({
      id: Schema.String,
      endPressuresCompletedAt: Schema.Date,
    }),
  }),
  squadArchived: Events.synced({
    name: "v1.SquadArchived",
    schema: Schema.Struct({ id: Schema.String, archivedAt: Schema.Date }),
  }),
  squadPaused: Events.synced({
    name: "v1.SquadPaused",
    schema: Schema.Struct({
      id: Schema.String,
      pausedAt: Schema.Date,
      pressure: Schema.Number,
    }),
  }),
  squadResumed: Events.synced({
    name: "v1.SquadResumed",
    schema: Schema.Struct({
      id: Schema.String,
      resumedAt: Schema.Date,
      totalPausedMs: Schema.Number,
    }),
  }),
  squadNameUpdated: Events.synced({
    name: "v1.SquadNameUpdated",
    schema: Schema.Struct({ id: Schema.String, name: Schema.String }),
  }),
  squadSafetyTeamChanged: Events.synced({
    name: "v1.SquadSafetyTeamChanged",
    schema: Schema.Struct({ id: Schema.String, safetyTeam: Schema.Boolean }),
  }),
};

export const squadsMaterializers = State.SQLite.materializers(squadsEvents, {
  "v1.SquadCreated": ({
    id,
    name,
    operationId,
    createdAt,
    status,
    safetyTeam,
  }) =>
    squadsTable.insert({
      id,
      name,
      operationId,
      createdAt,
      status,
      safetyTeam,
    }),
  "v1.SquadStarted": ({ id, startedAt }) =>
    squadsTable.update({ startedAt, status: "active" }).where({ id }),
  "v1.SquadEnded": ({ id, endedAt }) =>
    squadsTable.update({ endedAt, status: "ended" }).where({ id }),
  "v1.EndPressuresCompleted": ({ id, endPressuresCompletedAt }) =>
    squadsTable.update({ endPressuresCompletedAt }).where({ id }),
  "v1.SquadArchived": ({ id, archivedAt }) =>
    squadsTable.update({ archivedAt, status: "archived" }).where({ id }),
  "v1.SquadPaused": ({ id, pausedAt }) => [
    squadsTable.update({ status: "paused", pausedAt }).where({ id }),
    squadPausesTable.insert({
      id: `${id}-${pausedAt.getTime()}`,
      squadId: id,
      pausedAt,
    }).onConflict("id", "ignore"),
  ],
  "v1.SquadResumed": ({ id, resumedAt, totalPausedMs }) => [
    squadsTable
      .update({ status: "active", pausedAt: null, totalPausedMs })
      .where({ id }),
    squadPausesTable
      .update({ resumedAt })
      .where({ squadId: id, resumedAt: null }),
  ],
  "v1.SquadNameUpdated": ({ id, name }) =>
    squadsTable.update({ name }).where({ id }),
  "v1.SquadSafetyTeamChanged": ({ id, safetyTeam }) =>
    squadsTable.update({ safetyTeam }).where({ id }),
});
