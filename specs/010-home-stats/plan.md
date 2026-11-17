# Home System Statistics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Home's `SELECTED_WORK` section with `SYSTEM_STATISTICS`, a pinned tmux-like window whose CHAT and CODE · BUILD cards show live chat, GitHub and build numbers.

**Architecture:** The API records one row per finished chat reply (`chat_events`), reads GitHub's public REST API through an injected provider, and serves one cached `GET /api/stats` validated by a shared zod schema. The web bakes build facts into the bundle, fetches the stats through the typed Hono client and a TanStack query, and renders them in a new shared `TerminalWindow` component; Home's scroll CSS pins it and animates the numbers.

**Tech Stack:** Bun workspaces, Hono, Drizzle + Postgres (PGlite in tests), zod 4, React 19, TanStack Query, Vite 6, CSS scroll-driven animations, Storybook 10.

**Spec:** `specs/010-home-stats/spec.md`. The uncommitted prototype on this branch (`apps/web/src/pages/Home/StatsSection.tsx`, `stats-section.css`, the `Home.tsx` swap) is the visual reference; Task 9 replaces it.

## Global Constraints

- Bun only; no new runtime dependencies (constitution 1). The GitHub REST API becomes an approved service in Task 4.
- No code comments; no inline `style` props (not even CSS variables) and no `!important`; plain `if` instead of `??=`, `||=`, nested ternaries or conditional spreads; descriptive names; one empty line between code blocks.
- Components never call `fetch` (constitution 3): data access lives in `apps/web/src/services/` and `apps/api`.
- `chat_events` stores no message text, no IP, no session.
- Secrets (`GITHUB_TOKEN`) live only in the API env, `render.yaml` with `sync: false`, never logged or sent to the web.
- Every motion rule sits inside `@supports (animation-timeline: view())` and `@media (prefers-reduced-motion: no-preference)` and starts with `:root:not([data-scroll-effects="off"]) `.
- Heading `SYSTEM_STATISTICS` uses the same classes as other Home headings: `font-terminal text-3xl md:text-6xl text-[#ffb000]`.
- Green "all good" `#4ade80`; failing values use the danger red of the UI kit (`text-red-500`, `#ef4444`).
- Commit after each task with a Conventional Commit message (`feat(api): …`, `feat(web): …`, `feat(shared): …`, `docs: …`) ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never commit to `main`.
- Before finishing: `bun run test`, `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run build` all pass.

## Review Focus

1. GitHub answers with a non-JSON body, a 403 rate-limit JSON or a 5xx: the stats endpoint still answers 200 with the last good `code` (or `code: null`), never 500, and does not call GitHub again for 60 s. Test in Task 5.
2. UTC day boundaries: a reply at 23:59:59 UTC and one at 00:00:01 UTC land in different `days` entries, regardless of the database session time zone. Test in Task 2.
3. Short-number rounding edges: `999_950` shows `1.0M`, not `1000.0K`; `999` shows `999`; `1_000` shows `1.0K`. Test in Task 7.
4. Clock skew: a `lastQuestionAt` or `lastCommitAt` slightly in the visitor's future shows `just now`, never a negative age. Test in Task 7.
5. Rows without numbers: replies with no `thinkingMs` or no usage are counted as questions, skipped for the thinking average and add 0 tokens; all rows lacking thinking gives `averageThinkingMs: null` (`—`). Test in Task 2.

---

### Task 1: Shared stats schema

**Files:**

- Create: `packages/shared/src/stats.ts`, `packages/shared/src/stats.test.ts`
- Modify: `packages/shared/package.json` (exports `"./stats": "./src/stats.ts"`)

**Interfaces:**

- Produces (from `@portfolio/shared/stats`):
  - `STATS_ACTIVITY_DAYS = 14`
  - `ciStatusSchema = z.enum(['passing', 'failing', 'unknown'])`, `type CiStatus`
  - `statsDaySchema`: `{ day: string (YYYY-MM-DD), questions: int ≥ 0, averageThinkingMs: number ≥ 0 | null, outputTokens: int ≥ 0 }`, `type StatsDay`
  - `chatStatsSchema`: `{ questionsAnswered: int ≥ 0, averageThinkingMs: number | null, tokensServed: int ≥ 0, lastQuestionAt: ISO datetime string | null, days: StatsDay[] (length 14, oldest first, today last) }`, `type ChatStats`
  - `codeStatsSchema`: `{ commits: int ≥ 0, lastCommitAt: ISO datetime string | null, ciStatus: CiStatus }`, `type CodeStats`
  - `statsResponseSchema`: `{ chat: ChatStats, code: CodeStats | null }`, `type StatsResponse`

- [ ] **Step 1: Write the failing tests** in `stats.test.ts`: `accepts a full response`, `accepts code: null`, `rejects days that are not 14 long`, `rejects a negative question count`, `rejects an unknown ci status`.
- [ ] **Step 2: Run** `cd packages/shared && bun test src/stats.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the schemas above in `stats.ts` (`z.iso.datetime()` for timestamps, `.length(STATS_ACTIVITY_DAYS)` for `days`) and add the export map entry.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `bun run typecheck`.
- [ ] **Step 5: Commit** `feat(shared): add the stats response schema`.

### Task 2: `chat_events` table and repository

**Files:**

- Modify: `apps/api/src/db/schema.ts`
- Create: `apps/api/drizzle/0003_*.sql` + meta (via `cd apps/api && bunx drizzle-kit generate`)
- Create: `apps/api/src/modules/stats/chat-events.repository.ts`, `chat-events.repository.test.ts`

**Interfaces:**

- Consumes: `ChatStats`, `STATS_ACTIVITY_DAYS` (Task 1); `ChatReplyDetails` from `@portfolio/shared/chat-stream`; `Db` from `db/client`.
- Produces:
  - table `chatEvents` (`chat_events`): `id uuid pk defaultRandom`, `createdAt timestamptz not null defaultNow`, `thinkingMs integer`, `inputTokens integer`, `outputTokens integer`, `reasoningTokens integer`, `finishReason text not null`; index on `created_at`.
  - `type ChatEventsRepository = { record(details: ChatReplyDetails): Promise<void>; summarize(now: Date): Promise<ChatStats> }`
  - `createChatEventsRepository(db: Db): ChatEventsRepository`

- [ ] **Step 1: Write the failing tests** (PGlite via `createTestDb`):
  - `summarizes an empty table as zeros` → `questionsAnswered 0`, `averageThinkingMs null`, `tokensServed 0`, `lastQuestionAt null`, 14 days all `questions 0`, last `day` equals `now`'s UTC date.
  - `records a reply and counts it` → after `record({ finishReason: 'stop', model: 'm', thinkingMs: 1200, usage: { inputTokens: 9000, outputTokens: 300 } })`: `questionsAnswered 1`, `averageThinkingMs 1200`, `tokensServed 300` (output only).
  - `counts replies without thinking or usage but skips them in the average` (Review Focus 5): two rows, one with `thinkingMs 1000`, one with neither → `questionsAnswered 2`, `averageThinkingMs 1000`, `tokensServed` from the one with usage only; a table where no row has thinking → `averageThinkingMs null`.
  - `splits days at UTC midnight` (Review Focus 2): insert rows directly with `createdAt` `2026-11-15T23:59:59Z` and `2026-11-16T00:00:01Z`, run `SET TIME ZONE 'America/New_York'` first, `summarize(new Date('2026-11-16T12:00:00Z'))` → day `2026-11-15` has 1, day `2026-11-16` has 1.
  - `ignores rows older than 14 days in days but counts them in totals`.
- [ ] **Step 2: Run** `cd apps/api && bun test src/modules/stats/chat-events.repository.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Add the table to `schema.ts`, run `bunx drizzle-kit generate` in `apps/api`, write the repository: `record` maps `details.usage` fields and `thinkingMs` (undefined → null); `summarize` runs one totals query (`count(*)`, `avg(thinking_ms)`, `coalesce(sum(output_tokens), 0)`, `max(created_at)`) and one per-day query grouped by `(created_at at time zone 'UTC')::date` for the 14 days ending at `now`'s UTC date, zero-filled in TypeScript. Convert `avg`/`sum` strings to numbers; `lastQuestionAt` to ISO.
- [ ] **Step 4: Run** the test file, then `bun test` in `apps/api` (schema tests still pass). Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): add the chat_events table and its repository`.

### Task 3: Record a chat event when a reply finishes

**Files:**

- Modify: `apps/api/src/modules/chat/chat.routes.ts`, `chat.routes.test.ts`, `apps/api/src/app.ts`, `apps/api/src/index.ts`, `apps/api/src/test/setup-app.ts`

**Interfaces:**

- Consumes: `ChatEventsRepository`, `createChatEventsRepository` (Task 2).
- Produces:
  - `ChatRoutesDeps.recordChatEvent: (details: ChatReplyDetails) => void`
  - `AppDeps.chatEvents: ChatEventsRepository`
  - `setupApp` returns `chatEvents` and accepts `wrapChatEvents?: (repository: ChatEventsRepository) => ChatEventsRepository`

- [ ] **Step 1: Write the failing tests** in `chat.routes.test.ts`:
  - `records one chat event when the done event is sent` → after reading the whole stream, `chatEvents.summarize(now)` gives `questionsAnswered 1`.
  - `records an empty reply that reached done` (provider yields only a finish part).
  - `does not record a reply the client cancelled` and `does not record a reply that failed upstream` (provider throws after one text part).
  - `still streams the reply when recording fails` → `wrapChatEvents` returning a `record` that rejects; response completes with the `done` event and a log entry is written.
- [ ] **Step 2: Run** `cd apps/api && bun test src/modules/chat/chat.routes.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** In `chat.routes.ts`, `onFinish` becomes a named `finishReply(outcome)` that calls `logReply(outcome)` and, when `outcome.details` exists, `recordChatEvent(outcome.details)`. In `app.ts`, build `recordChatEvent` as a named function that calls `deps.chatEvents.record(details)` and catches a rejection by logging `{ event: 'chat_event_failed' }` through `deps.log` (no details in the log). Wire `createChatEventsRepository(db)` in `index.ts` and `setup-app.ts`.
- [ ] **Step 4: Run** `bun test` in `apps/api`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): record a chat event for every finished reply`.

### Task 4: GitHub provider

**Files:**

- Create: `apps/api/src/modules/stats/github-provider.ts`, `github-provider.test.ts`
- Modify: `docs/constitution.md` (principle 1: "Spec 010 approves the GitHub REST API (repository commits and CI status, read-only token).")

**Interfaces:**

- Consumes: `CodeStats`, `CiStatus` (Task 1).
- Produces:
  - `type GithubProvider = { fetchCodeStats(signal?: AbortSignal): Promise<CodeStats> }` (throws on any failure)
  - `createGithubProvider(options: { repository: string; token?: string; fetch?: typeof fetch; timeoutMs?: number }): GithubProvider` (default timeout 5000)
  - `commitCountFromLinkHeader(link: string | null, itemsOnPage: number): number`
  - `ciStatusFromConclusions(conclusions: (string | null)[]): CiStatus`

- [ ] **Step 1: Write the failing tests** (stubbed `fetch`, no network):
  - `reads the commit count from the last page link` → `link: <…&page=312>; rel="last"` → `312`; `no link header means one page` → `itemsOnPage` (0 or 1).
  - `takes the CI status from the newest run with a verdict` → `['cancelled', 'skipped', 'success', 'failure']` → `passing`; `['cancelled', 'timed_out']` → `failing`; `['failure']` → `failing`; `['cancelled', 'neutral', null]` → `unknown`; `[]` → `unknown`.
  - `requests commits on main and the last 10 completed ci.yml runs` → URLs `https://api.github.com/repos/alejovp/retroterminal-portfolio/commits?sha=main&per_page=1` and `…/actions/workflows/ci.yml/runs?branch=main&status=completed&per_page=10`; headers `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, `User-Agent: retroterminal-portfolio-api`.
  - `sends the token only when one is configured` (`Authorization: Bearer <token>`).
  - `throws when GitHub answers 403 or a non-JSON body`.
  - `returns lastCommitAt from the first commit's committer date` and `null` when the repository has no commits.
- [ ] **Step 2: Run** `cd apps/api && bun test src/modules/stats/github-provider.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with the two requests in parallel and `AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])`; map runs' `conclusion` in API order (newest first) with `ciStatusFromConclusions`. Update the constitution line.
- [ ] **Step 4: Run** the test file. Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): read commits and CI status from GitHub`.

### Task 5: Stats service, route and configuration

**Files:**

- Create: `apps/api/src/modules/stats/stats.service.ts`, `stats.service.test.ts`, `stats.routes.ts`, `stats.routes.test.ts`
- Modify: `apps/api/src/app.ts`, `apps/api/src/index.ts`, `apps/api/src/test/setup-app.ts`, `apps/api/src/config/env.ts`, `env.test.ts`, `apps/api/.env.example`, `render.yaml`, `apps/api/AGENTS.md`, root `AGENTS.md` (secrets list gains `GITHUB_TOKEN`), `README.md` (Deploy: optional `GITHUB_TOKEN`, fine-grained, public repositories read-only)

**Interfaces:**

- Consumes: Tasks 1–4.
- Produces:
  - `type StatsService = { getStats(): Promise<StatsResponse> }`
  - `createStatsService(deps: { chatEvents: ChatEventsRepository; github: GithubProvider; now: () => number; onGithubFailure?: () => void }): StatsService`
  - `createStatsRoutes(statsService: StatsService, options: { log?: RequestLog; now?: () => number }): Hono` with `GET /stats`
  - `ApiEnv.githubRepository: string` (env `GITHUB_REPOSITORY`, `owner/name` pattern `^[\w.-]+/[\w.-]+$`, default `alejovp/retroterminal-portfolio`), `ApiEnv.githubToken?: string` (env `GITHUB_TOKEN`)
  - `AppDeps.github: GithubProvider`; `setupApp` accepts `github?: GithubProvider` (default stub returning `{ commits: 3, lastCommitAt: '2026-11-16T10:00:00.000Z', ciStatus: 'passing' }`)

- [ ] **Step 1: Write the failing tests** (`stats.service.test.ts`, injected clock and fake providers):
  - `caches chat stats for 60 s` (second call within 60 000 ms does not call `summarize`; after it does).
  - `caches GitHub for 10 minutes` (600 000 ms).
  - `serves the last good GitHub stats when GitHub fails` and `serves code: null when GitHub fails with nothing cached` (Review Focus 1).
  - `waits 60 s before asking GitHub again after a failure`.
  - `shares one GitHub request between concurrent calls`.
  - `stats.routes.test.ts`: `GET /api/stats answers the shared schema with Cache-Control public, max-age=60`; `answers 200 with code: null when GitHub throws`.
  - `env.test.ts`: defaults `githubRepository`, rejects `GITHUB_REPOSITORY=not a repo`, keeps `githubToken` undefined when empty.
- [ ] **Step 2: Run** `cd apps/api && bun test src/modules/stats src/config`. Expected: FAIL.
- [ ] **Step 3: Implement.** The service passes `new Date(now())` to `summarize`. Mount `.route('/api', createStatsRoutes(statsService, { log, now }))` in `app.ts` next to the content routes (request logger, no rate limit). Wire `createGithubProvider({ repository: env.githubRepository, token: env.githubToken })` in `index.ts`. Add `GITHUB_REPOSITORY` and `GITHUB_TOKEN` (`sync: false`) to `render.yaml`, both to `.env.example` (token empty, with a comment line like the existing hash comment). Document the module in `apps/api/AGENTS.md` (layout, routes list, data section).
- [ ] **Step 4: Run** `bun test` and `bun run typecheck` at the root. Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): serve cached system statistics at /api/stats`.

### Task 6: Build facts in the web bundle

**Files:**

- Create: `apps/web/build/count-tests.ts`, `apps/web/build/count-tests.test.ts`, `apps/web/src/services/build-info.ts`, `build-info.test.ts`
- Modify: `apps/web/vite.config.ts`, `apps/web/tsconfig.json` only if `build/` is not already included

**Interfaces:**

- Produces:
  - `countTests(rootDirectory: string): number | null` — counts `test(` and `it(` calls (also `.each(...)(`, `.only(`, `.skip(` forms count once) in `*.test.ts` / `*.test.tsx` under `apps/` and `packages/`, skipping `node_modules`; `null` when no test file is found
  - Vite `define` for `import.meta.env.VITE_BUILD_COMMIT` (`CF_PAGES_COMMIT_SHA` first 7 chars, else `git rev-parse --short HEAD`, else `dev`), `import.meta.env.VITE_BUILD_DATE` (`YYYY-MM-DD`, UTC), `import.meta.env.VITE_TEST_COUNT` (`String(count)` or `''`)
  - `type BuildInfo = { commit: string; builtOn: string | null; testCount: number | null }`
  - `readBuildInfo(env: Record<string, unknown>): BuildInfo`; `export const buildInfo = readBuildInfo(import.meta.env)`

- [ ] **Step 1: Write the failing tests.** `count-tests.test.ts` builds a temp tree (`mkdtempSync`) with `apps/x/a.test.ts` holding `test('a', …)`, `it('b', …)`, `test.each([1, 2])('c', …)` and a `node_modules/y.test.ts` → `3`; an empty tree → `null`. `build-info.test.ts`: full env → values; empty env → `{ commit: 'dev', builtOn: null, testCount: null }`; `VITE_TEST_COUNT: 'abc'` → `testCount null`.
- [ ] **Step 2: Run** `cd apps/web && bun test build services/build-info`. Expected: FAIL.
- [ ] **Step 3: Implement** with `node:fs` (`readdirSync` with `recursive: true`) and `node:child_process` `execSync` wrapped in `try`. The repo root is `path.resolve(__dirname, '../..')`.
- [ ] **Step 4: Run** the tests and `bun run build`; check `grep -o "VITE_BUILD_COMMIT" apps/web/dist -r` finds nothing (values were inlined). Expected: PASS, empty grep.
- [ ] **Step 5: Commit** `feat(web): bake the build commit, date and test count into the bundle`.

### Task 7: Web stats client, query and formatting

**Files:**

- Create: `apps/web/src/services/stats.ts`, `stats.test.ts`, `apps/web/src/services/stats-format.ts`, `stats-format.test.ts`
- Modify: `apps/web/src/services/queries.ts` (+ its test if it lists keys)

**Interfaces:**

- Consumes: `statsResponseSchema`, `StatsResponse`, `StatsDay` (Task 1); `AppType` with `/api/stats` (Task 5).
- Produces:
  - `createStatsClient(options: { baseUrl: string; fetch?: typeof fetch }): { getStats(signal?: AbortSignal): Promise<StatsResponse> }` (typed `hc<AppType>`; schema failure → `ApiError('UPSTREAM_ERROR')`); `getStats(signal?)` on the default client
  - `queryKeys.stats = ['stats']`; `QueryDeps.getStats`; `statsQuery` with `staleTime: 60_000`
  - `formatCount(value: number): string` → `1,284`
  - `formatShortCount(value: number): string` → plain below 1,000 (`950`); `K`/`M` with one decimal while the scaled value is below 100 (`1.0K`, `12.5K`, `2.1M`) and none from 100 (`840K`); a value that would round to `1000K` moves up to `1.0M`
  - `formatSeconds(milliseconds: number | null): string` → `41.2s`, `—`
  - `formatRelativeTime(isoTime: string | null, now: number): string` → `just now` (< 60 s or in the future), `6 min ago`, `3 h ago`, `2 d ago`, `—`
  - `activityLevels(days: StatsDay[]): number[]` → 0–10 scaled to the busiest day (`round(10 × q / max)`, at least 1 for a non-zero day, all 0 when max is 0)
  - `todayVsAverageLevel(todayValue: number, dailyValues: number[]): number` → `clamp(round(5 × today / average), 0, 10)`, `0` when the average is 0
  - `wholeAndRest(milliseconds: number): { whole: number; rest: string }` → `41234` → `{ whole: 41, rest: '.2s' }` (for the count-up)

- [ ] **Step 1: Write the failing tests**, including Review Focus 3 (`formatShortCount(999)` `999`, `(1_000)` `1.0K`, `(99_949)` `99.9K`, `(100_000)` `100K`, `(999_950)` `1.0M`, `(2_100_000)` `2.1M`) and Review Focus 4 (`formatRelativeTime` of a time 30 s in the future → `just now`); `todayVsAverageLevel(6, [2,2,2])` → `10` clamp, `(2, [2,2,2])` → `5`, `(0, [0,0])` → `0`; `getStats` rejects a body that fails the schema with `UPSTREAM_ERROR`.
- [ ] **Step 2: Run** `cd apps/web && bun test src/services/stats`. Expected: FAIL.
- [ ] **Step 3: Implement** following `content.ts` (default client, `request`, `parse`) and `createQueries`.
- [ ] **Step 4: Run** `bun test` in `apps/web`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): fetch and format the system statistics`.

### Task 8: Shared `TerminalWindow` component and story

> Built as planned, then reworked after review into the `TabPanel` component (`components/shared/TabPanel/`, `navigation` prop); see the spec.

**Files:**

- Create: `apps/web/src/components/shared/TerminalWindow/TerminalWindow.tsx`, `TerminalWindow.test.tsx`, `TerminalWindow.stories.tsx`, `terminal-window.css`

**Interfaces:**

- Produces:
  - `type TerminalWindowCard = { id: string; title: string; tab: string; content: React.ReactNode }`
  - `TerminalWindow: React.FC<{ cards: TerminalWindowCard[]; activeIndex?: number; statusRight?: React.ReactNode; className?: string }>`
  - DOM contract the Home CSS animates: `.terminal-window` > `.terminal-window-viewport` > `.terminal-window-track` > `.terminal-window-card[data-card-index]` (with `.terminal-window-card-title`); `.terminal-window-statusbar` > `.terminal-window-tab[data-tab-index][data-active]` and `.terminal-window-status-right`

- [ ] **Step 1: Write the failing tests:** renders every card title and content; renders tabs as `[0] chat`, `[1] code·build`; marks only `activeIndex` (default 0) with `data-active="true"`; renders `statusRight`; renders no `style` attribute.
- [ ] **Step 2: Run** `cd apps/web && bun test src/components/shared/TerminalWindow`. Expected: FAIL.
- [ ] **Step 3: Implement.** Port the static look from the prototype's `stats-section.css` (session border and background, card title label, status bar, inverted active tab via `[data-active="true"]`, cards stacked with a top border between them) into `terminal-window.css`, renamed to the `terminal-window-*` classes. Stories (`title: 'Shared/TerminalWindow'`): `Default` (two cards with sample rows), `SecondTabActive`, `SingleCard`.
- [ ] **Step 4: Run** the tests, `bun run typecheck`, `bun run build-storybook`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): add the TerminalWindow component`.

### Task 9: `SYSTEM_STATISTICS` on Home

**Files:**

- Create: `apps/web/src/pages/Home/StatsSection.tsx` (replace the prototype), `StatsSection.test.tsx`, `apps/web/src/pages/Home/stats-section.css` (replace the prototype), `apps/web/src/pages/Home/stats-rows.tsx`
- Modify: `apps/web/src/pages/Home/Home.tsx`, `Home.test.tsx`, `home-scroll.css` (remove `.projects-*` rules and `track-slide` if unused)
- Delete: `apps/web/src/pages/Home/ProjectsSection.tsx`, `ProjectsSection.test.tsx`
- Docs: `apps/web/AGENTS.md` (Home section list, `TerminalWindow` in the shared list, `statsQuery`, `stats.ts`, `stats-format.ts`, `build-info.ts`), `MEMORY.md` (status line for spec 010; remove nothing else)

**Interfaces:**

- Consumes: `statsQuery` and the formatters (Task 7), `buildInfo` (Task 6), `TerminalWindow` (Task 8), `useArchiveStatus` + `ArchiveStatus`.
- Produces: `StatsSection: React.FC` rendering `<section data-section="stats" className="home-section stats-section">`.

Card content (from the spec's value table): CHAT left `$ chat --stats` with rows `questions answered` (count-up, bar), `avg thinking` (count-up via `wholeAndRest`, bar), `tokens served` (short count, bar), `last question` (no bar); right `$ chat --activity 14d` with the chart and caption `questions / day · last 14 days`, or `no questions yet` when all days are 0. CODE · BUILD left `$ git log --stat`: `commits` (count-up), `last commit`, `CI main` (`● PASSING` green, `● FAILING` red, `● UNKNOWN` muted amber; `code: null` → `—`, `—`, `● UNKNOWN`); right `$ cat build.info`: `commit`, `built` (row hidden when `builtOn` is null), `tests` (`214 ✓` green when CI passes, `214 ✗` red when failing, plain `214` when unknown; row hidden when `testCount` is null). Row bars use `todayVsAverageLevel` with the last day as today. Values use `data-count-to`, `data-suffix` and `data-level` attributes; numbers keep an `sr-only` copy of the formatted text.

- [ ] **Step 1: Write the failing tests** in `StatsSection.test.tsx` (query data set with `queryClient.setQueryData(queryKeys.stats, …)`): renders the heading `SYSTEM_STATISTICS`; renders `1,284`, `41.2s`, `2.1M`, `312`, `PASSING`; renders `0`, `—` and `no questions yet` for an empty chat; renders `● UNKNOWN` and two `—` for `code: null`; shows `FAILING` and `✗` for a failing CI; shows the waking `ArchiveStatus` in both data blocks while pending past `WAKING_AFTER_MS` but still shows the build commit; renders no `style` attribute. In `Home.test.tsx`: replace the `SELECTED_WORK` expectation with `SYSTEM_STATISTICS`; extend the FX-switch test to read both `home-scroll.css` and `stats-section.css`.
- [ ] **Step 2: Run** `cd apps/web && bun test src/pages/Home`. Expected: FAIL.
- [ ] **Step 3: Implement.** Port the prototype's motion and sizing into `stats-section.css`, re-targeted at the `terminal-window-*` classes: pin (`300cqh`, sticky `100cqh` frame, `view-timeline-name: --stats`), track slide `contain 36%` → `contain 56%`, card count-ups from `--card-start` 0% and 60% with `--line-index × 3%` steps, chart grow, tab activation (tab 0 `backwards` fill over `contain 0%–46%`, tab 1 `forwards` over `46%–100%`), `@container (min-width: 600px) and (max-height: 470px)` and `(max-height: 330px)` steps, `@container (max-width: 599px) and (max-height: 420px)` step, `.stats-section { margin-bottom: calc(var(--screen-padding) * 2); }`, the typed-`attr()` counter under its own `@supports`. The `▮ live` blink goes inside the gated block with the `:root:not([data-scroll-effects="off"])` prefix so the FX test holds. Swap `ProjectsSection` for `StatsSection` in `Home.tsx`, delete the projects files and their CSS.
- [ ] **Step 4: Run** `bun run test`, `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run build`. Expected: all PASS. Then `bun run dev` and check in a browser at 1440×845, 1280×720, 1440×650, 390×844: the panel fits the pinned frame, cards slide after CHAT counts, nothing shows under the navigation when WHAT_NEXT is fully in.
- [ ] **Step 5: Commit** `feat(web): replace SELECTED_WORK with the SYSTEM_STATISTICS section` and update `specs/010-home-stats/spec.md` status to implemented.
