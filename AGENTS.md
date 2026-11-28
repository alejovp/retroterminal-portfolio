# AGENTS.md

Retro CRT-styled personal portfolio: a Bun workspaces monorepo with a React single-page app (canvas-drawn CRT grid background, Postgres-backed CMS with password admin login, terminal chatbot UI) and a small Bun + Hono API for chat, content and admin.

Read these before making changes:

- [docs/constitution.md](docs/constitution.md): non-negotiable project principles
- [MEMORY.md](MEMORY.md): current project state, in-progress work and known follow-ups
- [apps/web/AGENTS.md](apps/web/AGENTS.md): web app layout, tests and styling (when working in `apps/web`)
- [apps/api/AGENTS.md](apps/api/AGENTS.md): API layout, module file roles and data (when working in `apps/api`)

## Commands

Use **Bun** for everything (no npm/yarn/pnpm, no `package-lock.json`). Run from the repo root.

| Task | Command |
| --- | --- |
| Install deps | `bun install` |
| Dev servers (web on 3000, API on 8080; Vite proxies `/api` to the API and strips the prefix) | `bun run dev` |
| Production build (web) | `bun run build` |
| Cloudflare Pages build (web app plus the static Storybook in `apps/web/dist/storybook`) | `bun run build:pages` |
| Bundle treemap (web build with module sizes, opens `apps/web/stats.html`, gitignored) | `bun run analyze` |
| Typecheck all workspaces | `bun run typecheck` |
| Lint all workspaces | `bun run lint` |
| Format code | `bun run format` |
| Check formatting | `bun run format:check` |
| Generate a Drizzle migration after schema changes | `bun run db:generate` |
| Load the sample content into an empty database (once) | `bun run db:seed` |
| Storybook (web components, port 6006) | `bun run storybook`; static build: `bun run build-storybook` (output `apps/web/storybook-static/`, gitignored) |
| Tests (all workspaces) | `bun run test` (runs `bun test` in each workspace); one workspace: `bun test` inside it (e.g. `cd apps/api && bun test`) or `bun --filter @portfolio/api test`; a plain `bun test` at the root is refused |

Oxlint checks control-flow braces and React hook rules; Prettier formats TypeScript, TSX, JavaScript, JSON, CSS, and HTML.

Tests run per workspace because Bun reads only the `bunfig.toml` of the folder it runs in: the web tests get a DOM (see `apps/web/AGENTS.md`), while the API and shared tests run with plain Bun and native `fetch`. The root `bunfig.toml` only preloads `scripts/root-test-guard.ts`, which refuses a plain `bun test` at the root.

## Stack

- Bun workspaces: `apps/web`, `apps/api`, `packages/shared`; versions pinned (exact deps via `bunfig.toml`, Node in `.nvmrc`, Bun in `packageManager` and `engines`)
- Web: React 19 + TypeScript, Vite 6 on the Bun runtime, Tailwind CSS v4 via `@tailwindcss/vite`, entry at `apps/web/src/index.css`
- Routing: TanStack Router with file-based routes (`@tanstack/router-plugin`, route code-splitting); data: TanStack Query
- Canvas 2D (no 3D library) for the curved CRT grid behind the screen
- Neon Postgres via Drizzle ORM (`drizzle-orm`, `drizzle-kit`) for content; admin login with a single password verified against an argon2id hash (`Bun.password`); tests use `@electric-sql/pglite`
- API: Bun + Hono, `openai` SDK with a configurable base URL (OpenRouter by default), zod validation, per-IP rate limit, packaged in Docker and deployed on Render
- Shared: `@portfolio/shared` holds the zod chat schema, limits and error codes used by both apps
- CI: GitHub Actions (`.github/workflows/ci.yml`) runs four parallel jobs (`lint` with the format check, `typecheck`, `test`, `build`) on every PR to `main` and every push to it; all four are required status checks, so a failing PR can't be merged
- Hosting: Cloudflare Pages (web), Render (API, from `render.yaml`), Neon (Postgres); setup steps in the README's Deploy section

## Layout

- `apps/web/`: the React app; details in [apps/web/AGENTS.md](apps/web/AGENTS.md)
- `apps/api/`: the Hono API, its SQL migrations, chatbot knowledge and Dockerfile; details in [apps/api/AGENTS.md](apps/api/AGENTS.md)
- `packages/shared/`: `@portfolio/shared`
- `docs/`: the constitution; `specs/NNN-name/`: one `spec.md` and `plan.md` per feature
- `render.yaml`, `.dockerignore`: API deploy files

## Configuration

- `apps/api/.env.local` and `apps/web/.env.local` (both gitignored) hold local environment values (the API needs `DATABASE_URL`, `SITE_ORIGIN=http://localhost:3000` and, for admin login, `ADMIN_PASSWORD_HASH` locally); never commit them or print their contents. Names are listed in each app's `.env.example`
- In `.env.local`, write every `$` as `\$` (Bun expands `$`; `bun run admin:hash` prints the escaped line on stderr); on Render the raw hash is used
- `apps/api/.env.production.local` and `apps/web/.env.production.local` (gitignored, optional) hold production values for local use: Bun loads the API one only with `NODE_ENV=production` (e.g. `NODE_ENV=production bun run db:seed`), overriding `.env.local`, so it must define every key; Vite loads the web one on `vite build`. Never run `bun run dev` with `NODE_ENV=production`, never commit or print them, and never write the real domain into tracked files (use `<domain>`)
- Production values are set in the Render and Cloudflare Pages dashboards, never in tracked files
- The chatbot knowledge file `apps/api/knowledge/portfolio.md` is gitignored and never served; on Render it is a Secret File
- `VITE_*` variables are public; secrets (`DATABASE_URL`, `ADMIN_PASSWORD_HASH`, `LLM_API_KEY`, `GITHUB_TOKEN`) live only in the API's env

## Code style

Code must read easily at a glance:

- One empty line between code blocks: between declarations and logic, before and after `if`/loop blocks, and before a `return` that follows other statements
- Plain `if` statements instead of terse operators (`??=`, `||=`), nested ternaries and `cond ? { x } : {}` spreads; a plain `??` is fine for a one-line default value
- Descriptive names that say what a thing is for (`askModelForNextChunk`, `sessionCookieName`), no abbreviations (`opts`, `e`, `u`); `c` for Hono's context is the exception

## Working rules

- Work on a feature branch named `<type>/<name>` (e.g. `feat/...`, `fix/...`); never commit or push to `main`
- Keep changes scoped to the task; report unrelated issues instead of fixing them
- Don't add code comments unless asked
- Verify with `bun run test`, `bun run typecheck` and `bun run build` before calling work done
