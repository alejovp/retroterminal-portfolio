# Spec 004 — React component structure and component tests

- Status: implemented, in review (PR #6)
- Date: 2026-11-12
- Branch: `refactor/component-folders`
- Depends on: spec 003 (TanStack Router and Query)

## Goal

Every web component lives in its own folder as a named export, with pages apart from the
other components and those grouped by domain, with a React
Testing Library test next to it. Tests run per workspace, so the web tests get a browser DOM
while the API and shared tests keep running on plain Bun. The UI, routes, data flow and API
stay as they are.

## Problem today

- `components/` mixes flat files (`Home.tsx`, `Projects.tsx`, `TerminalChat.tsx`) with a few
  subfolders (`admin/`, `chat/`, `shared/`), and some files hold several components
  (`ContentEditor.tsx` holds three, `ThreeScene.tsx` two).
- Components use default exports, so names can drift between files and imports.
- Non-UI helpers (`admin/tags.ts`, `admin/error-line.ts`) live under `components/`, and
  `services/admin-cache.ts` imports from `components/`.
- Components have no tests; only pure service functions are tested.

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Files | One component per file, named export, file name equal to the component name | Predictable imports and search |
| Folders | Each component in a folder of the same name, next to its test: `Navigation/Navigation.tsx` + `Navigation.test.tsx` | Component and test move together |
| Groups | `src/pages/` for the components the routes render; `src/components/` grouped into `content/`, `chat/`, `admin/` (following the API domains) and `shared/` | Pages stand apart from reusable components; clear ownership |
| Pages | The components the routes render; titles and the chat health check stay in `routes/*.tsx` | Route files keep route concerns |
| Helpers | Non-UI helpers go to `services/` | Constitution principle 3: logic apart from the UI |
| Shared types | A group's shared types go in its `types.ts` (e.g. `admin/types.ts`) | Matches `src/types.ts` |
| Test library | React Testing Library with user-event and jest-dom, on happy-dom | Tests what the user sees; Bun's documented DOM setup |
| Test helpers | One `tests/test-utils.tsx` that re-exports Testing Library with a custom `render` | Testing Library's recommended setup |
| Test runs | Per workspace: `bun test` inside each workspace, `bun run test` at the root runs them all | Only the web tests get a DOM |

## Component layout (`apps/web/src/pages/` and `apps/web/src/components/`)

| Group | Component | Source |
| --- | --- | --- |
| `pages/` (in `src/`) | `Home`, `About`, `Projects`, `Admin` | Moved from the flat files |
| | `Chat` | New thin page that renders `TerminalChat` (like `Admin` renders `AdminGate`) |
| `content/` | `ProjectCard` | Extracted from the card markup in `Projects` |
| `chat/` | `TerminalChat`, `ChatSessionProvider` | Moved; the provider keeps its `useChatMessages` hook |
| | `ChatMessage` | Extracted from the message bubble in `TerminalChat` |
| `admin/` | `AdminGate`, `PasswordLogin`, `ErrorBox`, `ContentEditor` | Moved |
| | `ProjectsManager`, `AboutManager` | Split out of `ContentEditor.tsx`; their shared `Guard` and `ManagerProps` types go in `admin/types.ts` |
| `shared/` | `MonitorChassis`, `Navigation`, `NotFound`, `ArchiveStatus`, `ThreeScene` | Moved; `MonitorChasis` is renamed to `MonitorChassis` |
| | `CurvedGrid` | Split out of `ThreeScene.tsx` |

- Imports use the `@/` alias (`@/components/shared/Navigation/Navigation`, `@/pages/Home/Home`).
- Route files import the named page components; `routeTree.gen.ts` is unchanged.
- `admin/tags.ts`, `admin/error-line.ts` and their tests move to `services/`.
- Files move with `git mv`, so plain moves keep their history. Files whose content changed a
  lot (the `ContentEditor` and `ThreeScene` splits, and `Projects` and `Admin`) show in git as
  new files, and their history stays on the original path. Markup, classes and copy stay the
  same.

## Accessibility fix

The `ProjectsManager` and `AboutManager` form labels get `htmlFor` pointing at their input's
`id` (`project-title`, `project-year`, `project-order`, `project-description`, `project-tags`,
`project-link`, `about-bio`, `about-skills`), so screen readers and tests can find each field
by its label.

## Testing

### Running tests

- Each workspace (`apps/api`, `apps/web`, `packages/shared`) has `"test": "bun test"`.
- The root `"test": "bun --filter '*' test"` runs them all and fails if any workspace fails.
- One workspace: `cd apps/api && bun test` or `bun --filter @portfolio/api test`.
- Bun reads only the `bunfig.toml` of the folder it runs in:
  - `apps/web/bunfig.toml` preloads `tests/happy-dom.ts` (registers happy-dom) and then
    `tests/testing-library.ts` (jest-dom matchers, plus `cleanup()` and `mock.restore()` after
    each test). They are two files because Testing Library and React DOM must load after the
    DOM exists.
  - The API and shared workspaces have no test preload, so they keep Bun's native `fetch`,
    `Request` and `Response` (happy-dom replaces them, which breaks the API tests).
  - The root `bunfig.toml` preloads `scripts/root-test-guard.ts`, which refuses a plain
    `bun test` at the root and names the commands above.

### Test utils (`apps/web/tests/test-utils.tsx`)

- Re-exports everything from `@testing-library/react` and overrides `render`.
- `render(ui, { queryClient?, route?, ...renderOptions })`:
  - wraps `ui` in `QueryClientProvider` (a test client with no retries and `staleTime`
    Infinity) and `ChatSessionProvider`;
  - with `route`, renders `ui` inside a memory router whose routes are the app's paths, for
    components that use `Link`;
  - returns Testing Library's result plus `user` (`userEvent.setup()`) and `queryClient`.
- Also exports `createTestQueryClient()`, `stubFetch(handler)` (spies on `fetch` and returns
  the recorded calls) and `jsonResponse(body, status)`.
- Tests import it as `@tests/test-utils` (a path alias in `apps/web/tsconfig.json`), query
  with `screen` and interact through the returned `user`.
- The Testing Library preload replaces `fetch` before each test with a spy that throws
  `Unstubbed fetch: <url>`, so a test that forgets `stubFetch` never reaches the network.

### Coverage

| Component | Checks |
| --- | --- |
| `Home` | Loading lines right after the health check; ready lines when it answered earlier; links to `/projects` and `/chat` |
| `About`, `Projects` | Content from the cache; `NO_RECORDS_FOUND.`; offline state on a failed request |
| `Admin` | Login screen without a session |
| `Chat` | Terminal chat with the greeting |
| `ProjectCard` | Title, description, tags and short id; source link or disabled line |
| `TerminalChat` | Streams a reply and sends the right request; rate-limit and invalid-input lines; blank input not sent |
| `ChatMessage` | `USER` and `SYS_99` labels |
| `ChatSessionProvider` | Children share one conversation; the hook throws outside the provider |
| `AdminGate` | Login without a session; panel and `LOGOUT` with one; logout returns to login; offline state |
| `PasswordLogin` | Empty password disabled; success marks the session; `ACCESS_DENIED.` and `LOGIN_DISABLED.` |
| `ContentEditor` | Projects tab first; switching to the bio tab; rejected write shows the error line |
| `ProjectsManager` | Lists projects; edit fills the form; cancel; create sends the right body; delete after confirmation |
| `AboutManager` | Fields filled from the cache; empty when there is no content; save sends the right body |
| `ErrorBox`, `ArchiveStatus`, `Navigation`, `NotFound` | Message; waking and offline with retry; links and active section; 404 line and title |

`ThreeScene` and `CurvedGrid` need WebGL, which happy-dom can't run, and `MonitorChassis` is
covered by the existing page-load check, so these three have no component test.

## Dependencies

All web dev dependencies, pinned exactly. This spec is the principle 1 approval for them, and
principle 1 of the constitution lists them.

| Package | Why |
| --- | --- |
| `@testing-library/react` | Render components and query them like a user |
| `@testing-library/dom` | Peer dependency of the React package |
| `@testing-library/user-event` | Realistic clicks and typing |
| `@testing-library/jest-dom` | DOM matchers such as `toBeInTheDocument` |
| `@happy-dom/global-registrator` | Browser DOM for `bun test` |

## Documentation

- `AGENTS.md`: component conventions and groups, test helpers, the test commands.
- `MEMORY.md`: component structure and why tests run per workspace.
- `README.md`: the test command.
- `docs/constitution.md`: principle 1 ("Controlled stack") lists the approved test-only packages;
  principle 3 covers `pages/`; principle 4 uses `bun run test` and points to principle 1.

## Acceptance criteria

1. Every page is a named export in `pages/<Name>/<Name>.tsx` and every other component in
   `components/<group>/<Name>/<Name>.tsx`, one component per file, and no default exports remain.
2. Every component except `ThreeScene`, `CurvedGrid` and `MonitorChassis` has a
   `<Name>.test.tsx` next to it (18 of 21 components, 51 tests).
3. `services/` no longer imports from `components/`.
4. The site looks and behaves as before.
5. `bun run test` passes (280 tests), and a failing test in any workspace makes it fail.
6. A plain `bun test` at the root exits with the guard message.
7. `bun run typecheck`, `bun run lint`, `bun run format:check` and `bun run build` pass.

## Out of scope

- Visual or copy changes.
- Browser end-to-end tests (Playwright).
- Tests for the WebGL scene.
- Changes to routes, queries or the API.
