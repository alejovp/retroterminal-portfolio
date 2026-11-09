# AGENTS.md

Retro CRT-styled personal portfolio: a Bun workspaces monorepo with a React single-page app (Three.js background, Firebase-backed CMS, terminal chatbot UI) and a small Bun + Hono chat API.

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
| Tests (all workspaces) | `bun test`; filter with e.g. `bun test apps/api` |

There is no linter configured yet.

## Stack

- Bun workspaces: `apps/web`, `apps/api`, `packages/shared`; versions pinned (exact deps via `bunfig.toml`, Node in `.nvmrc`, Bun in `packageManager` and `engines`)
- Web: React 19 + TypeScript, Vite 6 on the Bun runtime, Tailwind CSS v4 via `@tailwindcss/vite`, entry at `apps/web/index.css`
- `@react-three/fiber` + `three` for the 3D CRT scene
- Firebase (Firestore + Auth) for content and admin login
- API: Bun + Hono, `openai` SDK with a configurable base URL (OpenRouter by default), zod validation, per-IP rate limit, packaged in Docker and deployed on Render
- Shared: `@portfolio/shared` holds the zod chat schema, limits and error codes used by both apps
- Hosting: Cloudflare Pages (web), Render (API)

## Layout

No `src/` folder in the web app. In `apps/web`, the `@/` alias points at `apps/web`.

- `apps/web/`: `index.html`, `index.tsx`, `App.tsx` (switches sections via the `Section` enum in `types.ts`, no router), `components/` (one file per section plus `Navigation` and `ThreeScene`), `services/`
  - `services/cms.ts`: Firebase init, auth helpers, Firestore reads/writes, local fallback data
  - `services/chat.ts`: streaming client for `POST /api/chat`
- `apps/api/`: `src/` (Hono app, env validation, provider, rate limit), `knowledge/`, `Dockerfile`
  - `GET /api/health` and `POST /api/chat`
  - `knowledge/portfolio.md` is the private chatbot knowledge (gitignored); `portfolio.example.md` is the template
- `packages/shared/`: `@portfolio/shared`
- `render.yaml`, `.dockerignore`: API deploy files

## Data

- Firestore collections: `projects/{id}` (`Project`) and `content/about` (`AboutData`)
- Visitors read Firestore directly from the browser; the Admin panel writes after Firebase Auth email/password login
- Write protection depends entirely on Firestore security rules, which live in the Firebase console, not in this repo

## Configuration

- `apps/api/.env.local` and `apps/web/.env.local` (both gitignored) hold local environment values; never commit them or print their contents. Vite no longer reads a root `.env.local`. Names are listed in each app's `.env.example`
- The chatbot knowledge file `apps/api/knowledge/portfolio.md` is gitignored and never served; on Render it is a Secret File
- `VITE_*` variables are public; secrets live only in the API's env
- The Firebase web config in `apps/web/services/cms.ts` is public by design

## Styling conventions

- Amber-on-dark CRT palette, mostly via Tailwind arbitrary values (`text-[#ffb000]`, `bg-[#1a1815]`)
- Fonts: `font-terminal` (VT323) for headings/UI chrome, `font-prime` (Courier Prime) for body text; self-hosted in `apps/web/public/fonts/`, declared in `apps/web/index.css` and preloaded in `apps/web/index.html`
- Global styles and CRT effects (`body`, `.scanline`, `.crt-flicker`, scrollbar) live in `apps/web/index.css`, unlayered after the Tailwind import

## Working rules

- Work on a feature branch named `<type>/<name>` (e.g. `feat/...`, `fix/...`); never commit or push to `main`
- Keep changes scoped to the task; report unrelated issues instead of fixing them
- Don't add code comments unless asked
- Verify with `bun test`, `bun run typecheck` and `bun run build` before calling work done
