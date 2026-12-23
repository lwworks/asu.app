# DELTA-002: Admin rules are enforced in the UI only

- **Contract:** ASU-R06, ASU-R07.
- **Reality:** The auth worker enforces admin rights for organization details, roles and invites
  (`apps/auth/src/routes/orgs.ts`, `invites.ts`). The sync worker (`apps/sync/src/index.ts`) accepts every
  event from every member, so operation defaults and the monitoring rules (`v1.MonitoringRulesSet`) are
  admin-only only in the UI (`settings/pages/operations.tsx`), and Personal is editable by every user.
