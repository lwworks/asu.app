# Intuition

Start here. ASÜ.APP is the digital Atemschutzüberwachung, meant to replace the paper board: the person monitoring a fire operation records
which squads go in with how much air, and the app keeps time, predicts each squad's remaining pressure and
raises alerts when a Druckabfrage is due, a squad must retreat or no Sicherheitstrupp is ready.

Three ideas carry the product:

1. **The person decides.** The app reminds, calculates and records; responsibility stays with the person
   monitoring.
2. **The record is evidence.** Every change is logged with time and author, nothing is removed, and a locked
   operation can no longer change. The Einsatzverlauf has to hold up legally.
3. **The organization owns its rules.** Alert and pressure rules are tactical choices of each fire brigade;
   the app ships sensible defaults.

Technically every action is an event in an append-only log per organization (LiveStore), synced to all
devices of that organization. That log is never rewritten, which is why event schemas only evolve compatibly.

Where to read next:

- `vision.md`: why the app exists and what success means.
- `requirements.md`: protected rules (ASU-*). Change only with explicit approval.
- `ontology.md`: German domain terms and their names in code.
- `spec.md`: fixed product behavior agents may adjust.
- `.delta/`: known gaps between these documents and the code.
- `.decisions/`: why non-obvious choices were made.
- `open-questions.md`: what is still undecided.
