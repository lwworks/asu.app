@AGENTS.md

# CLAUDE.md

Codebase conventions. Workflow, rules and Linear: `AGENTS.md`. What the product must do: `context/` (start at `context/intuition.md`).

## Monorepo Structure

```
asu-app/
├── apps/
│   ├── web/        # React frontend (@asu/web)
│   ├── site/       # Website (/) + docs (/docs), Astro + MDX (@asu/site); owns the asü.app domain
│   ├── auth/       # BetterAuth + Hono server (@asu/auth)
│   └── sync/       # CF Worker for LiveStore sync (@asu/sync)
├── packages/
│   └── shared/     # Shared types + design tokens (theme.css) (@asu/shared)
└── livestore-manual/  # Reference docs
```

## Commands

```bash
pnpm install                          # Install all workspace deps
pnpm --filter @asu/web dev            # Start frontend dev server on port 60001
pnpm --filter @asu/web build          # TypeScript check + Vite build
pnpm --filter @asu/web lint           # ESLint check
pnpm --filter @asu/auth dev           # Start auth server (tsx watch)
pnpm --filter @asu/sync dev           # Start sync worker (wrangler dev)
pnpm --filter @asu/site dev           # Website + docs on :4321 (web dev server proxies /docs there)
```

### Website & Docs (apps/site)

- One domain, canonical host `www.asü.app` (apex redirects there): `/` is the website (static Astro), `/docs/…` the docs, the app paths go to the app
- The site's Vercel project owns `www.asü.app`; `apps/site/vercel.json` rewrites the app's paths (`/einsaetze`, `/einsatz/*`, `/einstellungen/*`, `/anmelden`, `/assets/*`, …) to the app project on `app.asü.app`. **A new top-level app route must be added there**, or it 404s in production
- The app's start page is `/einsaetze`; `/` in the app only redirects there (local dev / app domain). Visitors who open `app.asü.app` directly are sent to `www.asü.app` (`main.tsx`)
- App responses carry `X-Robots-Tag: noindex` (`apps/web/vercel.json`); website and docs have canonicals, sitemap and `robots.txt`
- Homepage: `apps/site/src/components/home/Homepage.tsx`, React rendered to static HTML (no client JS)
- Docs pages are MDX in `apps/site/src/content/docs/` (frontmatter: `title`, `description`, `order`); `index.mdx` is the docs start page
- Colors come from `packages/shared/theme.css`, shared with the app

**Preview on another device / "Preview-Link":** run `.claude/skills/lan-preview/start.sh` (whole stack locally, HTTPS over LAN). Vercel previews can't reach the servers. Details and gotchas: `.claude/skills/lan-preview/SKILL.md`.

## Architecture Overview

This is an emergency operations management application ("ASÜ.APP") built with React 19, TypeScript, and Vite. The app manages operations (Einsätze), squads (Trupps), and personnel (Personal/Forces).

### Auth: BetterAuth on Hono

- Auth server in `apps/auth/` (Cloudflare Worker) — email+password and email OTP login (OTP sign-in does not create accounts)
- Cloudflare D1 (SQLite) database, Drizzle ORM; migrations in `apps/auth/migrations/`
- Emails via Resend (`apps/auth/src/email/`); without `RESEND_API_KEY` they are logged instead
- Custom routes for orgs, members, invites (email-bound one-time codes), sync tokens
- JWT sync tokens signed with shared secret (verified by CF Worker)

### Organizations

- Users belong to organizations via memberships (admin | member)
- Invites are bound to one email address each and expire after 7 days; `/einladung/$code` is public
- Onboarding: `/registrieren` → `/willkommen` (create org or accept pending invite)
- Org switcher in frontend — switching remounts LiveStore with new storeId

### State Management: Livestore (Event-Sourcing)

The app uses Livestore for event-driven state management with client-side SQLite persistence via OPFS, synced across devices/users via `@livestore/sync-cf`.

**Key pattern:**
- Events are the source of truth for mutations (e.g., `operationCreated`, `squadStarted`)
- Events are defined in `apps/web/src/livestore/schema/` and materialized into SQLite tables
- Queries use `queryDb()` wrapper: `tables.tableName.where().orderBy().first()`
- React integration: `store.useQuery(query$)` for reactive data
- `storeId = orgId` — all org members share the same Durable Object

**Schema location:** `apps/web/src/livestore/schema/`
- `operation/` - operations, squads, squad members, squad logs
- `force.ts` - personnel database
- `ui-settings.ts` - theme, mode, font preferences

**Queries location:** `apps/web/src/livestore/queries/`

**Event schema evolution rules** (see `apps/web/livestore-migrations.md` for full details):
- Never modify existing event schemas with breaking changes (removing/renaming fields, changing types)
- Only add **optional** fields to existing events, with sensible defaults in materializers
- For breaking changes, create versioned events (`forceCreatedV2`, `forceCreatedV3`...) and keep old ones
- Update materializers to handle **all** event versions
- Table schema changes (adding/removing columns) are always safe — tables are rebuilt from events

### Sync: CF Worker

- `apps/sync/` — Cloudflare Worker with Durable Objects
- `storeId = orgId` → one Durable Object per org
- WebSocket connections require a signed, unexpired sync token for the store and current membership.
- The private `SyncAccess` service binding checks membership again on each push. Deploy auth before sync.
- Classify each synced event in `apps/sync/src/permissions.ts`. Unclassified events block the batch.
- Local store IDs include both the organization UUID and user. The worker sends only the organization UUID to sync.
- The pnpm patches for LiveStore 0.3.1 bind socket identity and authorize before writes (`sync-cf`),
  rebase the local queue after an explicit denial (`common`) and invalidate stale SQLite results on
  rollback (`livestore`). On upgrade, retain these guarantees and run `tools/verify/bin/verify drive access`.

### Routing: TanStack Router

File-based routing in `apps/web/src/routes/`:
- Parameterized routes use `$` prefix: `/einsatz/$operationSlug`
- Route loaders fetch params: `loader: async ({ params }) => params.operationSlug`
- `routeTree.gen.ts` is auto-generated
- Auth routes: `/anmelden`, `/registrieren`, `/einladung/$code` (public), `/willkommen`, `/einladungen`, `/neue-organisation`

### UI Components

- Shadcn/ui components in `apps/web/src/components/ui/` (New York style)
- Radix UI primitives for accessibility
- Tailwind CSS with custom OKLch color scheme (primary: #F1FF00), tokens in `packages/shared/theme.css`
- Light and dark mode (`dark` class on `<html>`, set from the ui settings by `ThemeSync`, cached in localStorage for the inline script in `index.html`). Use tokens, not fixed colors (`bg-foreground/4`, not `bg-white/4`)
- Yellow as text, icon or thin line: `text-highlight` / `border-highlight` (yellow in dark, foreground/black in light). `primary` is only for fills with `text-primary-foreground`
- Lucide React for icons

### UI Copy: Keep It Minimal

The app is used under pressure during live operations. Every line of text competes with what matters.

- Don't add explanatory hints, helper texts or status explanations ("Ton kommt in 2 Min. wieder", "Nach dem Start steht kein … mehr bereit"). Users know the domain and their own actions.
- Communicate state through visuals (color, icon, emphasis) rather than sentences.
- Only show text that the user needs to act on right now. When in doubt, leave it out.

### Path Aliases

`@/*` maps to `./src/*` (configured in apps/web/tsconfig.app.json)

## Domain Model

Domain terms, squad statuses and business rules live in `context/` (`ontology.md`, `requirements.md`, `spec.md`). Don't restate them here.

## Localization

The app is in German:
- Einsätze = Operations
- Trupps = Squads
- Personal = Forces/Personnel
- Einstellungen = Settings
- Anmelden = Sign In
- Registrieren = Register
- Organisationen = Organizations
- Einladung = Invitation

## Key Files

- `apps/web/src/main.tsx` - Entry point
- `apps/web/src/routes/__root.tsx` - Root layout with providers (Auth, Org, Livestore, CurrentTime)
- `apps/web/src/livestore/index.tsx` - Livestore provider setup (accepts orgId + syncToken)
- `apps/web/src/livestore/schema/index.ts` - Database schema aggregation
- `apps/web/src/context/auth.tsx` - Auth context (BetterAuth React client)
- `apps/web/src/context/org.tsx` - Org context (org list, switcher, sync token)
- `apps/auth/src/index.ts` - Auth server entry
- `apps/sync/src/index.ts` - Sync worker entry
