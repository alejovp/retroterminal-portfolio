# Spec 003 — TanStack Router and Query

- Status: draft, awaiting review
- Date: 2026-11-10
- Branch: `feat/portfolio-chatbot` (spec on `docs/spec-003-tanstack`)
- Depends on: spec 002 (content API, password admin)

## Goal

Every section of the site gets its own URL, so links, refresh and the browser's Back and
Forward buttons work, and content data is cached and shared between the public pages and the
Admin panel. The CRT look, the 3D scene, the chat behaviour and the API stay as they are.

## Problem today

- `App.tsx` switches sections with a `Section` enum in React state. Refreshing always returns to
  Home, a link cannot point to Projects, and Back leaves the site.
- Projects, About and the Admin editor each load their own data (`loadWithStatus`, manual
  reloads after saving), so switching tabs calls the API again and public pages don't see admin
  edits until they reload.
- Leaving `EXEC.AI` unmounts the chat and loses the conversation.

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Router | TanStack Router, file-based routes with `@tanstack/router-plugin` | Typed links, layouts, automatic route code-splitting; TanStack's recommended setup |
| URLs | `/`, `/projects`, `/about`, `/chat`, `/admin`; unknown paths show a not-found screen | Clean, shareable paths; Cloudflare Pages serves `index.html` for unknown paths when there is no `404.html` |
| Layout | The root route renders the monitor shell with `<Outlet />` | Shell and 3D scene never remount while navigating |
| Data | TanStack Query for projects, About and the admin session | Shared cache, retries during cold starts, cache updates after admin writes |
| Prefetching | None in route loaders | A sleeping API would block navigation |
| Chat | Conversation kept in a provider above the routes for the visit; nothing stored in the browser | Survives navigation without storing visitor messages |
| Devtools | None | Not needed |

## Routing

### Plugin

`apps/web/vite.config.ts` adds `tanstackRouter` from `@tanstack/router-plugin/vite` before the
React plugin, with:

```ts
tanstackRouter({
  target: 'react',
  routesDirectory: './routes',
  generatedRouteTree: './routeTree.gen.ts',
  autoCodeSplitting: true,
})
```

`apps/web/routeTree.gen.ts` is generated and committed; it is never edited by hand.

### Route files (`apps/web/routes/`)

| File | URL | Renders | Tab title |
| --- | --- | --- | --- |
| `__root.tsx` | layout | Monitor shell from today's `App.tsx` (chassis, glass effects, `ThreeScene`, header, `Navigation`) with `<Outlet />` in `<main>`; `ChatSessionProvider`; wakes the API once on mount; `notFoundComponent` | — |
| `index.tsx` | `/` | `Home` | `SYS.ROOT // AVP-2026` |
| `projects.tsx` | `/projects` | `Projects` | `DIR.PROJ // AVP-2026` |
| `about.tsx` | `/about` | `About` | `READ.ME // AVP-2026` |
| `chat.tsx` | `/chat` | `TerminalChat` | `EXEC.AI // AVP-2026` |
| `admin.tsx` | `/admin` | `Admin` | `SYS.CONFIG // AVP-2026` |

The not-found component renders, in the existing terminal style, `ERR: 404 // PATH_NOT_FOUND`
and a link `> RETURN_TO_ROOT` to `/`. The tab title of not-found and of the initial page load
before a route sets one is `AVP-2026`.

Tab titles are set from each route (for example with a small `useTitle(title)` hook in the
route component).

### Wiring

- `apps/web/index.tsx` creates the router from the generated tree, registers the router type (`declare module '@tanstack/react-router'`), and
  renders `<QueryClientProvider>` around `<RouterProvider>`.
- `App.tsx` and the `Section` enum in `types.ts` are removed.
- `Navigation` renders `<Link>` elements with the same labels (`[SYS.ROOT]`, `[DIR.PROJ]`,
  `[READ.ME]`, `[EXEC.AI]`, `[SYS.CONFIG]`) and styles; the active style comes from the router's
  active state (exact match for `/`).
- `Home`'s two buttons become `<Link to="/projects">` and `<Link to="/chat">` with the same
  styles; its `onNavigate` prop is removed.

### Chat across navigation

- `components/chat/ChatSessionProvider.tsx` holds the chat messages for the visit and exposes
  them through a hook; the message logic (append, append chunk to the last reply, replace an
  empty placeholder with an error line) lives in a pure module `services/chat-session.ts`.
- `TerminalChat` reads and writes messages through the provider instead of local state; its
  loading state and abort controller stay local, so leaving `/chat` still aborts an in-flight
  reply and keeps the text received so far.
- A page refresh starts a new conversation; nothing is written to `localStorage`,
  `sessionStorage` or the API beyond the existing chat requests.

## Data with TanStack Query

### Client

One `QueryClient` created in `index.tsx` with defaults:

- `staleTime`: 5 minutes.
- `refetchOnWindowFocus`: `false`.
- `retry`: up to 2 retries only when the error is `ApiError('UPSTREAM_ERROR')` (which includes
  network failures); never for other codes.
- `retryDelay`: exponential, starting at 1 second, capped at 10 seconds.

### Queries (`apps/web/services/queries.ts`)

| Key | Query function | Notes |
| --- | --- | --- |
| `['projects']` | `getProjects()` | Shared by `/projects` and the Admin editor |
| `['about']` | `getAbout()`, with `ApiError('NOT_FOUND')` mapped to `null` | Shared by `/about` and the Admin editor |
| `['admin', 'session']` | `getSession()` | `{ authenticated: boolean }` |

Each of the three query functions passes `AbortSignal.any([signal, AbortSignal.timeout(90_000)])`
to the client, so a request hanging for 90 seconds fails (the Admin gate's session check shows
the same waking-up and offline states as the public pages). `content.ts` and `admin.ts` gain an
optional `signal` parameter where they lack one; their behaviour is otherwise unchanged.

### Archive status

`services/load-state.ts` and its tests are deleted. A pure function in
`services/archive-status.ts` decides what to show:

```ts
archiveStatus(input: {
  isPending: boolean;
  isError: boolean;
  isEmpty: boolean;
  pendingForMs: number;
}): 'none' | 'waking' | 'offline' | 'empty'
```

- `isError` → `'offline'`; pending for 800 ms or more → `'waking'`; pending less → `'none'`;
  settled and empty → `'empty'`; otherwise `'none'`.
- A `useArchiveStatus(query, isEmpty)` hook tracks how long the query has been pending and
  calls the function.
- `ArchiveStatus` renders `> WAKING UP ARCHIVE SERVICE...`, `ERR: ARCHIVE_OFFLINE.` with a
  `RETRY` button (calls `refetch()`), or `NO_RECORDS_FOUND.`; copy and styles unchanged.

### Admin mutations

- Login success sets `['admin', 'session']` to `{ authenticated: true }`; logout success sets it
  to `{ authenticated: false }`.
- Create, update and delete project invalidate `['projects']`.
- Save About writes the response into `['about']`.
- Any mutation or query failing with `ApiError('UNAUTHORIZED')` sets `['admin', 'session']` to
  `{ authenticated: false }`, which shows the login screen; other errors show the existing
  `ERR: <CODE>` lines.
- The editor's manual reload after saving is removed; the editor reads `['projects']` and
  `['about']` with `useQuery`.

## Dependencies

All pinned exactly. This spec is the principle 1 approval for them.

| Package | Workspace | Why |
| --- | --- | --- |
| `@tanstack/react-router` | web | Routing, layouts, typed links |
| `@tanstack/router-plugin` | web (dev) | Route tree generation and route code-splitting |
| `@tanstack/react-query` | web | Caching, retries and mutations |

## Testing

All with `bun test`: no network, no keys, no DOM test harness.

| Area | Checks |
| --- | --- |
| Route tree | The generated tree contains exactly `/`, `/projects`, `/about`, `/chat`, `/admin` under the root route, and the root route has a not-found component; `App.tsx` and `Section` no longer exist |
| Query helpers | Retry predicate retries `UPSTREAM_ERROR` at most twice and never `NOT_FOUND`, `UNAUTHORIZED`, `INVALID_INPUT` or `RATE_LIMITED`; retry delay values; About query maps `NOT_FOUND` to `null`; a query function aborts after the timeout (injectable timeout in the test) |
| Archive status | `archiveStatus` for each combination: pending < 800 ms, pending ≥ 800 ms, error, settled empty, settled with data |
| Chat session | Pure message functions: append user message, append chunk to the last reply, error line replaces an empty placeholder and keeps partial text otherwise; messages persist when a consumer is removed and re-added to the same store |
| Admin cache updates | With fake clients and a real `QueryClient`: login and logout set the session; a project write invalidates `['projects']`; saving About writes `['about']`; an `UNAUTHORIZED` error sets the session to logged out |
| Build output | After `vite build`, the text `RESTRICTED_AREA` appears in a JavaScript chunk that is not the entry chunk referenced by `index.html`; existing no-secrets checks still pass |

Manual check: open each URL directly and refresh it; use Back and Forward; open an unknown path;
leave `/chat` mid-conversation and return; edit a project in `/admin`, then open `/projects` and
see the change without reloading; with the API stopped, open `/projects` and see the waking-up
then offline states and a working `RETRY` after starting the API.

## Documentation

- `AGENTS.md`: layout (`routes/`, `routeTree.gen.ts` generated and committed, no `Section`
  enum, `App.tsx` removed), stack (TanStack Router and Query), the note that route files define
  pages and the root route holds the shell.
- `MEMORY.md`: spec 003 status and roadmap.
- `docs/constitution.md` principle 1: add TanStack Router and Query to the web stack line.

## Acceptance criteria

1. `/`, `/projects`, `/about`, `/chat` and `/admin` each render their section; deep links,
   refresh, Back and Forward work.
2. Unknown paths show the not-found screen inside the shell.
3. The shell and 3D scene do not remount when navigating.
4. Public pages and the Admin editor share cached data; admin edits appear on the public pages
   without a reload; waking-up, offline and empty states behave as before.
5. The chat conversation survives navigation within a visit and is not stored anywhere.
6. The Admin panel is a separate chunk from the entry chunk.
7. `bun test`, `bun run typecheck` and `bun run build` pass from the repo root.
8. `AGENTS.md`, `MEMORY.md` and the constitution reflect the new setup.

## Out of scope

- Server-side rendering and TanStack Start.
- Prefetching in route loaders.
- Router or Query devtools.
- Changes to the API or the chat request format.
- Admin sub-routes (for example `/admin/projects`).
