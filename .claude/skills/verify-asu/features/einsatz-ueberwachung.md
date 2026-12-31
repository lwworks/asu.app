# Einsatz und Überwachung

The monitoring person creates an operation, adds squads with members and start pressures, starts them and records pressure readings while the app predicts each squad's remaining pressure.

## Sub-features

- `op-create` creates an operation with Bezeichnung and Einsatzort and opens its Überwachung tab.
- `squad-add` adds „Trupp 1“ in Bereitstellung.
- `member-add` adds a member by free text (name and Organisation, ASU-R13) with Startdruck and Truppführer/in.
- `squad-start` starts the squad (now, or at an earlier „Startzeit“ HH:mm).
- `reading` records a Meldung with Druck.

## How to get to it (user POV)

- `/einsaetze` → card „Neuer Einsatz“ → „Einsatz starten“ (or „Mit Trupp starten“, which creates an active squad without members).
- In the operation: tab „Überwachung“ → „Trupp hinzufügen“ → squad card.

## Driving it with verify

Preconditions: baseline.

- **All steps.** `verify drive monitoring`. Textboxes „Bezeichnung“, „Einsatzort“; button „Einsatz starten“ (URL ends in `/ueberwachung`); button „Trupp hinzufügen“; comboboxes „Truppmitglied auswählen...“ and „Organisation auswählen...“ (type into „Suchen...“, click the button with the typed value); spinbutton „Startdruck“; checkbox „Truppführer/in“; button „Hinzufügen“; button „Einsatz starten“ in the card. Status text „Im Einsatz“. Then textbox „Meldung“ and spinbutton „Druck“ (exact name), Enter. Proof: screenshots `squad-ready`, `started`, `pressure-recorded`.

- Run `verify drive offline` locally. With rule reads blocked, both start buttons must stay disabled.
  Retry online, then reload without rule or sync token access. Use „Mit Trupp starten“ and check
  the warning on the form and in Überwachung. A second connection verifies that the operation only
  reaches the server after reconnect. The warning stays on the operation after reload.

## Gotchas

- „Einsatz starten“ exists twice: on the new-operation form and in each squad card. Scope by page state.
- Spinbutton „Druck“ needs `exact: true`, otherwise it also matches „Startdruck“.
- A squad cannot start without a member (button disabled).
- On phones, check `verify drive offline device=mobile` with existing operations. Both start buttons,
  the first-sync message and the stale warning must stay visible above the list (ENG-341).
