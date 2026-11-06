# AGENTS.md

Retro CRT-styled personal portfolio: a React single-page app with a Three.js background, a Firebase-backed CMS, and an AI terminal chatbot.

Read these before making changes:

- [docs/constitution.md](docs/constitution.md): non-negotiable project principles
- [MEMORY.md](MEMORY.md): current project state, in-progress work and known follow-ups

## Commands

Use **Bun** for everything (no npm/yarn/pnpm, no `package-lock.json`).

| Task | Command |
| --- | --- |
| Install deps | `bun install` |
| Dev server (port 3000) | `bun run dev` |
| Production build | `bun run build` |
| Preview build | `bun run preview` |
| Typecheck | `bunx tsc --noEmit` |
| Tests | `bun test`: page-level checks in `tests/`, unit tests next to their source as `*.test.ts` |

There is no linter configured yet.

## Stack

- React 19 + TypeScript, built with Vite 6 running on the Bun runtime (`bun --bun vite`)
- Versions are pinned: exact deps (`bunfig.toml` sets `install.exact`), Node in `.nvmrc`, Bun in `packageManager` and `engines`
- Tailwind CSS v4 via `@tailwindcss/vite`, entry at `index.css`
- `@react-three/fiber` + `three` for the 3D CRT scene
- Firebase (Firestore + Auth) for content and admin login
- Chatbot currently calls Gemini directly from the browser via `@google/genai` (`services/gemini.ts`)

## Layout

Flat structure, no `src/` folder. The `@/` alias points at the repo root.

- `index.html`, `index.tsx`, `App.tsx`: entry points; `App.tsx` switches sections via the `Section` enum in `types.ts` (no router)
- `components/`: one file per section (`Home`, `Projects`, `About`, `TerminalChat`, `Admin`) plus `Navigation` and `ThreeScene`
- `services/cms.ts`: Firebase init, auth helpers, Firestore reads/writes, and local fallback data when Firebase is unavailable
- `services/gemini.ts`: chatbot persona and chat session
- `types.ts`: shared types

## Data

- Firestore collections: `projects/{id}` (`Project`) and `content/about` (`AboutData`)
- Visitors read Firestore directly from the browser; the Admin panel writes after Firebase Auth email/password login
- Write protection depends entirely on Firestore security rules, which live in the Firebase console, not in this repo

## Configuration

- `.env.local` (gitignored) holds local environment values; never commit it or print its contents
- The Firebase web config in `services/cms.ts` is public by design

## Styling conventions

- Amber-on-dark CRT palette, mostly via Tailwind arbitrary values (`text-[#ffb000]`, `bg-[#1a1815]`)
- Fonts: `font-terminal` (VT323) for headings/UI chrome, `font-prime` (Courier Prime) for body text; self-hosted in `public/fonts/`, declared in `index.css` and preloaded in `index.html`
- Global styles and CRT effects (`body`, `.scanline`, `.crt-flicker`, scrollbar) live in `index.css`, unlayered after the Tailwind import

## Working rules

- Work on a feature branch named `<type>/<name>` (e.g. `feat/...`, `fix/...`); never commit or push to `main`
- Keep changes scoped to the task; report unrelated issues instead of fixing them
- Don't add code comments unless asked
- Verify with `bun run build` and `bunx tsc --noEmit` before calling work done
