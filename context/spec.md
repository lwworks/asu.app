# Spec

Today's logic, exact and short. Agents update this file in the same PR when approved behavior changes.
Rules that must hold are in `requirements.md`; this file says how the app satisfies them today.

## Operation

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
- The squad's Startdruck is the lowest member Startdruck (default 300 bar, ±10 steps in the form).

## Pressure prediction

Code: `apps/web/src/lib/pressure.ts`, invariants tested in `pressure.test.ts`.

- Readings are all squad log entries with a pressure, including „Einsatz gestartet“ and „… hinzugefügt“ with
  the member's Startdruck (see DELTA-006).
- The latest reading is the anchor; a higher reading than before starts a new segment.
- Consumption: measured from two readings at least 2 active minutes apart, clamped to 3–40 bar/min; otherwise
  the assumed consumption.
- The displayed pressure is rounded down; readings in the future count as now.

## Alerts

Code: `apps/web/src/alerts/rules.ts`, tested in `rules.test.ts`. Only deployed squads are evaluated; no alerts
after the Einsatzende.

- `safety-team-missing` (critical), `pressure-critical` (critical), `pressure-check-overdue` (warning); rules
  per ASU-R03, R04, R08.
- Acknowledging mutes an alert, then it sounds again. The tone is a two-tone signal with vibration, repeated per
  unmuted alert. When the browser blocks audio, an „audio-locked“ hint asks for a tap. The tab title shows
  „(n) ⚠“.
