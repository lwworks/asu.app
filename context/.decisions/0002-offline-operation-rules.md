# Verified monitoring rules for offline starts

Lukas approved this decision on 2026-12-31 in [ENG-379](https://linear.app/lwworks/issue/ENG-379).

An operation can start without connectivity after the device has synced the organization's rules
for the signed-in account. The app uses the last verified values and warns that they may be stale.
A device with no verified rules needs a connection first. This includes organizations using defaults.

The sync worker keeps earlier receipts so that a later admin edit cannot invalidate a queued start.
The worker can verify which settings it issued. It cannot prove when the device lost connectivity.
A client could reuse an earlier receipt it legitimately obtained. Replay flags a difference from
the rules at the operation's position in the shared log, even if the client omitted the warning.
Changing the rules of an existing operation on reconnect would alter its pressure and alarm history.
