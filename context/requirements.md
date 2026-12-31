# Requirements

Protected. Agents change these only with Lukas's explicit approval (label `intent-freigabe` on the PR).

## Monitoring rules

- **ASU-R01 Organization-maintained rules:** Each organization maintains its own monitoring rules: assumed air
  consumption, Druckabfrage interval, Rückzugsdruck, Sicherheitstrupp delay, rounding of displayed pressure
  (whole bar, down to 5 or down to 10; always rounded down), how long an acknowledged alert stays muted, how
  often the alert tone repeats, default Startdruck and Mindestdruck. Admins may edit these rules at any
  time. Each operation captures the complete effective rule set when it starts. Later edits apply only
  to future operations. Before the first start on a device the account must sync the organization's
  rules. Offline starts use the last verified rules, even if an admin changed them in the meantime.
  The app must visibly flag rules that may be stale.
  - Enter whole numbers only. Consumption, Druckabfrage interval, tone repeat interval and default
    Startdruck must be positive.
  - Rückzugsdruck, Mindestdruck, Sicherheitstrupp delay and mute duration may be zero or positive.
  - Rounding steps are limited to 1, 5 or 10 bar. The other fields have no domain-specific upper limits.
- **ASU-R02 Defaults:** Without an organization setting, the rules are: consumption 10 bar/min (100 bar per
  10 minutes), Druckabfrage every 10 minutes, Rückzugsdruck 60 bar, Sicherheitstrupp delay 0 minutes,
  pressure rounded down to 5 bar, acknowledged alerts muted for 2 minutes, tone repeated every 5 seconds,
  default Startdruck 300 bar, Mindestdruck 270 bar.
- **ASU-R03 Druckabfrage due:** The app alerts when a deployed squad has had no pressure reading for the
  Druckabfrage interval.
- **ASU-R04 Rückzug:** The app alerts when a deployed squad's predicted pressure reaches the Rückzugsdruck.
- **ASU-R08 Sicherheitstrupp:** While any squad is deployed, the app alerts once the Sicherheitstrupp delay
  since the first squad start has passed and no Sicherheitstrupp with members is available. Available means
  in Bereitstellung or paused; a deployed Sicherheitstrupp does not count.

## Squads

- **ASU-R13 Free-text members:** A squad member can be entered by name and Organisation as free text,
  without being in Personal, e.g. a member of a neighboring brigade that does not use ASÜ.APP.

## Data

- **ASU-C01 Compatible event history:** Every event ever synced stays readable and materializes to the same
  state. Event schemas change only compatibly (new optional fields) or through new versioned events.
  Procedure: `apps/web/livestore-migrations.md`.

## Roles

- **ASU-R05 Operations open to all:** Every user of an organization can do everything during an operation:
  create and end operations, manage squads, record pressures, write notes, acknowledge alerts, take over the
  monitoring.
- **ASU-R06 Organization rules for admins:** Only admins change organization-wide rules and master data:
  monitoring rules (ASU-R01), defaults for new operations, Personal, organization details, users and invites.
- **ASU-R07 Server-side enforcement:** ASU-R06 is enforced on the server, not only hidden in the UI.
- **ASU-R14 G26.3 for admins only:** Only admins can see G26.3 dates. Other users' devices do not receive
  them.

## Record

- **ASU-R09 Complete Einsatzverlauf:** Every change to an operation and its squads, members, pressures and
  details appears in the Einsatzverlauf with time, author and what changed. Nothing is removed from it; a
  correction is a new entry. The operation must be fully traceable for legal purposes.
- **ASU-R10 Protocol export:** The exported protocol (PDF) contains the complete Einsatzverlauf.
- **ASU-R11 Nachtrag:** After the Einsatzende, the operation stays editable. Every entry made after the
  Einsatzende is marked as Nachtrag in the Einsatzverlauf and the PDF.
- **ASU-R12 Gesperrt:** Locking an operation is a separate step after the Einsatzende and is itself recorded.
  A locked operation cannot be changed in any way; its protocol can only be viewed, downloaded and exported.
  Every user may lock (ASU-R05). Locking is final: nobody, including admins, can unlock. There is no
  automatic locking.
