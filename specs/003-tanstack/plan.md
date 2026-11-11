# TanStack Router and Query Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every section of the web app its own URL with TanStack Router, cache and share content data with TanStack Query, and keep the chat conversation across navigation.

**Architecture:** File-based routes in `apps/web/routes/` generate `routeTree.gen.ts` through the Vite plugin; the root route holds the monitor shell and a chat session provider, pages render in its `<Outlet />`. A single `QueryClient` serves three shared queries and the admin mutations; pure helper modules hold the retry, timeout, archive-status, chat-session and cache-update logic so they can be unit-tested without a DOM.

**Tech Stack:** React 19, Vite 6 on Bun, `@tanstack/react-router`, `@tanstack/router-plugin` (Vite), `@tanstack/react-query`, Hono typed client, `bun test`.

**Spec:** `specs/003-tanstack/spec.md`

## Global Constraints

- New packages only `@tanstack/react-router` (web), `@tanstack/router-plugin` (web dev), `@tanstack/react-query` (web); exact pins; one root `bun.lock`; no devtools.
- URLs exactly `/`, `/projects`, `/about`, `/chat`, `/admin`; not-found copy `ERR: 404 // PATH_NOT_FOUND` with link `> RETURN_TO_ROOT`.
- Tab titles: `SYS.ROOT // AVP-2026`, `DIR.PROJ // AVP-2026`, `READ.ME // AVP-2026`, `EXEC.AI // AVP-2026`, `SYS.CONFIG // AVP-2026`; default and not-found `AVP-2026`.
- Plugin options: `target: 'react'`, `routesDirectory: './routes'`, `generatedRouteTree: './routeTree.gen.ts'`, `autoCodeSplitting: true`; plugin listed before the React plugin.
- Query defaults: `staleTime` 5 minutes, `refetchOnWindowFocus: false`, retry at most 2 times only for `ApiError('UPSTREAM_ERROR')`, exponential delay from 1 s capped at 10 s; per-request timeout 90 000 ms.
- Archive copy unchanged: `> WAKING UP ARCHIVE SERVICE...` (pending ≥ 800 ms), `ERR: ARCHIVE_OFFLINE.` + `RETRY`, `NO_RECORDS_FOUND.`.
- Query keys exactly `['projects']`, `['about']`, `['admin', 'session']`, defined once in `queryKeys` (`services/queries.ts`) and never written inline elsewhere; Query's `Register.defaultError` is `ApiError`.
- Chat messages are never written to `localStorage`, `sessionStorage` or anywhere but memory.
- No code comments. English everywhere. Feature branch `feat/tanstack` from `docs/spec-003-tanstack`. Navigation labels and all Tailwind classes unchanged unless a step says otherwise.

## Review Focus

1. `/projects/` (trailing slash) must render Projects, not not-found — test in Task 1.
2. While the API is down, the public pages must reach `ERR: ARCHIVE_OFFLINE.` after the retries rather than retrying forever — test in Task 2 (retry predicate stops at 2) and Task 3 (`isError` → offline).
3. Saving About when the session expired must land on the login screen, not a raw error — test in Task 4 (`UNAUTHORIZED` from `saveAbout` sets the session to logged out).
4. Deleting a project in `/admin` must remove it from `/projects` without a reload — test in Task 4 (delete invalidates `['projects']` and a refetch returns the new list).
5. Leaving `/chat` while a reply streams must keep the text received so far in the conversation — test in Task 5 (chunks appended before abort stay after the consumer re-reads the store).

---

### Task 1: Router, root layout and route files

**Files:**
- Create: `apps/web/routes/__root.tsx`, `apps/web/routes/index.tsx`, `apps/web/routes/projects.tsx`, `apps/web/routes/about.tsx`, `apps/web/routes/chat.tsx`, `apps/web/routes/admin.tsx`, `apps/web/routeTree.gen.ts` (generated), `apps/web/components/NotFound.tsx`, `apps/web/services/use-title.ts`
- Modify: `apps/web/vite.config.ts`, `apps/web/index.tsx`, `apps/web/components/Navigation.tsx`, `apps/web/components/Home.tsx`, `apps/web/types.ts` (remove `Section`), `apps/web/tests/page-load.test.ts`, `apps/web/package.json`, `apps/web/tsconfig.json` (include generated file if needed)
- Delete: `apps/web/App.tsx`
- Test: `apps/web/routes/route-tree.test.ts`

**Interfaces:**
- Produces: `routeTree` (generated), `router` created in `index.tsx`; `useTitle(title: string): void`; the root route renders `{children}` area via `<Outlet />` inside `<main>` with the same classes `App.tsx` used.

- [ ] **Step 1: Branch and dependencies.** `git switch -c feat/tanstack`; `bun add @tanstack/react-router @tanstack/react-query --cwd apps/web`; `bun add -d @tanstack/router-plugin --cwd apps/web`.

- [ ] **Step 2: Write the failing test** `routes/route-tree.test.ts` (imports `routeTree` from `../routeTree.gen` and creates a router with `createRouter({ routeTree, history: createMemoryHistory({ initialEntries: ['/'] }) })`):
  - the set of full paths of leaf routes equals `['/', '/about', '/admin', '/chat', '/projects']`;
  - `router.matchRoutes('/projects/')` ends in the projects route; `router.matchRoutes('/nope')` has no leaf match;
  - the root route has a `notFoundComponent`;
  - `existsSync('apps/web/App.tsx')` is false and `types.ts` has no `Section`.

- [ ] **Step 3: Run** `bun test apps/web/routes` — expect FAIL (no route tree).

- [ ] **Step 4: Implement.**
  - `vite.config.ts`: add the plugin per Global Constraints.
  - `__root.tsx`: `createRootRoute({ component: RootLayout, notFoundComponent: NotFound })`; `RootLayout` is today's `App.tsx` markup with `{renderContent()}` replaced by `<Outlet />` and `<Navigation />` without props; it calls `wakeApi()` once in a mount effect.
  - Each page route: `createFileRoute('/projects')({ component: … })` rendering the existing component and calling `useTitle`.
  - `NotFound.tsx` renders the spec copy with `<Link to="/">` and sets title `AVP-2026`.
  - `Navigation.tsx`: `<Link to=… activeOptions={{ exact: to === '/' }}>` with the existing class strings, active classes via the link's `activeProps`/`inactiveProps` or `data-status`; the admin dashed style kept.
  - `Home.tsx`: buttons become `<Link>` with the same classes; remove `onNavigate`.
  - `index.tsx`: create the router, `declare module '@tanstack/react-router' { interface Register { router: typeof router } }`, render `<RouterProvider router={router} />` (the `QueryClientProvider` wrapper is added in Task 2).
  - Run `bun run build` once so the plugin writes `routeTree.gen.ts`; commit it.
  - `tests/page-load.test.ts`: the chassis check reads `routes/__root.tsx` instead of `App.tsx`; assertions unchanged.

- [ ] **Step 5: Run** `bun test apps/web && bun run typecheck && bun run build` — expect PASS.

- [ ] **Step 6: Commit** `feat: route sections with TanStack Router`.

---

### Task 2: Query client and query helpers

**Files:**
- Create: `apps/web/services/query-client.ts`, `apps/web/services/queries.ts`
- Modify: `apps/web/services/content.ts`, `apps/web/services/admin.ts` (optional `signal`), `apps/web/index.tsx` (`QueryClientProvider`)
- Test: `apps/web/services/query-client.test.ts`, `apps/web/services/queries.test.ts`

**Interfaces:**
- Consumes: `getProjects`, `getAbout`, `getSession`, `ApiError`.
- Produces:
  - `shouldRetry(failureCount: number, error: unknown): boolean`; `retryDelay(attempt: number): number`; `createQueryClient(): QueryClient` with the Global Constraints defaults.
  - `withTimeout(signal: AbortSignal, ms?: number): AbortSignal` (default 90 000).
  - `queryKeys = { projects: ['projects'], about: ['about'], session: ['admin', 'session'] } as const` — the only place keys are written; every query option, invalidation and `setQueryData` uses it.
  - `projectsQuery`, `aboutQuery`, `sessionQuery`: `queryOptions(...)` objects built from `queryKeys`; `aboutQuery`'s function returns `AboutData | null`.
  - In `query-client.ts`: `declare module '@tanstack/react-query' { interface Register { defaultError: ApiError } }`.
  - `getProjects(signal?)`, `getAbout(signal?)`, `getSession(signal?)` accept an optional `AbortSignal` (passed via `hc`'s per-request `init`).

- [ ] **Step 1: Write the failing tests:**
  - `shouldRetry(0, new ApiError('UPSTREAM_ERROR'))` and `(1, …)` true; `(2, …)` false; false for `NOT_FOUND`, `UNAUTHORIZED`, `INVALID_INPUT`, `RATE_LIMITED`, and a plain `Error`;
  - `retryDelay(0) === 1000`, `retryDelay(1) === 2000`, `retryDelay(10) === 10000`;
  - `createQueryClient().getDefaultOptions().queries` has `staleTime: 300000` and `refetchOnWindowFocus: false`;
  - `withTimeout(new AbortController().signal, 20)` is aborted after 30 ms; aborting the parent aborts the result;
  - `aboutQuery.queryFn` with a fake `getAbout` rejecting `ApiError('NOT_FOUND')` resolves `null`; with any other error rejects with it; keys equal the spec's;
  - `queryKeys` equals `{ projects: ['projects'], about: ['about'], session: ['admin', 'session'] }` and `projectsQuery.queryKey`/`aboutQuery.queryKey`/`sessionQuery.queryKey` are those exact arrays;
  - a type-level check that the registered error type is `ApiError`: a test file line such as `const code: ApiError['code'] = ({} as DefaultError).code;` (importing `DefaultError` from `@tanstack/react-query`), which only typechecks when `Register.defaultError` is `ApiError`.

- [ ] **Step 2: Run** `bun test apps/web/services/query-client.test.ts apps/web/services/queries.test.ts` — expect FAIL.

- [ ] **Step 3: Implement.** Make the query functions injectable for tests (e.g. `createQueries(deps)` returning the three option objects, plus defaults bound to the real services). Wrap the router in `index.tsx` with `<QueryClientProvider client={createQueryClient()}>`.

- [ ] **Step 4: Run** `bun test apps/web && bun run typecheck` — expect PASS.

- [ ] **Step 5: Commit** `feat: add TanStack Query client and shared content queries`.

---

### Task 3: Archive status and public pages on Query

**Files:**
- Create: `apps/web/services/archive-status.ts`, `apps/web/services/use-archive-status.ts`
- Modify: `apps/web/components/Projects.tsx`, `apps/web/components/About.tsx`, `apps/web/components/ArchiveStatus.tsx` (accept the new status type if needed)
- Delete: `apps/web/services/load-state.ts`, `apps/web/services/load-state.test.ts`
- Test: `apps/web/services/archive-status.test.ts`

**Interfaces:**
- Consumes: `projectsQuery`, `aboutQuery` (Task 2).
- Produces: `type ArchiveState = 'none' | 'waking' | 'offline' | 'empty'`; `archiveStatus(input: { isPending: boolean; isError: boolean; isEmpty: boolean; pendingForMs: number }): ArchiveState`; `useArchiveStatus(query: { isPending: boolean; isError: boolean }, isEmpty: boolean): ArchiveState`.

- [ ] **Step 1: Write the failing tests** for `archiveStatus`: pending 799 ms → `'none'`; pending 800 ms → `'waking'`; error (pending or not) → `'offline'`; settled and empty → `'empty'`; settled with data → `'none'`.

- [ ] **Step 2: Run** `bun test apps/web/services/archive-status.test.ts` — expect FAIL.

- [ ] **Step 3: Implement** the function and hook (the hook records when `isPending` became true and re-renders after 800 ms with a timeout). `Projects` uses `useQuery(projectsQuery)`; `About` uses `useQuery(aboutQuery)` with `null` as empty; `RETRY` calls `refetch()`; loaded-state markup unchanged; delete `load-state.*`.

- [ ] **Step 4: Run** `bun test apps/web && bun run typecheck && bun run build` — expect PASS.

- [ ] **Step 5: Commit** `feat: load public pages through TanStack Query`.

---

### Task 4: Admin on Query and mutations

**Files:**
- Create: `apps/web/services/admin-cache.ts`
- Modify: `apps/web/components/admin/AdminGate.tsx`, `apps/web/components/admin/ContentEditor.tsx`, `apps/web/components/admin/PasswordLogin.tsx`
- Test: `apps/web/services/admin-cache.test.ts`

**Interfaces:**
- Consumes: `sessionQuery`, `projectsQuery`, `aboutQuery` (Task 2); admin client functions.
- Produces (all take `queryClient: QueryClient` first; all keys come from `queryKeys`, never inline arrays):
  - `markLoggedIn(qc)`, `markLoggedOut(qc)` → set `['admin', 'session']`;
  - `afterProjectWrite(qc)` → `invalidateQueries({ queryKey: ['projects'] })`;
  - `afterAboutSave(qc, data: AboutData)` → `setQueryData(['about'], data)`;
  - `handleAdminError(qc, error: unknown): string` → on `ApiError('UNAUTHORIZED')` calls `markLoggedOut` and returns `''`; otherwise returns the existing error line (`errorLine(error)`).

- [ ] **Step 1: Write the failing tests** with a real `QueryClient`:
  - `markLoggedIn` then `getQueryData(['admin','session'])` equals `{ authenticated: true }`; `markLoggedOut` → `false`;
  - seed `['projects']` with two items and an observer-less query function returning one item; after `afterProjectWrite` and `qc.refetchQueries({ queryKey: ['projects'] })`, data has one item;
  - `afterAboutSave(qc, about)` → `getQueryData(['about'])` equals `about`;
  - `handleAdminError(qc, new ApiError('UNAUTHORIZED'))` returns `''` and the session is logged out; `handleAdminError(qc, new ApiError('RATE_LIMITED'))` returns `'ERR: RATE_LIMITED'` and leaves the session unchanged.

- [ ] **Step 2: Run** `bun test apps/web/services/admin-cache.test.ts` — expect FAIL.

- [ ] **Step 3: Implement**, then switch the components: `AdminGate` uses `useQuery(sessionQuery)` + `useArchiveStatus` for the checking state and `useMutation` for logout; `PasswordLogin` uses `useMutation` for login with `markLoggedIn` on success; `ContentEditor` reads `useQuery(projectsQuery)` and `useQuery(aboutQuery)` (null → empty fields) and uses `useMutation` for create/update/delete/save with the cache helpers; remove the manual `load()` reloads; keep markup, copy and existing error/status lines.

- [ ] **Step 4: Run** `bun test apps/web && bun run typecheck && bun run build` — expect PASS.

- [ ] **Step 5: Commit** `feat: admin panel on TanStack Query with cache updates`.

---

### Task 5: Chat conversation across navigation

**Files:**
- Create: `apps/web/services/chat-session.ts`, `apps/web/components/chat/ChatSessionProvider.tsx`
- Modify: `apps/web/components/TerminalChat.tsx`, `apps/web/routes/__root.tsx` (wrap the outlet area in the provider)
- Test: `apps/web/services/chat-session.test.ts`

**Interfaces:**
- Consumes: `ChatMessage` from `types.ts`.
- Produces:
  - pure functions `appendUser(messages, text, now): ChatMessage[]`, `appendPlaceholder(messages, now)`, `appendChunk(messages, chunk)`, `finishWithError(messages, line, now)` (removes an empty trailing placeholder, then appends an `isError` model line);
  - `createChatStore(initial: ChatMessage[])` with `get(): ChatMessage[]`, `set(update: (m: ChatMessage[]) => ChatMessage[]): void`, `subscribe(listener: () => void): () => void`;
  - `ChatSessionProvider` (one store per provider, initial greeting message identical to today's) and `useChatMessages(): [ChatMessage[], (update) => void]` via `useSyncExternalStore`.

- [ ] **Step 1: Write the failing tests:**
  - `appendChunk` adds to the last model message's text and never to a user message;
  - `finishWithError` on an empty trailing placeholder replaces it; on a placeholder with partial text keeps the text and appends the error line;
  - store: set messages, unsubscribe the only listener, subscribe again → `get()` still returns them; a new store starts with only the greeting;
  - streaming then abort: append placeholder, two chunks, stop → last message text equals the two chunks joined.

- [ ] **Step 2: Run** `bun test apps/web/services/chat-session.test.ts` — expect FAIL.

- [ ] **Step 3: Implement**; `TerminalChat` replaces its `messages` state with `useChatMessages()` and the pure functions; `input`, `isLoading` and the abort controller stay local; unmount still aborts. The greeting text and all markup stay the same.

- [ ] **Step 4: Run** `bun test apps/web && bun run typecheck && bun run build` — expect PASS.

- [ ] **Step 5: Commit** `feat: keep the chat conversation across navigation`.

---

### Task 6: Admin chunk check, docs and final verification

**Files:**
- Modify: `apps/web/tests/no-client-secrets.test.ts` (or a new `apps/web/tests/chunks.test.ts` reusing its build), `AGENTS.md`, `MEMORY.md`, `docs/constitution.md`

- [ ] **Step 1: Write the failing test** (it may pass already if Task 1's code-splitting works — then record that): after the existing temp-dir `vite build`, read `index.html`, find the entry `<script type="module" src>` file; assert it does not contain `RESTRICTED_AREA`, and that some other `.js` file in the output does.
- [ ] **Step 2: Run** `bun test apps/web/tests` — expect PASS once code-splitting is in effect.
- [ ] **Step 3: Docs** per the spec's Documentation section: `AGENTS.md` layout/stack (routes, generated route tree committed and never hand-edited, no `Section`/`App.tsx`, TanStack Router and Query, queries in `services/queries.ts`), `MEMORY.md` (spec 003 status; ≤ ~50 lines), constitution principle 1 web stack line.
- [ ] **Step 4: Verify** `bun install --frozen-lockfile && bun test && bun run typecheck && bun run build` and `git grep -n -E "Section\.|enum Section|from '\./App'|loadWithStatus" -- apps` prints nothing.
- [ ] **Step 5: Manual check** (owner, `bun run dev`): the spec's manual checklist; skip and say so if not possible.
- [ ] **Step 6: Commit** `docs: document TanStack routing and data layer`.
