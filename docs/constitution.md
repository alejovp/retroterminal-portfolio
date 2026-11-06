# Constitution — retroterminal-portfolio

Non-negotiable principles. A change that breaks one is rejected, or this file is amended first.

1. **Simple stack.** Bun for installs and scripts; Vite + React 19 + TypeScript for the site;
   Tailwind v4 for styling; Firebase (Firestore + Auth) for content. Any new runtime
   dependency or service needs explicit approval and a justification in the plan.
2. **Spec before code.** Every feature traces to an approved spec in `specs/NNN-name/`, or,
   for a small change, a user-approved `/feature` plan. Code does nothing the spec or plan
   doesn't state; changes flow spec → plan → tasks → code.
3. **Logic apart from the UI.** Components in `components/` only render and handle UI state;
   they never import `firebase`, call `fetch` or talk to an AI provider. Data access and
   external calls live in `services/` (or a backend) as functions that can be called and
   tested without React.
4. **Tests with what's installed.** `bun test`, `bunx tsc --noEmit` and `bun run build` pass
   with the locked dependencies only: no network, no API keys, no new packages.
5. **User data stays protected.** Secrets come only from gitignored env files and are never
   logged, shown, committed or shipped to the browser; `VITE_*` variables are public and never
   hold secrets. Write access to content is enforced by Firestore security rules, not by
   hiding UI. Visitor chat messages go only to the chosen AI provider, and private source
   material for the chatbot is never served as a file.
6. **English everywhere.** Code, identifiers, comments, docs, specs and UI text are in English.
