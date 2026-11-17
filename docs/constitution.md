# Constitution — retroterminal-portfolio

Non-negotiable principles. A change that breaks one is rejected, or this file is amended first.

1. **Controlled stack.** Only the approved stack and dependencies are used. Bun workspaces monorepo; Vite + React 19 + TypeScript web app with
   TanStack Router (file-based routes) and TanStack Query; Bun +
   Hono API in Docker; shared zod package; Tailwind v4; Neon Postgres via Drizzle for content;
   single-password admin login verified with Bun's built-in `Bun.password` (argon2id). Spec
   001 approves `hono`, `openai` and `zod`, and the services Cloudflare Pages, Render and
   OpenRouter. Spec 002 approves `drizzle-orm`, `drizzle-kit` and `@electric-sql/pglite`
   (tests), and the Neon service. Spec 003 approves `@tanstack/react-router`,
   `@tanstack/router-plugin` (dev) and `@tanstack/react-query`. Spec 004 approves the test-only dev
   dependencies `@testing-library/*` and `@happy-dom/global-registrator`. Spec 007 approves the
   dev dependencies `storybook` and `@storybook/react-vite`. Spec 010 approves the GitHub REST API (repository commits and CI status, read-only token). Spec 012 approves the dev dependency `rollup-plugin-visualizer` (bundle treemap, only in `bun run analyze`). Any other new runtime dependency or service needs explicit
   approval and a justification in the plan.
2. **Spec before code.** Every feature traces to an approved spec in `specs/NNN-name/`, or,
   for a small change, a user-approved `/feature` plan. Code does nothing the spec or plan
   doesn't state; changes flow spec → plan → tasks → code.
3. **Logic apart from the UI.** Components in `components/` and `pages/` only render and handle UI state;
   they never call `fetch` or talk to an AI provider. Data access and
   external calls live in `services/` in the web app or in `apps/api` as functions that can be
   called and tested without React.
4. **Tests with what's installed.** `bun run test`, `bun run typecheck` and `bun run build` pass
   with the locked dependencies only: no network, no API keys, no packages beyond those
   approved under principle 1.
5. **User data stays protected.** Secrets come only from gitignored env files locally and from
   the hosts' environment settings in production, and are never
   logged, shown, committed or shipped to the browser; `VITE_*` variables are public and never
   hold secrets. Secrets include `DATABASE_URL` and `ADMIN_PASSWORD_HASH`; the plain admin password is never
   stored, logged or returned. Write access to
   content is enforced by API sessions and covered by tests, not by hiding UI. Visitor chat messages go only to the API and the configured LLM provider
   (OpenRouter by default); the knowledge file is never committed or served.
6. **English everywhere.** Code, identifiers, comments, docs, specs and UI text are in English.
