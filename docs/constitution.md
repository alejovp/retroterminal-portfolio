# Constitution — retroterminal-portfolio

Non-negotiable principles. A change that breaks one is rejected, or this file is amended first.

1. **Simple stack.** Bun workspaces monorepo; Vite + React 19 + TypeScript web app; Bun +
   Hono API in Docker; shared zod package; Tailwind v4; Firebase (Firestore + Auth) for content
   until spec 002. Spec 001 approves `hono`, `openai` and `zod`, and the services Cloudflare
   Pages, Render and OpenRouter. Any other new runtime dependency or service needs explicit
   approval and a justification in the plan.
2. **Spec before code.** Every feature traces to an approved spec in `specs/NNN-name/`, or,
   for a small change, a user-approved `/feature` plan. Code does nothing the spec or plan
   doesn't state; changes flow spec → plan → tasks → code.
3. **Logic apart from the UI.** Components in `components/` only render and handle UI state;
   they never import `firebase`, call `fetch` or talk to an AI provider. Data access and
   external calls live in `services/` in the web app or in `apps/api` as functions that can be
   called and tested without React.
4. **Tests with what's installed.** `bun test`, `bunx tsc --noEmit` and `bun run build` pass
   with the locked dependencies only: no network, no API keys, no new packages.
5. **User data stays protected.** Secrets come only from gitignored env files and are never
   logged, shown, committed or shipped to the browser; `VITE_*` variables are public and never
   hold secrets. Write access to content is enforced by Firestore security rules, not by
   hiding UI. Visitor chat messages go only to the API and the configured LLM provider
   (OpenRouter by default); the knowledge file is never committed or served.
6. **English everywhere.** Code, identifiers, comments, docs, specs and UI text are in English.
