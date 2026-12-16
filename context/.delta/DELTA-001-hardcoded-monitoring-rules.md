# DELTA-001: Monitoring rules are hard-coded

- **Contract:** ASU-R01.
- **Reality:** Only the Sicherheitstrupp delay is an organization setting (`SafetyTeamAlertDelaySet`). All
  other rules are constants: consumption, interval, Rückzugsdruck, rounding and default Startdruck in
  `PRESSURE_CONFIG` (`apps/web/src/lib/pressure.ts`), mute duration in `ACKNOWLEDGEMENT_SNOOZE_MS`
  (`apps/web/src/alerts/rules.ts`), tone repetition in `operation-alerts.tsx`, Mindestdruck in
  `member-form.tsx`.
