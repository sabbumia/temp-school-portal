# School Management System

Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, Neon Postgres with Drizzle, Better Auth,
S3-compatible private object storage. Built from the technical blueprint in this folder.

## Setup

```bash
npm install
cp .env.example .env.local        # fill in the values
npm run db:migrate                # applies drizzle/*.sql over the direct connection
npm run db:seed                   # roles, permissions, classes, grading scale, fee heads, settings
npm run db:create-admin           # one-time; then delete ADMIN_BOOTSTRAP_PASSWORD from .env.local
npm run dev
```

Sign in at `/login`. The first login forces a password change.

## Scripts

| Command | What it does |
|---|---|
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run db:verify` | Checks 59 tables, extensions, triggers and constraints on the live database |
| `npm run test:auth` | Live sign-in, session and CSRF checks (dev server must be running) |
| `npm run test:storage` | Live upload, access and deletion checks against the real bucket (dev server must be running) |
| `npm run test:phase2` | Live accounts, permissions, notice visibility and per-role page access (dev server must be running; creates and removes temporary users) |

## Rules to keep

- Every Server Action goes through `secureAction`. Every protected page starts with `requireUser()` or `requirePermission()`.
- Permission keys live only in `src/lib/permissions.ts`; a test fails on unknown keys.
- Put the access check at the top of the component that renders protected content (`Content`), and render the page header and actions after it. Pages stream, so a check placed after them still leaks their text.
- Temporary passwords are shown once and never stored in clear. Reset, suspend and role changes end the user's sessions.
- Settings keys and defaults live in `src/lib/setting-defs.ts`; the seed script must list the same keys (a test checks this).
- Never commit `.env.local`. Rotate any secret that was ever pasted into chat or a ticket.
- Migrations use the direct connection; the app uses the pooled one. Never run `drizzle-kit push` against production.

Progress against the blueprint is tracked in `docs/CHECKLIST.md`; deferred items are in `docs/FUTURE_RELEASES.md`.
