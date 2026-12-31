---
name: verify-asu
description: Launch ASÜ.APP (fire-brigade breathing-apparatus monitoring; React + LiveStore web app with BetterAuth and sync Cloudflare workers) as a fully local stack and drive it in headless Chromium to prove user-facing behavior with screenshots, PDF downloads and auth-log checks. Use to confirm a change works in the real app (sign-in, operations, squads, pressures, alerts, Einsatzverlauf, PDF), not just in unit tests.
---

# Verify ASÜ.APP

Surface: the web app (`apps/web`), driven like a monitoring person in headless Chromium through Playwright. Everything runs locally: auth worker, sync worker (Durable Objects), D1 and R2 via `wrangler dev`, and Vite. Each launch starts from an empty database and seeds one demo admin with one organization.

All commands run from the repo root. `V=tools/verify/bin/verify`. The harness is `tools/verify/bin/verify` (launcher) and `tools/verify/drive.mjs` (journeys); this skill is its manual. Feature recipes: [features/README.md](features/README.md).

## Safety rules (enforced by the harness)

- **Never against production.** `apps/web/.env.local` points to the production auth and sync servers and `apps/auth/.env.local` holds a real Resend key. The harness sets `CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false`, passes every variable with `--var` (mail key empty), refuses to start when a `.dev.vars` exists, and sets the web app's URLs to its own origin.
- In every browser context, requests to `*.xn--as-yka.app`, `asü.app` and `resend.com` are aborted and fail the journey with `SAFETY VIOLATION`. Other external hosts are aborted and listed in the result as `blockedExternal`. Journey `blocked` proves the guard.
- `doctor` refuses any `VERIFY_BASE_URL` that is not `localhost`. There is no preview to verify: Vercel previews cannot reach the workers.
- Never run `pnpm --filter @asu/web dev` in the main checkout to "verify": that app talks to production.

## Setup (once per machine, idempotent)

```sh
$V setup
```

Installs `playwright@1.65.1` into `~/.cache/verify-asu/` (outside the repo) and Chromium into `~/.cache/ms-playwright/`. `scripts/worktree-setup.sh` runs it.

## Launch

```sh
$V launch          # first free port block from 3200
$V launch 3300     # exact block; refuses if taken (never kill what you did not start)
```

- Port block of five: web `P`, auth `P+1`, sync `P+2`, inspectors `P+3`, `P+4`. The app is same-origin at `http://localhost:P` (Vite proxies `/api` to auth and `/_sync`, including the WebSocket, to sync). `localhost` is a secure context, so OPFS and `Secure` cookies work without a certificate.
- Fresh data: D1 migrations are applied into `artifacts/verify/<run>/state`, used by both workers via `--persist-to`.
- Ready means: `/api/health`, `/_sync/time` and the app shell answer, then the demo account `demo@asu.local` / `demo-passwort-123` (admin of „FF Musterstadt“) is created through the real sign-up and org endpoints.
- Run state: `artifacts/verify/.current` (run ID, URL, ports, session IDs). Logs: `artifacts/verify/<run>/{auth,sync,web,migrate}.log`. One run per checkout; launch refuses while `.current` exists.
- Cold start takes about 15 s.

## Doctor

```sh
$V doctor
```

Read-only. Checks that each server session is alive, each port is owned by this run's sessions, auth and sync answer through the app origin, and the demo login works. Prints `doctor: OK` or `doctor: FAIL` with the failing line. Run it first whenever anything looks off.

## Drive

```sh
$V drive <journey> [device=mobile] [path=/route]
```

| Journey | Proves | Feature file |
|---|---|---|
| `page` | sign in, open `path=` (default `/einsaetze`), screenshot; for small UI changes | — |
| `login` | password sign-in lands on Einsätze with the seeded organization | [anmeldung](features/anmeldung.md) |
| `access` | Personal controls and live sync authorization across role changes | [roles](features/roles.md) |
| `otp` | sign-in with an e-mailed code; the code appears only in the local auth log | [anmeldung](features/anmeldung.md) |
| `monitoring` | operation, squad with free-text member, start, Sicherheitstrupp alert, pressure reading, Einsatzverlauf, PDF | [einsatz-ueberwachung](features/einsatz-ueberwachung.md), [einsatzverlauf](features/einsatzverlauf.md) |
| `alerts` | squad started 12 min ago: Druckabfrage alert and plausible Restdruck | [alarme](features/alarme.md) |
| `rules` | After resetting Rückzugsdruck from 310 to 60 bar, the first operation keeps its alert after reload and the next uses the default | [alarme](features/alarme.md) |
| `blocked` | the production guard aborts a request to the production app | — |

Desktop is 1440×900; `device=mobile` emulates a Pixel 7 (Chromium). Each journey uses a fresh browser context and signs in through the UI. Exit code 0 means PASS.

## Evidence

- Screenshots: `artifacts/verify/<run>/<journey>-<device>-NN-<step>.png`, numbered in journey order, full page.
- Downloads: the PDF protocol as `<journey>-<device>-einsatz-log-<slug>.pdf` (checked for the `%PDF` header).
- Result: `<journey>-<device>-result.json` with `result`, `error`, `violations`, `blockedExternal`, `consoleErrors`.
- Side effects to check when relevant: `auth.log` (requests, `[email:dev]` lines instead of sent mails).
- Proof standard: drive the real UI, never commit LiveStore events or call internal endpoints to fake a state. A failing journey is a finding; never weaken it to pass. Put before/after screenshots and the result lines in the PR.

## Cleanup

```sh
$V cleanup
```

Stops exactly the sessions launch started (by session ID, never by process name), deletes the run's database state and Vite overlay config, removes `.current`. Screenshots, PDFs, logs and results stay in `artifacts/verify/<run>/` (git-ignored). Run it after every run, also after failures. T3 runs it when a thread settles (`t3.json`).

## Gotchas

- `wrangler dev` rewrites the `Origin` header to the route host in `apps/auth/wrangler.toml`. The harness trusts `http(s)://auth.xn--as-yka.app` locally for that reason; without it BetterAuth answers `INVALID_ORIGIN` as soon as cookies are sent.
- Demo data lives only for one run. To inspect a state by hand, keep the run open and sign in at the printed URL.
- On narrow screens, „Erste Schritte“ follows the operation list on `/einsaetze`. Sign-in journeys dismiss it, so check the expanded card before dismissal.
- For manual previews on another device use the `lan-preview` skill instead; it uses fixed ports and HTTPS over the LAN.
