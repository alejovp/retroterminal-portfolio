# MEMORY.md

Project memory across sessions. Maximum ~50 lines: summarize or remove anything that no
longer adds value.

_Last updated: 2026-11-19_

## Status

- Bun workspaces monorepo (spec 001): `apps/web` (Vite + React 19 + Tailwind v4), `apps/api` (Bun + Hono, Docker), `packages/shared` (`@portfolio/shared`, zod)
- Package manager: Bun (`bun.lock`); versions pinned (`.nvmrc`, exact deps, `bunfig.toml`)
- Chat (spec 006): `POST /api/chat` streams SSE events (`delta`, `error`, one final `done` with finish reason, model, thinking time and token usage; `: ping` heartbeat; format in `@portfolio/shared/chat-stream`); the web reads them in `services/chat.ts`, shows reply details lines under each reply, a `STOP` button (keeps the text with `[STOPPED]`) and a `Σ <n> TOKENS` header total; spec 009 types the greeting (first visit after a page load) and each new reply out character by character, shows the details lines after the typing, `STOP` cuts the reply to the shown text, and reduced motion turns it off; API uses the `openai` SDK with configurable `baseURL` (OpenRouter default), per-IP rate limit, stateless
- Knowledge: gitignored `apps/api/knowledge/portfolio.md` (template `portfolio.example.md`); Render Secret File in production
- Tests: `bun run test` (`bun test` in each workspace; one workspace: `cd apps/api && bun test`), `bun run typecheck`, `bun run build`; `bun run lint` (0 warnings) and `bun run format:check` are clean on `main`
- Env: `apps/api/.env.local` (Neon `dev`, `SITE_ORIGIN=http://localhost:3000`, escaped hash) and `apps/web/.env.local` for dev; gitignored `apps/{api,web}/.env.production.local` hold production values (API file loads only with `NODE_ENV=production`, defines every key; web file on `vite build`); both filled by the owner
- Content (spec 002): Neon Postgres via Drizzle in `apps/api` (`src/db`, `src/config`, `src/shared`, `src/modules/{chat,content,auth}` with `*.routes.ts` / `*.service.ts` / `*.repository.ts` files per spec 005, migrations in `drizzle/` run at startup); web uses `services/content.ts` and `services/admin.ts`
- Admin: single password checked against argon2id `ADMIN_PASSWORD_HASH` (`bun run admin:hash`), session cookie; login is 404 while the hash is unset; sessions store a fingerprint of the hash, so a new hash ends all sessions
- Web (spec 003): TanStack Router file-based routes (`/`, `/projects`, `/about`, `/chat`, `/admin`, not-found in the shell) and TanStack Query (registry in `services/queries.ts`, errors typed as `ApiError`, shared cache with admin edits, offline after a 90 s timeout without retries); chat conversation kept across navigation in memory; Admin is its own chunk
- Home boot lines: `healthQuery` (`services/queries.ts`, `staleTime`/`gcTime` Infinity) is prefetched once in `__root.tsx`; `Home.tsx` shows the loading lines until it answers, then after a 2.5 s timer the completed lines and `STATUS: READY TO WORK`; on later visits they show at once
- Components (spec 004, 2026-11-12): one named-export component per folder with its RTL test, pages in `src/pages/` and the rest grouped in `src/components/{content,chat,admin,shared}`; Testing Library + happy-dom are dev deps, set up by the `apps/web/bunfig.toml` preloads `tests/happy-dom.ts` + `tests/testing-library.ts` (two files: Testing Library must load after happy-dom registers). Tests run per workspace because a DOM in the API tests replaces `fetch`/`Request`/`Response` and breaks them; Bun reads only the `bunfig.toml` of the folder it runs in, so a plain root `bun test` is refused by `scripts/root-test-guard.ts`. Tests import from `tests/test-utils.tsx` (RTL re-export + providers render)
- UI kit (spec 007, merged in PR #8 on 2026-11-13): shared `Button` (one component; `to`/`href` render links), `TextField`, `TextArea`, `Panel`, `Alert` (replaced `ErrorBox`), `Tag`, `StatusMessage`, `Modal` (portal) + `ConfirmModal` rendered inside the component that uses them (replaced `window.confirm`; owner rejected a provider + hook, a render-callback API, an `open` prop and a promise `openModal` helper) in `components/shared/`; Storybook 10 (`bun run storybook`) with stories for shared + presentational components. Owner chose two button variants (contained/outlined), colours amber/danger/cyan (keep cyan), pointer cursor on enabled buttons, props-only `ChatMessage`, and accepted small visual changes (no dashed buttons, admin buttons now VT323)
- Chat model: free Nemotron 3.5 Lightning reasoning is on/off only: `low` and `minimal` still reasoned for 2.5-4 min on long questions (and a 1500 `LLM_MAX_TOKENS` cap was all spent on reasoning, giving empty replies), `none` answers in under 1 s but the answers were too poor, so `LLM_REASONING_EFFORT=low` is used and slow replies are accepted (measured 2026-11-13); `LLM_MAX_TOKENS` is unset by default so no output limit is sent; a cheap paid model (e.g. `mistralai/mistral-small-24b-instruct-2501`, ~$0.0003/reply) is the faster option if wanted
- CI (2026-11-16): `.github/workflows/ci.yml` runs parallel `lint` (+ format), `typecheck`, `test`, `build` jobs on PRs and pushes to `main`; a `main` ruleset must require all four
- Branches: `main` is pushed to GitHub `origin`, and Pages and Render deploy from it
- Hosting: Cloudflare Pages (web, custom domain), Render free Docker service from the Blueprint (api, Frankfurt, `api.` subdomain as DNS-only CNAME), Neon `main` (prod DB)

## In progress / next

- Deployed 2026-11-12: site, API health, TLS and CORS checked live. Neon `main` was seeded with sample content; the real About/projects exist only in Neon `dev` so far (`sample-data.ts` stays placeholder on purpose)
- Next: replace the sample content through Admin, check admin and chat live, run the two-network rate-limit test
- Projects hidden (2026-11-23, no spec): until real projects exist, the nav, Home's WHAT_YOU_CAN_DO cards (now chatbot, the machine's controls, README) and the closing call to action no longer link to `/projects`; the route and its admin editing stay, so bringing it back means restoring those three links
- Roadmap:
  - full view (2026-11-19, no spec): a corner icon in the status bar on every page hides the monitor and PC chassis and the curved glass, keeping the CRT screen at the monitor's max width; saved in `localStorage`. The owner rejected a settings menu and icons for both switches: SCROLL_FX stays text
  - spec 005 (API modules, no behaviour change): merged in PR #9 on 2026-11-13
  - spec 007 (shared UI kit, modals and Storybook): merged in PR #8 on 2026-11-13
  - spec 008 (Home scroll story): implemented 2026-11-14, revision 2 on 2026-11-15 (PWR button powers the screen off/on with a CRT animation, BIOS boot screen on page load that covers the API wake-up with a 4 s cap, glitch-and-wipe hero (jolt, then a scan line erases it)); six sections (hero, word-by-word statement, sliding skill rows, WHAT_YOU_CAN_DO, system statistics, staggered call to action) with native CSS scroll-driven animations inside the monitor screen. An earlier Three.js system-map attempt was rejected
  - spec 013 (PC case with the portfolio floppy): implemented 2026-11-18; on windows of at least 1440x760 a PC case stands right of the monitor (`Chassis` parent owns the machine state), eject the disk for a DOS screen (`DosPrompt`, `services/dos-shell.ts`), insert it and run `A:` then `PORTFOLIO` to boot back; the monitor's PWR never reboots the computer
  - spec 014 (working PWR and RESET on the PC case): implemented 2026-11-19 on `feat/pc-power`; the computer has its own power (`computer` in `machine-state.ts`), separate from the monitor's; case PWR off shows `NO SIGNAL` with the page still mounted, PWR on and RESET replay the warm `BootScreen` and land on the portfolio (disk in) or DOS (disk out); the green lamp follows the computer
  - spec 012 (canvas grid background): merged in PR #22 on 2026-11-17 (with `bun run analyze`, a bundle treemap from `rollup-plugin-visualizer`); the curved amber grid behind the screen is drawn on a 2D canvas (`services/curved-grid.ts`, `components/shared/CurvedGrid`) with a pointer tilt that now works and stops redrawing once still; `three`, `@react-three/fiber` and `@react-three/drei` removed (about 845 KB)
  - spec 011 (memory readout): merged in PR #21 on 2026-11-17; the status bar's `MEM:` label shows the decoded bytes the site has loaded in this visit (Resource Timing, `services/loaded-bytes.ts`) instead of the fixed `64KB`
  - spec 010 (Home system statistics): merged in PR #18 on 2026-11-17 (sections reorganized into `pages/Home/sections/` in PR #19) and verified in production; `SYSTEM_STATISTICS` replaces `SELECTED_WORK` on Home (live chat and GitHub numbers from `GET /api/stats`, build facts baked in by Vite, shared `TabPanel`)
  - spec 009 (chat typewriter reveal): merged in PR #14 on 2026-11-16; the local walkthrough is the owner's
  - spec 006 (chat stream events and token usage): done; the local walkthrough and the production streaming check (text arriving gradually through Cloudflare and Render) are the owner's
  - later spec: move session, login and logout from `/api/admin/*` to `/api/auth/*` (project and about writes stay under `/api/admin`). Covers the web `services/admin.ts` URLs, the same-origin, body-limit, JSON and logging guards on `/api/auth/*`, and the short gap between the Pages and Render deploys
- Rejected: Vercel AI SDK (openai SDK is simpler), Prisma, passkeys (no suitable device), allowing Pages preview origins in the API (2026-11-14: previews stay UI-only; see the README's Operating notes)

## Known issues and follow-ups

- Home's `WHAT_NEXT?` items barely animate: each `.cta-item` uses its own `view()` timeline, so the `entry` range covers only the item's own height (about 50px of scroll) and the `--item-index` stagger is a few pixels; time them against a named view timeline on the section instead (`call-to-action-section.css`)
- API logs tag 500s with `"error":"db"` or `"internal"`; the API reads `.env.local` only at startup (restart `bun run dev` after edits)
- The API rate limit keys on the last `X-Forwarded-For` entry, so it must run behind a proxy that appends it (Render does); do not expose the container directly
- `wakeApi` (`services/content.ts`) has no timeout: if the health request hangs, Home stays on its loading lines until the browser gives up
