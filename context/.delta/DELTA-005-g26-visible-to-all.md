# DELTA-005: G26.3 dates reach every user

- **Contract:** ASU-R14.
- **Reality:** `medicalCheck` is a field of `ForceCreated` / `ForceUpdated` in the organization's LiveStore
  event log (`apps/web/src/livestore/schema/force.ts`), which is synced in full to every user's device and
  shown in the Personal table.
- **Note:** Closing this touches ASU-C01: dates already in synced events cannot be removed from the log.
