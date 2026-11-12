# React Component Structure and Component Tests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put every web component in its own folder as a named export, grouped by domain, with a React Testing Library test next to it, and run tests per workspace so only the web tests get a DOM.

**Architecture:** Pages live in `apps/web/src/pages/`; `apps/web/src/components/` is split into `content/`, `chat/`, `admin/` and `shared/`; one folder per component. Non-UI helpers live in `services/`. Component tests import everything from `apps/web/tests/test-utils.tsx`, which re-exports Testing Library with a provider-wrapped `render`. `apps/web/bunfig.toml` preloads happy-dom and Testing Library; the other workspaces run on plain Bun.

**Tech Stack:** React 19, TanStack Router and Query, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@happy-dom/global-registrator`, `bun test`.

**Spec:** `specs/004-react-comps/spec.md`

**Status:** all tasks done on `refactor/component-folders` (PR #6).

## Global Constraints

- One component per file, named export, file and folder named after the component; no default exports.
- Pages in `src/pages/`; component groups exactly `content/`, `chat/`, `admin/`, `shared/`; imports through the `@/` alias.
- Route titles and the chat health check stay in `routes/*.tsx`; `routeTree.gen.ts` unchanged.
- No visual, copy or behaviour changes; move files with `git mv`.
- New packages only the five web dev dependencies in the spec, pinned exactly.
- No code comments. English everywhere. Feature branch `refactor/component-folders`.

## Review Focus

1. The API tests must never run with happy-dom: it replaces `fetch`, `Request` and `Response` and about 20 API tests fail. Checked by running `bun run test` (API runs without a preload).
2. Testing Library must load after happy-dom registers, or `screen` binds to a missing `document`. Checked by every component test using `screen`.
3. A failure in one workspace must fail `bun run test`. Checked with a temporary failing test in `packages/shared`.
4. The custom `render` must not hide provider bugs: `ChatSessionProvider`'s "throws outside the provider" test uses Testing Library's plain `render`.

---

### Task 1: Folder structure and named exports

**Files:**
- Move: every file in `apps/web/src/components/` into `<group>/<Name>/<Name>.tsx`
- Modify: `apps/web/src/routes/*.tsx`, `apps/web/tests/page-load.test.ts` (chassis path)

- [x] **Step 1:** Create the group and component folders; `git mv` each component into its folder.
- [x] **Step 2:** Replace `export default X` with `export const X`; update imports to the `@/` alias.
- [x] **Step 3:** Route files import the named page components.
- [x] **Step 4:** Run `bun run typecheck && bun run build` — PASS.

### Task 2: Split multi-component files and extract pieces

**Files:**
- Create: `admin/ProjectsManager/ProjectsManager.tsx`, `admin/AboutManager/AboutManager.tsx`, `admin/types.ts`, `shared/CurvedGrid/CurvedGrid.tsx`, `content/ProjectCard/ProjectCard.tsx`, `chat/ChatMessage/ChatMessage.tsx`, `pages/Chat/Chat.tsx`
- Modify: `admin/ContentEditor/ContentEditor.tsx`, `shared/ThreeScene/ThreeScene.tsx`, `pages/Projects/Projects.tsx`, `chat/TerminalChat/TerminalChat.tsx`, `routes/chat.tsx`

- [x] **Step 1:** Split `ContentEditor.tsx` into `ContentEditor`, `ProjectsManager` and `AboutManager`; move `Guard` and `ManagerProps` to `admin/types.ts`.
- [x] **Step 2:** Split `CurvedGrid` out of `ThreeScene.tsx`.
- [x] **Step 3:** Extract `ProjectCard` from `Projects` and `ChatMessage` from `TerminalChat`, keeping markup and classes.
- [x] **Step 4:** Add the thin `Chat` page and render it from `routes/chat.tsx`.
- [x] **Step 5:** Run `bun run typecheck && bun run build` — PASS.

### Task 3: Move helpers to services

**Files:**
- Move: `components/admin/tags.ts`, `tags.test.ts`, `error-line.ts`, `error-line.test.ts` → `services/`
- Modify: `services/admin-cache.ts`, `ProjectsManager`, `PasswordLogin`

- [x] **Step 1:** `git mv` the helpers and their tests; update imports.
- [x] **Step 2:** Check that `services/` no longer imports from `components/`.

### Task 4: Test setup per workspace

**Files:**
- Create: `apps/web/bunfig.toml`, `apps/web/tests/happy-dom.ts`, `apps/web/tests/testing-library.ts`, `apps/web/tests/test-utils.tsx`, `apps/web/tests/matchers.d.ts`, `scripts/root-test-guard.ts`
- Modify: root `bunfig.toml`, root `package.json`, `apps/api/package.json`, `apps/web/package.json`, `packages/shared/package.json`

- [x] **Step 1:** Add the five dev dependencies to `apps/web` with exact versions.
- [x] **Step 2:** `apps/web/bunfig.toml` preloads `tests/happy-dom.ts` then `tests/testing-library.ts`.
- [x] **Step 3:** `test-utils.tsx`: re-export `@testing-library/react`, custom `render` with `QueryClientProvider`, `ChatSessionProvider`, optional `route` memory router, returning `user` and `queryClient`; export `createTestQueryClient`, `stubFetch`, `jsonResponse`.
- [x] **Step 4:** `"test": "bun test"` in each workspace; root `"test": "bun --filter '*' test"`; root `bunfig.toml` preloads `scripts/root-test-guard.ts`.
- [x] **Step 5:** Run `bun run test` — PASS; plain `bun test` at the root exits 1 with the guard message.

### Task 5: Component tests

**Files:**
- Create: `<Name>.test.tsx` next to each component except `ThreeScene`, `CurvedGrid` and `MonitorChassis`

- [x] **Step 1:** Write the tests listed in the spec's coverage table, using `screen` and the returned `user`; stub requests with `stubFetch` and seed data with `createTestQueryClient().setQueryData`.
- [x] **Step 2:** Run `bun run test` — 277 pass (48 component tests); 280 (51) after Task 7.

### Task 6: Labels, rename and docs

**Files:**
- Modify: `ProjectsManager.tsx`, `AboutManager.tsx` and their tests; rename `shared/MonitorChasis` → `shared/MonitorChassis`; `AGENTS.md`, `MEMORY.md`, `README.md`, `docs/constitution.md`

- [x] **Step 1:** Link each admin form label to its input with `htmlFor`/`id`; tests find fields by label.
- [x] **Step 2:** Rename `MonitorChasis` to `MonitorChassis` and update every reference.
- [x] **Step 3:** Update the docs listed in the spec.
- [x] **Step 4:** Run `bun run test && bun run typecheck && bun run lint && bun run format:check && bun run build` — PASS.

### Task 7: Final review fixes

**Files:**
- Modify: `apps/web/tests/testing-library.ts`, `scripts/root-test-guard.ts`, `apps/web/tsconfig.json`, every component test (import path), `ContentEditor.test.tsx`, `ProjectsManager.test.tsx`, `AGENTS.md`, this spec

- [x] **Step 1:** Before each web test, spy on `fetch` with a default that throws `Unstubbed fetch: <url>`; `stubFetch` replaces it.
- [x] **Step 2:** The root guard prints its message once and exits 1 instead of throwing in every file.
- [x] **Step 3:** Add the `@tests/*` alias and import `@tests/test-utils` in every component test.
- [x] **Step 4:** Add tests for a write the server rejects (`RATE_LIMITED` line; `UNAUTHORIZED` logs out) and for saving an edited project (PUT).
- [x] **Step 5:** Correct the spec's note on file history for files whose content changed a lot.
- [x] **Step 6:** Run `bun run test && bun run typecheck && bun run lint && bun run format:check && bun run build` — PASS (280 tests).

### Task 8: Pages outside components

**Files:**
- Move: `apps/web/src/components/pages/` → `apps/web/src/pages/`
- Modify: `apps/web/src/routes/*.tsx`, `docs/constitution.md`, `AGENTS.md`, `MEMORY.md`, this spec

- [x] **Step 1:** `git mv` the pages folder to `src/pages/`; routes import `@/pages/<Name>/<Name>`.
- [x] **Step 2:** Constitution: principle 1 becomes "Controlled stack" and lists spec 004's test packages; principle 3 covers `pages/`; principle 4 points to principle 1 for approved packages.
- [x] **Step 3:** Run `bun run test && bun run typecheck && bun run lint && bun run format:check && bun run build` — PASS.
