# Spec

Today's logic, exact and short. Agents update this file in the same PR when approved behavior changes.
Rules that must hold are in `requirements.md`; this file says how the app satisfies them today.

## Organization permissions (ASU-R05–R07)

Members and admins can run operations. Only admins can import, add, edit or archive Personal and change
organization defaults or monitoring rules. The auth worker checks organization details, roles and invites.
The sync worker verifies the signed user and organization on connection and asks the auth worker for
current membership before each write batch. One forbidden or unclassified event rejects the entire batch
before storage and broadcast. Offline changes use the role at upload time. A denied admin edit rolls
back locally. The client resubmits permitted operation events from the batch and retries temporary
access lookup failures. Existing events remain readable.

Local logs and pending writes belong to one user and organization. A different account on the same
device opens its own store. Before upgrading, sync older devices while signed in as the original user.
The new app leaves the old organization-only local stores untouched because their queued writes have
no verified owner.

## Operation

- On phones, `/einsaetze` puts the clock below the logo and the operation list below „Neuer Einsatz“.
  When visible, „Erste Schritte“ follows the list in the stacked layout.

- Created from „Neuer Einsatz“ with Startzeit (`dd.MM.yyyy HH:mm`, a future time is dropped), Bezeichnung,
  Einsatzort (optional GPS with reverse geocoding) and Rufgruppe (pre-filled from the organization default).
- Slug `yyyyMMdd-HHmm-<bezeichnung>`, de-duplicated with `-2`, `-3` against this device's data only.
- The creator becomes Überwachende/r; any user can take over.
- „Mit Trupp starten“ also creates „Trupp 1“ as deployed, without members.
- Einsatzbeginn must not be in the future or after the first squad start. Einsatzende must not be before the
  last squad end and is blocked while a started squad has not ended.

## Squads

- Status flow: In Bereitstellung (`standby`) → Im Einsatz (`active`) ⇄ Pausiert (`paused`) → Beendet (`ended`).
  Archiving is possible only in Bereitstellung.
- Start needs at least one member. An optional start time `HH:mm[:ss]` in the future is read as yesterday.
- Pausing needs a pressure reading above 0. No air is consumed while paused.
- Ending needs a confirmation within 2 seconds; afterwards each member's Enddruck (0 to Startdruck) is entered.
- The squad's Startdruck is the lowest member Startdruck (default from the monitoring rules, ±10 steps in the
  form). A member Startdruck below the Mindestdruck is flagged.

## Monitoring rules

Code in `packages/shared/src/monitoring-rules.ts` defines the settings. Admins set the ASU-R01 rules under Einstellungen → Einsätze →
Überwachung; non-admins see them read-only. They are stored per organization by the synced event
`v1.MonitoringRulesSet` (absent field unchanged, `null` back to the ASU-R02 default). Saving an empty field
resets the rule to its default. The form accepts whole numbers within JavaScript’s safe integer range
and enforces the minimum values and rounding choices in ASU-R01. Invalid numeric fields fall back
individually to their defaults during replay. The older `v1.SafetyTeamAlertDelaySet` still sets the
Sicherheitstrupp delay.

The start form requests the current rules on opening and again at submission. The sync worker checks
membership and resolves all nine values from the organization's event history, including defaults for
a new organization. It issues a receipt for that account, LiveStore client and rule revision. The
device caches the latest receipt. Both start buttons require a first successful sync. A denied
session blocks starts. Offline or after a three-second timeout the form can use the cached receipt
with a warning. A pending local settings edit alone cannot authorize a new snapshot.

Each new `v1.OperationCreated` carries the rules, revision, receipt ID and offline indicator. Before
accepting the batch, the worker matches all nine values to the stored receipt. The operation and
monitoring views warn if the device used cached rules or the snapshot differs from the settings at
creation in log order. This also covers a delayed upload after an admin edit. Reconnecting never
replaces an operation's rules.
Every squad, pressure estimate, alert and tone uses that snapshot. Editing the reported start time or
changing organization settings leaves the snapshot intact. For creation events without a snapshot,
replay resolves the settings at that event’s position in the log.

## Pressure prediction

Code: `apps/web/src/lib/pressure.ts`, invariants tested in `pressure.test.ts`.

- Readings are all squad log entries with a pressure, including „Einsatz gestartet“ and „… hinzugefügt“ with
  the member's Startdruck (see DELTA-006).
- The latest reading is the anchor; a higher reading than before starts a new segment.
- Consumption: measured from two readings at least 2 active minutes apart, clamped to 3–40 bar/min; otherwise
  the assumed consumption.
- The displayed pressure is rounded down to the rounding step; readings in the future count as now.

## Alerts

Code: `apps/web/src/alerts/rules.ts`, tested in `rules.test.ts`. Only deployed squads are evaluated; no alerts
after the Einsatzende.

- `safety-team-missing` (critical), `pressure-critical` (critical), `pressure-check-overdue` (warning); rules
  per ASU-R03, R04, R08.
- Acknowledging mutes an alert, then it sounds again. The tone is a two-tone signal with vibration, repeated per
  unmuted alert. When the browser blocks audio, an „audio-locked“ hint asks for a tap. The tab title shows
  „(n) ⚠“.
