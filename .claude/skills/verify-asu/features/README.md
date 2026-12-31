# ASÜ.APP verification map

Maintained source for verifying the user-facing behavior of ASÜ.APP. Read this index, then use the matching feature file as the recipe. Product rules are in `context/` (IDs `ASU-R…`); this map only says how to prove them.

## Baseline preconditions

- `tools/verify/bin/verify launch` started this run; `verify doctor` prints `doctor: OK`.
- Fresh database with the demo admin `demo@asu.local` / `demo-passwort-123` in „FF Musterstadt“. No operations, no Personal.
- Never drive an instance this run did not start, and never a non-local URL.

## Driving conventions

- Drive through `verify drive <journey>`; extend `tools/verify/drive.mjs` for new journeys.
- Prefer ARIA roles and accessible names (`getByRole("button", { name: "Einsatz starten" })`) over CSS and DOM position. UI copy is German.
- Start each journey with a sign-in through the UI; the browser context is fresh.

## Proof and skip reporting

- Capture the action and the resulting state (numbered screenshots), and side effects (PDF file, auth log).
- Report a failing journey with its `result.json` error and screenshot. Do not report a feature as verified through a different journey.

## Feature entry contract

Each feature file has an H1 title, one paragraph, and the four H2s `Sub-features`, `How to get to it (user POV)`, `Driving it with verify`, `Gotchas`.

## Features

- [Anmeldung](./anmeldung.md): password and e-mail-code sign-in.
- [Einsatz und Überwachung](./einsatz-ueberwachung.md): create an operation, squads, members, start, pressure readings.
- [Alarme](./alarme.md): Sicherheitstrupp, Druckabfrage, Rückzug.
- [Einsatzverlauf und PDF](./einsatzverlauf.md): the record of every change and its export.
- [Organization roles](./roles.md) covers Personal and write permissions during a session.
