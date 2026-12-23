# DELTA-006: Member Startdruck resets the prediction

- **Contract:** ASU-R03, ASU-R04.
- **Reality:** Every squad log entry with a pressure counts as a reading, including „Truppführer/in …
  hinzugefügt“ with the Startdruck. When a squad is started with an earlier Startzeit (entered late), that entry
  is newer than the start, so the prediction restarts at the Startdruck „now“: after 12 minutes Restdruck shows
  300 bar instead of at most 180 bar, the Druckabfrage alert does not fire, and the Rückzug alert would come too
  late. Reproduced by `tools/verify/bin/verify drive alerts`. Readings come from `logsWithPressure$`
  (`components/operation/squads/card/stats.tsx`, `alerts/use-operation-alerts.ts`).
