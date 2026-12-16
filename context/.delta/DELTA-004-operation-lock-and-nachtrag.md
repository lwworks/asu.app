# DELTA-004: No Nachtrag marking and no lock

- **Contract:** ASU-R11, ASU-R12.
- **Reality:** Entries after the Einsatzende are not marked. There is no lock: after `OperationCompleted`,
  radio group, start time and squads are blocked in the UI, while name, location, notes and the monitoring
  person stay editable. `OperationArchived` exists but is never committed.
