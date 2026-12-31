# Organization roles

Members can run operations and read Personal. Admins also manage Personal, organization defaults and monitoring rules (ASU-R05–R07).

## Sub-features

- Personal creation, import, editing and archiving depend on the selected organization's role.
- The server checks every batch against the current role, even on an existing socket.

## How to get to it (user POV)

Sign in, open Personal and compare admin and member controls. An admin can change a user's role under organization settings.

## Driving it with verify

Run `verify drive access`. It signs in as the demo admin, creates a temporary local organization and invites a synthetic member. The local worker test checks a mixed batch, operation writes, promotion, demotion, removal and the persisted event log. The browser captures both Personal views. Demoting the user with settings open must undo a rejected
Rufgruppe edit. The next operation must reach the server with the original Rufgruppe. Signing in as
the other account must create an independent persistent store for the same organization.

The same journey checks that the worker rejects a missing receipt, a different client and a changed
snapshot in a mixed batch. After an admin edit the server issues updated rules and still accepts a
queued start with its original receipt.

## Gotchas

The app updates the local store optimistically. A visible change alone cannot prove a server write. This test checks the server log and waits for a new browser session to display the synced record.
