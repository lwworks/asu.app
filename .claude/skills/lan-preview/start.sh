#!/usr/bin/env bash
# Runs auth + sync workers and the web app locally and serves them over HTTPS
# on the LAN. See SKILL.md next to this file for background and gotchas.
#
# Usage: .claude/skills/lan-preview/start.sh [LAN_IP]
set -euo pipefail

REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
IP="${1:-$(hostname -I 2>/dev/null | awk '{print $1}')}"
[ -n "$IP" ] || IP="$(ipconfig getifaddr en0 2>/dev/null || true)"
[ -n "$IP" ] || { echo "Could not detect LAN IP; pass it as first argument." >&2; exit 1; }

PORT=60001
ORIGIN="https://$IP:$PORT"
STATE="${LAN_PREVIEW_DIR:-${TMPDIR:-/tmp}/asu-lan-preview}"
mkdir -p "$STATE"

for p in 8787 8788 $PORT; do
  if (exec 3<>/dev/tcp/127.0.0.1/$p) 2>/dev/null; then
    echo "Port $p is already in use. Stop the running preview first." >&2
    exit 1
  fi
done

# Self-signed cert for the LAN IP (HTTPS is required: OPFS + secure cookies).
if [ ! -f "$STATE/cert.pem" ] || ! openssl x509 -in "$STATE/cert.pem" -noout -text | grep -q "IP Address:$IP"; then
  openssl req -x509 -newkey rsa:2048 -nodes -days 30 \
    -keyout "$STATE/key.pem" -out "$STATE/cert.pem" -subj "/CN=asu-lan-preview" \
    -addext "subjectAltName=IP:$IP,DNS:localhost,IP:127.0.0.1" 2>/dev/null
fi
[ -f "$STATE/jwt" ] || openssl rand -hex 32 > "$STATE/jwt"
[ -f "$STATE/ba" ] || openssl rand -hex 32 > "$STATE/ba"
JWT="$(cat "$STATE/jwt")"
BA="$(cat "$STATE/ba")"

# Vite config overlay. Lives in node_modules so bare imports resolve (git-ignored).
mkdir -p "$REPO/apps/web/node_modules/.lan"
cat > "$REPO/apps/web/node_modules/.lan/vite.config.mts" <<EOF
import fs from "node:fs";
import { mergeConfig } from "vite";
import base from "../../vite.config.ts";

export default mergeConfig(base, {
  server: {
    // true, not "0.0.0.0": the LiveStore devtools plugin does
    // new URL(req.url, server.host) when host is a string and crashes.
    host: true,
    port: $PORT,
    strictPort: true,
    https: {
      key: fs.readFileSync("$STATE/key.pem"),
      cert: fs.readFileSync("$STATE/cert.pem"),
    },
    proxy: {
      "/api": { target: "http://127.0.0.1:8787" },
      "/_sync": {
        target: "http://127.0.0.1:8788",
        ws: true,
        rewrite: (p: string) => p.replace(/^\/_sync/, ""),
      },
    },
  },
});
EOF

(cd "$REPO/apps/auth" && npx wrangler d1 migrations apply asu-auth --local >/dev/null)

pids=()
cleanup() { kill "${pids[@]}" 2>/dev/null || true; }
trap cleanup EXIT INT TERM

# wrangler dev rewrites the Origin header to the route in wrangler.toml
# (auth.xn--as-yka.app), so that origin must be trusted locally.
(cd "$REPO/apps/auth" && exec npx wrangler dev --ip 127.0.0.1 --port 8787 --inspector-port 9230 \
  --var "BETTER_AUTH_SECRET:$BA" --var "BETTER_AUTH_URL:$ORIGIN" --var "JWT_SECRET:$JWT" \
  --var "CORS_ORIGINS:$ORIGIN,https://localhost:$PORT,https://auth.xn--as-yka.app" \
  --var "APP_URL:$ORIGIN" > "$STATE/auth.log" 2>&1) &
pids+=($!)

(cd "$REPO/apps/sync" && exec npx wrangler dev --ip 127.0.0.1 --port 8788 --inspector-port 9231 \
  --var "AUTH_JWT_SECRET:$JWT" > "$STATE/sync.log" 2>&1) &
pids+=($!)

(cd "$REPO/apps/web" && VITE_AUTH_URL="$ORIGIN" VITE_SYNC_URL="wss://$IP:$PORT/_sync" \
  exec npx vite --config node_modules/.lan/vite.config.mts > "$STATE/web.log" 2>&1) &
pids+=($!)

echo "Waiting for servers…"
for _ in $(seq 1 60); do
  if curl -sk "$ORIGIN/api/auth/ok" | grep -q ok && curl -sk "$ORIGIN/_sync/time" | grep -q now; then
    break
  fi
  sleep 1
done

# Demo account (local DB only). Ignored if it exists already.
if curl -sk -H "Origin: $ORIGIN" -H "Content-Type: application/json" \
  -d '{"email":"demo@asu.local","password":"demo-passwort-123","name":"Demo"}' \
  "$ORIGIN/api/auth/sign-up/email" | grep -q '"token"'; then
  echo "Created demo account."
fi

echo
echo "LAN preview: $ORIGIN"
echo "Login:       demo@asu.local / demo-passwort-123"
echo "Logs:        $STATE/{auth,sync,web}.log"
echo "Ctrl+C stops all servers."
wait
