# DELTA-003: Archived squads vanish from the record

- **Contract:** ASU-R09, ASU-R10.
- **Reality:** Archiving a squad writes no log entry, and `operationSquads$` filters out archived squads, so
  their earlier entries ("Trupp erstellt", members added) disappear from the Einsatzverlauf and the PDF
  (`apps/web/src/components/operation/overview/event-log.tsx`). Other unlogged changes are not yet audited.
