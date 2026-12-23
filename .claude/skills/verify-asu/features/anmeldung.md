# Anmeldung

Users sign in with e-mail and password or with a six-digit code sent by e-mail. A code never creates an account (ASU sign-up runs only through `/registrieren`).

## Sub-features

- `login-password` signs in with e-mail and password and lands on `/einsaetze`.
- `login-otp` requests a code, enters it and lands on `/einsaetze`.

## How to get to it (user POV)

- Open `/anmelden` (also where `/einsaetze` redirects when signed out).
- Tab „Passwort“ or tab „E-Mail-Code“.

## Driving it with verify

Preconditions: baseline.

- **Password.** `verify drive login`. Fills textbox „E-Mail“ and „Passwort“, clicks „Anmelden“. Proof: URL `/einsaetze`, button „FF Musterstadt – Organisation wechseln“ visible, screenshot `login-<device>-01-einsaetze.png`.
- **Code.** `verify drive otp`. Tab „E-Mail-Code“, textbox „E-Mail“, button „Code senden“, then the code from the auth log into `#otp-code` (submits itself at six digits). Proof: `[email:dev] to=demo@asu.local` in `auth.log` (the mail was logged, not sent) and URL `/einsaetze`.

## Gotchas

- The code input auto-submits at six digits; there is no confirm click.
- „Code erneut senden“ has a 60 s cooldown.
- `getByLabel("Code")` also matches the tab „E-Mail-Code“; use `#otp-code`.
