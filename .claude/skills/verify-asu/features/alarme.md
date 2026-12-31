# Alarme

The app alerts the monitoring person while squads are deployed: no Sicherheitstrupp available (ASU-R08), Druckabfrage due (ASU-R03), Rückzugsdruck reached (ASU-R04). Alerts show at the top of the operation pages with role `alert`, sound a tone and can be acknowledged.
Thresholds, intervals, mute duration and tone repetition come from the organization settings captured at operation start. The numbers below are the ASU-R02 defaults.

## Sub-features

- `alert-safety-team` „Kein Sicherheitstrupp in Bereitstellung.“ once a squad is deployed and no Sicherheitstrupp with members is available (default delay 0).
- `alert-pressure-check` Druckabfrage alert after the interval without reading.
- `alert-retreat` Rückzug alert at the Rückzugsdruck.
- `alert-ack` acknowledging mutes an alert for a while.

## How to get to it (user POV)

- Any operation with a deployed squad; alerts appear in the header area of the operation pages.

## Driving it with verify

Preconditions: baseline.

- **Sicherheitstrupp.** Part of `verify drive monitoring`: after the start, an element with role `alert` containing „Kein Sicherheitstrupp in Bereitstellung“.
- **Druckabfrage and Restdruck.** `verify drive alerts`: the squad is started with „Startzeit“ 12 minutes ago (the real path for a squad entered late). Expected: Restdruck at most 180 bar (300 bar minus 12 min × 10 bar/min) and a Druckabfrage alert.

- **Organization rules.** Run `verify drive rules` on its own. A second local connection verifies the server broadcasts before the browser reloads. Set Rückzugsdruck to 310 bar, start a squad with 300 bar and expect „… muss den Rückzug antreten.“ Reset the setting to the ASU-R02 default of 60 bar. Reload the operation and confirm the alert remains. Start another operation with the same pressure and confirm it has no Rückzug alert. On phones the start buttons may overlap (ENG-341).

## Gotchas

- **`alerts` fails today (DELTA-006):** every squad log with a pressure counts as a reading, including „Truppführer/in … hinzugefügt“ with the Startdruck. When the start time is earlier than that entry, the prediction restarts at 300 bar „now“: Restdruck shows 300 bar after 12 minutes and no Druckabfrage alert appears.
- Waiting real minutes is not needed: use the Startzeit field, never a fake clock or committed events.
- Several alerts stack in one header slot and animate; screenshots can catch two overlapping.
