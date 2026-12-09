---
name: lan-preview
description: Run the whole app (auth worker, sync worker, web) locally and share it over the LAN via HTTPS, e.g. to preview UI changes on another device. Use when asked for a local/network preview or "Preview-Link", or when Vercel previews can't reach the server.
---

# LAN preview

Vercel branch previews can't connect to the production auth/sync servers, so
they are not usable for testing. Instead run everything locally:

```bash
.claude/skills/lan-preview/start.sh            # auto-detects LAN IP
.claude/skills/lan-preview/start.sh 192.168.x.y
```

Run it in the background (it blocks until Ctrl+C / kill). When ready it prints
the URL `https://<LAN_IP>:60001` and the demo login
`demo@asu.local` / `demo-passwort-123` (created automatically in the local DB).

The user has to accept the self-signed certificate warning once per device.

## How it works

- Auth (`wrangler dev`, :8787) and sync (`wrangler dev`, :8788) listen on
  127.0.0.1 only, with local D1/R2/Durable Objects. Secrets are generated and
  passed via `--var`; nothing is written to the repo.
- Vite serves the web app over HTTPS on all interfaces, port 60001, and proxies
  `/api` → auth and `/_sync` (incl. WebSocket) → sync, so everything is
  same-origin. `VITE_AUTH_URL` / `VITE_SYNC_URL` are set via shell env, which
  overrides `apps/web/.env.local` (that one points to production).
- The Vite config overlay is generated into
  `apps/web/node_modules/.lan/vite.config.mts` (needs to live inside the
  package so bare imports resolve; git-ignored).
- Cert, secrets and logs live in `$TMPDIR/asu-lan-preview/` (override with
  `LAN_PREVIEW_DIR`).

## Gotchas

- **HTTPS is mandatory.** LiveStore needs OPFS (secure context only) and auth
  cookies are `SameSite=None; Secure`. Plain `http://<LAN_IP>` won't work.
- **`wrangler dev` rewrites the `Origin` header** to the route host from
  `wrangler.toml` (`auth.xn--as-yka.app`). BetterAuth then fails with
  "Invalid origin" (UI: "ungültiger Ursprung") as soon as the browser sends
  cookies. The script adds that host to `CORS_ORIGINS` for local runs.
  Testing with `curl` without cookies hides this, because BetterAuth only
  checks the origin when cookies are present — test with `-b "x=1"`.
- The local DB is separate from production: real accounts don't exist there.
- `apps/auth/.env.local` may contain a real `RESEND_API_KEY`. OTP sign-in and
  invites then send real emails. Password login doesn't.
- To stop servers, kill the script (or the PIDs from `ss -ltnp | grep -E
  ':(8787|8788|60001) '`). Don't `pkill -f` with a pattern that also matches
  your own shell command.
- Use `server.host: true`, not `"0.0.0.0"`: the LiveStore devtools Vite plugin
  builds `new URL(req.url, server.host)` from a string host and crashes Vite on
  the first page request (app hangs on the loading screen).
