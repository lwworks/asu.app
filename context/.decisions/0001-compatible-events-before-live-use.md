# 0001: Compatible event history before live use

- **Status:** Accepted (2026-12-16)
- **Context:** The event log is the source of truth (LiveStore, one Durable Object per organization). So far
  the app is used only in exercises, so a reset would lose only exercise data.
- **Evidence:** The event log is never rewritten (LiveStore); reading old events needs every event version
  and its materializer (`apps/web/livestore-migrations.md`). Lukas confirmed the exercise data is worth keeping.
- **Options:**
  - Allow breaking schema changes until the first live operation, resetting organization stores each time.
    Leaner schema, but loses the organizations' exercise records and needs a coordinated production reset.
  - Keep the event history compatible from now on (ASU-C01). Legacy events and fields stay.
- **Decision:** Compatible from now on. Versioned events are cheap; production resets are not. Agents follow
  one rule instead of one rule with a cut-over date.
