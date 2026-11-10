# AGENTS.md

Retro CRT-styled personal portfolio: a Bun workspaces monorepo with a React single-page app (Three.js background, Postgres-backed CMS with password admin login, terminal chatbot UI) and a small Bun + Hono chat API.

Read these before making changes:

- [docs/constitution.md](docs/constitution.md): non-negotiable project principles
- [MEMORY.md](MEMORY.md): current project state, in-progress work and known follow-ups

## Commands

Use **Bun** for everything (no npm/yarn/pnpm, no `package-lock.json`). Run from the repo root.

| Task | Command |
| --- | --- |
| Install deps | `bun install` |
| Dev servers (web on 3000, API on 8080; Vite proxies `/api`) | `bun run dev` |
| Production build (web) | `bun run build` |
| Typecheck all workspaces | `bun run typecheck` |
| Generate a Drizzle migration after schema changes | `bun run db:generate` |
| Load the sample content into an empty database (once) | `bun run db:seed` |
| Tests (all workspaces) | `bun test`; filter with e.g. `bun test apps/api` |

There is no linter configured yet.

## Stack

- Bun workspaces: `apps/web`, `apps/api`, `packages/shared`; versions pinned (exact deps via `bunfig.toml`, Node in `.nvmrc`, Bun in `packageManager` and `engines`)
- Web: React 19 + TypeScript, Vite 6 on the Bun runtime, Tailwind CSS v4 via `@tailwindcss/vite`, entry at `apps/web/index.css`
- `@react-three/fiber` + `three` for the 3D CRT scene
- Neon Postgres via Drizzle ORM (`drizzle-orm`, `drizzle-kit`) for content; admin login with a single password verified against an argon2id hash (`Bun.password`); tests use `@electric-sql/pglite`
- API: Bun + Hono, `openai` SDK with a configurable base URL (OpenRouter by default), zod validation, per-IP rate limit, packaged in Docker and deployed on Render
- Shared: `@portfolio/shared` holds the zod chat schema, limits and error codes used by both apps
- Hosting: Cloudflare Pages (web), Render (API)

## Layout

No `src/` folder in the web app. In `apps/web`, the `@/` alias points at `apps/web`.

- `apps/web/`: `index.html`, `index.tsx`, `App.tsx` (switches sections via the `Section` enum in `types.ts`, no router), `components/` (one file per section plus `Navigation` and `ThreeScene`), `services/`
  - `services/content.ts`: public content client; `services/admin.ts`: password login and admin writes (`credentials: 'include'`); `services/api-error.ts`, `services/load-state.ts`: error mapping and load states
  - `components/ArchiveStatus.tsx` (waking-up state), `components/admin/*` (Admin panel)
  - `services/chat.ts`: streaming client for `POST /api/chat`
- `apps/api/`: `src/`, `drizzle/` (SQL migrations), `knowledge/`, `Dockerfile`
  - `src/db/` (schema, client with startup migrations, PGlite test DB), `src/content/` (repository, sample data, seed), `src/auth/` (sessions, cookies, middleware), `src/routes/` (public content, admin), `src/chat/`, `src/scripts/seed.ts`
  - `GET /api/health`, `POST /api/chat`, public content reads and session-protected admin routes
  - `knowledge/portfolio.md` is the private chatbot knowledge (gitignored); `portfolio.example.md` is the template
- `packages/shared/`: `@portfolio/shared`
- `render.yaml`, `.dockerignore`: API deploy files

## Data

- Postgres tables (Neon): projects, about content and admin sessions; schema in `apps/api/src/db/schema.ts`, migrations in `apps/api/drizzle/` run at API startup
- Visitors read content through the public API routes; the Admin panel writes through admin routes after password login (HttpOnly session cookie, same-origin check on writes)
- `POST /api/admin/login` checks the password against `ADMIN_PASSWORD_HASH` (argon2id, made with `bun run admin:hash`); while it is unset, login returns 404. `SITE_ORIGIN` decides the session cookie name and `Secure`
- Write protection is enforced by API sessions and covered by tests

## Configuration

- `apps/api/.env.local` and `apps/web/.env.local` (both gitignored) hold local environment values (the API needs `DATABASE_URL`, `SITE_ORIGIN=http://localhost:3000` and, for admin login, `ADMIN_PASSWORD_HASH` locally); never commit them or print their contents. Vite no longer reads a root `.env.local`. Names are listed in each app's `.env.example`
- The chatbot knowledge file `apps/api/knowledge/portfolio.md` is gitignored and never served; on Render it is a Secret File
- `VITE_*` variables are public; secrets live only in the API's env
- `DATABASE_URL` and `ADMIN_PASSWORD_HASH` are secrets and live only in the API's env

## Styling conventions

- Amber-on-dark CRT palette, mostly via Tailwind arbitrary values (`text-[#ffb000]`, `bg-[#1a1815]`)
- Fonts: `font-terminal` (VT323) for headings/UI chrome, `font-prime` (Courier Prime) for body text; self-hosted in `apps/web/public/fonts/`, declared in `apps/web/index.css` and preloaded in `apps/web/index.html`
- Global styles and CRT effects (`body`, `.scanline`, `.crt-flicker`, scrollbar) live in `apps/web/index.css`, unlayered after the Tailwind import

## Working rules

- Work on a feature branch named `<type>/<name>` (e.g. `feat/...`, `fix/...`); never commit or push to `main`
- Keep changes scoped to the task; report unrelated issues instead of fixing them
- Don't add code comments unless asked
- Verify with `bun test`, `bun run typecheck` and `bun run build` before calling work done
