#!/usr/bin/env bash
# Prepares a git worktree of this repo for work and verification. Idempotent: safe to run again.
# T3 runs it on worktree creation (t3.json "Setup"); agents run it themselves when that was skipped.
#
# Unlike other factory projects, no .env.local is copied: apps/web/.env.local in the main checkout
# points to the production auth and sync servers, and apps/auth/.env.local holds a real mail key.
# Verification needs neither; tools/verify/bin/verify configures a fully local stack.
set -euo pipefail

here="$(git rev-parse --show-toplevel)"
cd "$here"

for f in apps/web/.env.local apps/auth/.env.local; do
  [ -f "$f" ] && echo "warning: $f exists here and may point to production; tools/verify never loads it." >&2
done

pnpm install --frozen-lockfile
tools/verify/bin/verify setup
echo "worktree ready: $here"
