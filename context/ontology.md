# Ontology

- **Verified rules** are the organization's effective monitoring settings confirmed by the sync worker.
  A receipt identifies the exact values verified for one account, organization and LiveStore client.

- **Druckabfrage:** Asking a deployed squad for its current cylinder pressure over radio. Due every interval
  set by the organization (ASU-R01). Code: `pressure-check-overdue`, `checkIntervalMinutes`.
- **Restdruckwarneinrichtung:** Warning device on the breathing apparatus that sounds between 55 and 65 bar.
  It is the trigger for the Rückzug.
- **Rückzug:** The squad leaves the hazard area. Indicated by the Restdruckwarneinrichtung.
- **Rückzugsdruck:** The pressure at which the app predicts the Rückzug. The default (ASU-R02) is the middle
  of the Restdruckwarneinrichtung's range. Code: `retreatPressure`, alert `pressure-critical`.
- **Admin / Nutzer:** The two roles of a user in an organization. UI shows "Nutzer" for the role `member`.
  At least one Admin always remains.
- **Sicherheitstrupp:** Squad held ready to rescue deployed squads. Code: `safetyTeam`.
- **Trupp status:** In Bereitstellung (`standby`, ready, not deployed), Im Einsatz (`active`, deployed),
  Pausiert (`paused`, mask off), Beendet (`ended`). Transitions: `spec.md`.
- **Einsatzverlauf:** The complete, chronological record of an operation, shown in the app and exported as
  PDF (`einsatz-log-<slug>.pdf`). Also called Protokoll. Code: event log.
- **Einsatzende / beendet:** The operation is over (`OperationCompleted`, `completedAt`). Still editable.
- **Nachtrag:** Any entry made after the Einsatzende, e.g. added later at the fire station.
- **Gesperrt:** Final state after the Einsatzende. Read-only; protocol view, download and export only.
- **G26.3 / Belastungsübung:** Dates of a person's last medical check and last stress exercise, stored in
  Personal (`medicalCheck`, `annualTraining`). The app stores them only; it does not check validity.
- **Personal:** The organization's breathing-apparatus wearers (`forces`).
- **Organisation:** A fire brigade unit, e.g. an Ortsfeuerwehr or a Gemeindefeuerwehr. A registered
  Organisation uses ASÜ.APP as a tenant: own users, rules, Personal and operations (`organization` table,
  LiveStore `storeId = orgId`). Personal and squad members also name an Organisation, which may be one that
  does not use ASÜ.APP, given as free text (`organization` string field).
- **Startdruck / Mindestdruck:** Startdruck is a member's cylinder pressure when the squad starts; the
  squad's Startdruck is the lowest of its members. Below the Mindestdruck the app warns "Druck zu niedrig"
  without blocking.
