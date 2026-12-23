# Einsatzverlauf und PDF

Every change to an operation appears in the Einsatzverlauf with time and author (ASU-R09), and the protocol can be exported as PDF (ASU-R10).

## Sub-features

- `record-entries` „Einsatz angelegt“, „Trupp erstellt“, members, „Einsatz gestartet“ with pressure, readings, notes, detail changes, acknowledgements.
- `record-pdf` button „Als PDF exportieren“ downloads `einsatz-log-<slug>.pdf`.

## How to get to it (user POV)

- Operation → tab „Einsatz“ → column „Einsatzverlauf“ and button „Als PDF exportieren“.

## Driving it with verify

Preconditions: baseline.

- **Entries and PDF.** Part of `verify drive monitoring`: after the reading, open the operation; texts „Einsatz angelegt“, „Einsatz gestartet“, „Lage unverändert“ visible; click the PDF button and save the download. Proof: screenshot `einsatzverlauf`, file `monitoring-<device>-einsatz-log-<slug>.pdf` starting with `%PDF`.

## Gotchas

- Archived squads vanish from the Einsatzverlauf and the PDF (DELTA-003, ENG-337).
- The PDF is generated in the browser; the download event can take a few seconds.
