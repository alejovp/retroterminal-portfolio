# API Modules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganise `apps/api/src` into feature modules (chat, content, auth) that share one file-role pattern, with shared HTTP, logging and rate-limit code in one place, and rewrite every file for readability, without any change in behaviour.

**Architecture:** `modules/<feature>/` holds routes → service → repository or provider. `shared/` holds error classes, the single error handler, request guards, logging and rate limiting. `config/` holds env and server options. `app.ts` only assembles; `index.ts`, `app.ts`, `db/` and `scripts/` keep their paths. Every refusal is thrown as an `AppError` and turned into a response by one `onError`.

**Tech Stack:** Bun, Hono 4.13, Drizzle ORM, zod 4, `openai` SDK, `bun test` with PGlite.

**Spec:** `specs/005-api-modules/spec.md`

**Status:** not started, on `refactor/api-modules`.

## Global Constraints

- No change in behaviour: URLs, methods, bodies, status codes, headers, cookies, CORS, rate limits, heartbeats and log entries stay exactly as they are.
- No changes to `apps/web`, `packages/shared`, `db/schema.ts`, migrations, env variable names, `Dockerfile`, `render.yaml`, `drizzle.config.ts` or `package.json` scripts. No new dependencies.
- `index.ts`, `app.ts` (exports `createApp`, `AppType`, `LogEntry`), `db/` and `scripts/` keep their paths.
- `AppDeps` keeps its field names: `provider`, `knowledge`, `allowedOrigins`, `limiter`, `content`, `sessions`, `authLimiter`, `adminPasswordHash?`, `siteOrigin`, `log?`, `now?`, `chatHeartbeatMs?`.
- Routes stay chained so `AppType` describes every route for the web's `hc<AppType>`.
- Readability: one empty line between code blocks; plain `if`s instead of `??=`, `||=`, nested ternaries and `cond ? { x } : {}` spreads; plain `??` only for a one-line default; descriptive names (no `opts`; `c` allowed); named middleware functions; no code comments.
- File names: `<module>.routes.ts`, `<module>.service.ts`, `<thing>.repository.ts`; tests sit next to the file they test with the same base name.
- Existing test assertions are never removed or loosened. API test baseline: **118 pass, 0 fail, 15 files**. After every task: count ≥ 118, 0 fail.
- Move files with `git mv` so history follows. Branch `refactor/api-modules`; never commit to `main`.

## Review Focus

1. **Log `route` values after the move.** Moving the admin request logger from the admin sub-app to `app.use('/api/admin/*', …)` must still log the handler path (`/api/admin/login`), not `/api/admin/*`. Pinned by a test in Task 3.
2. **Thrown errors inside mounted routers must reach the app's `onError`, and the outer logger must see the mapped status.** A 403 from `requireSameOrigin` must be logged as 403, not 500. Pinned by a test in Task 2.
3. **Chat validation order.** Body limit → JSON validation → rate limit. An invalid or oversized body must not use up a visitor's rate limit. Pinned by a test in Task 5.
4. **A chat 200 reply is logged exactly once,** whether the stream finishes, fails partway or is cancelled by the client. Existing tests cover finish and failure; a cancel test is added in Task 5.
5. **Login while disabled stays 404 before the body is read,** and the login rate limit still runs first, so a disabled login keeps counting toward the limit. Pinned by a test in Task 3.

---

### Task 1: Config, shared infrastructure and the test helper move

**Files:**
- Move: `env.ts` (+test) → `config/env.ts`; `server-options.ts` (+test) → `config/server-options.ts`; `client-ip.ts` → `shared/http/client-ip.ts`; `request-log.ts` → `shared/logging/request-log.ts`; `chat/rate-limit.ts` (+test) → `shared/rate-limit/rate-limiter.ts` (`rate-limiter.test.ts`); `routes/test-setup.ts` → `test/setup-app.ts`
- Modify: every importer (`index.ts`, `app.ts`, `routes/*.ts`, tests)

**Interfaces:**
- Produces (same signatures as today, readable bodies):
  - `loadEnv(source): Promise<ApiEnv>`, `ApiEnv`, `ReasoningEffort`, `reasoningEfforts` in `config/env.ts`;
  - `createServerOptions(port, fetch)`;
  - `clientIp(c: Context): string`;
  - `LogEntry`, `createRequestLogger(log: RequestLog | undefined, now: () => number)`, and the new `type RequestLog = (entry: LogEntry) => void` in `shared/logging/request-log.ts`;
  - `createRateLimiter(options?: { now?: () => number; windows?: RateLimitWindow[] }): RateLimiter`, `RateLimiter`, `RateLimitWindow`, `RateLimitResult`;
  - `setupApp`, `sessionCookie`, `ORIGIN`, `PASSWORD`, `PASSWORD_HASH` from `test/setup-app.ts`.

- [ ] **Step 1:** `git mv` each file in the list; update all imports.
- [ ] **Step 2:** Rewrite the moved files for the readability rules. For example, `createRateLimiter` takes `options`, and `env.ts` builds its result with `if`s instead of conditional spreads. Behaviour stays the same.
- [ ] **Step 3:** Run `cd apps/api && bun test`. Expected: ≥ 118 pass, 0 fail. Then run `bun run typecheck` from the root: PASS.
- [ ] **Step 4:** Commit `refactor(api): move config and shared infrastructure`.

### Task 2: Error classes, the single error handler and request guards

**Files:**
- Create: `shared/http/api-errors.ts`, `shared/http/error-handler.ts`, `shared/http/json-body.ts`, `shared/http/body-limit.ts`, `shared/http/require-json.ts`, `shared/http/same-origin.ts`, `shared/rate-limit/limit-by-client-ip.ts`
- Delete: `errors.ts` (`classifyError` and `ErrorTag` move to `api-errors.ts`)
- Move: `routes/error-log.test.ts` → `shared/http/error-handler.test.ts`
- Modify: `app.ts` (its `onError` keeps its two `/api/chat` logging branches, then calls `handleError`; Task 5 removes those branches), `routes/admin.ts` (uses the new guards and `jsonBody`), `auth/middleware.ts` (drops `requireSameOrigin`)

**Interfaces:**
- Produces:
  - `class AppError extends Error { readonly code: ApiErrorCode; readonly status: ContentfulStatusCode }`
  - `InvalidInputError(status: 400 | 413 = 400)`, `UnauthorizedError()`, `ForbiddenError()`, `NotFoundError()`, `RateLimitedError(retryAfterSeconds: number)` with a `readonly retryAfterSeconds` field
  - `type ErrorTag = 'db' | 'internal'`, `classifyError(error: unknown): ErrorTag`, and the `hono` `ContextVariableMap.errorTag` declaration (all in `api-errors.ts`)
  - `handleError(error: Error, c: Context): Response`
  - `jsonBody<T extends z.ZodType>(schema: T)`: a Hono `validator('json')` that throws `InvalidInputError()`
  - `MAX_BODY_BYTES = 64 * 1024` and `limitBodySize`: a `bodyLimit` whose `onError` throws `InvalidInputError(413)`
  - `requireJson`: a middleware that throws `InvalidInputError()`
  - `requireSameOrigin(allowedOrigins: string[])`: throws `ForbiddenError()` on POST/PUT/DELETE
  - `limitByClientIp(limiter: RateLimiter)`: throws `RateLimitedError(retryAfterSeconds)`

- [ ] **Step 1: Write the failing tests** in `error-handler.test.ts`, keeping every moved test. Use a tiny Hono app whose routes throw, with `onError(handleError)`:
  - `test('each AppError becomes its code and status')`: `InvalidInputError()` → 400 `{ error: 'INVALID_INPUT' }`; `InvalidInputError(413)` → 413 `INVALID_INPUT`; `UnauthorizedError` → 401; `ForbiddenError` → 403; `NotFoundError` → 404; `RateLimitedError(30)` → 429 `RATE_LIMITED` with `Retry-After: 30`.
  - `test('an unknown error is a plain 500 tagged internal')`: the body is `Internal Server Error`, and `c.get('errorTag')` read by an outer middleware is `internal`.
  - `test('a refusal thrown inside a mounted router is logged with its mapped status')`: a sub-app with `requireSameOrigin(['https://site.dev'])`, mounted with `.route()` under an app that has `createRequestLogger` and `onError(handleError)`. A POST without `Origin` → 403, and the log entry has `status: 403` and no `error` tag.
- [ ] **Step 2:** Run `cd apps/api && bun test src/shared/http`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement the files above. The `HTTPException` rules in `handleError` stay as today: a 400 becomes `{ error: 'INVALID_INPUT' }` 400, and any other status returns `err.getResponse()`. Switch `routes/admin.ts` to the new guards and `jsonBody`, and remove its local error-body constants.
- [ ] **Step 4:** Run `cd apps/api && bun test`. Expected: ≥ 121 pass, 0 fail.
- [ ] **Step 5:** Commit `refactor(api): add error classes, one error handler and shared guards`.

### Task 3: Auth module

**Files:**
- Move: `auth/sessions.ts` (+test) → `modules/auth/session.repository.ts`; `auth/cookies.ts` (+test) → `modules/auth/session-cookie.ts`; `auth/middleware.ts` → `modules/auth/require-session.ts`
- Create: `modules/auth/auth.service.ts` (+test), `modules/auth/auth.routes.ts`, `modules/auth/auth-rate-limit.ts`
- Move: the "admin session route", "password login", "auth rate limit and CORS", "logging" and "origin, limiter scope, CORS and logout cookie" describes of `routes/admin.test.ts` → `modules/auth/auth.routes.test.ts`
- Modify: `routes/admin.ts` (keeps only the content writes until Task 4), `app.ts`, `index.ts`, `test/setup-app.ts`

**Interfaces:**
- Consumes: `UnauthorizedError`, `NotFoundError`, `jsonBody`, `limitByClientIp` (Task 2)
- Produces:
  - `SessionRepository` (was `SessionStore`, same methods), `createSessionRepository(db, options: { now?: () => number; credentialFingerprint: string | undefined })`, `hashToken`, `credentialFingerprint`
  - `cookieSecure(origin)`, `sessionCookieName(origin)`, `SESSION_MAX_AGE_SECONDS = 7 * 86_400`, `readSessionCookie(c, siteOrigin): string | undefined`, `setSessionCookie(c, siteOrigin, token): void`, `deleteSessionCookie(c, siteOrigin): void` (cookie options exactly as today: `httpOnly`, `sameSite: 'Lax'`, `path: '/'`, `secure` from the origin)
  - `AuthService` with `isLoginEnabled(): boolean`, `login(password: string): Promise<string>` (throws `UnauthorizedError`), `isSessionValid(token: string | undefined): Promise<boolean>` and `logout(token: string | undefined): Promise<void>`; created by `createAuthService({ sessions: SessionRepository; adminPasswordHash?: string })`
  - `requireSession(authService: AuthService, siteOrigin: string)`: throws `UnauthorizedError()`
  - `AUTH_RATE_WINDOWS = [{ ms: 15 * 60_000, max: 10 }]` in `auth-rate-limit.ts`
  - `createAuthRoutes({ authService, authLimiter, siteOrigin })`: `GET /session`, `POST /login` (`limitByClientIp(authLimiter)` → login disabled → `NotFoundError` → `jsonBody(loginSchema)`), `POST /logout` (204)
- `app.ts` applies the admin guards with `.use('/api/admin/*', createRequestLogger(log, now), requireSameOrigin(allowedOrigins), limitBodySize, requireJson)`, then `.route('/api/admin', authRoutes)`.

- [ ] **Step 1: Write the failing tests:**
  - `auth.service.test.ts` on a PGlite DB:
    - `test('login with the right password returns a token that is a valid session')`
    - `test('login with a wrong password throws UnauthorizedError')`
    - `test('logout ends the session')`: `isSessionValid(token)` is `false` afterwards
    - `test('isLoginEnabled is false without a password hash')`
  - In `auth.routes.test.ts`:
    - `test('admin logs carry the handler path')`: a POST to `/api/admin/login` logs `route: '/api/admin/login'`
    - `test('a disabled login counts toward the rate limit and is 404')`: with no hash and auth windows `[{ ms: 60_000, max: 1 }]`, the first login is 404 and the second is 429
- [ ] **Step 2:** Run `cd apps/api && bun test src/modules/auth`. Expected: FAIL.
- [ ] **Step 3:** Implement. `index.ts` builds `createSessionRepository` and imports `AUTH_RATE_WINDOWS` from `modules/auth/auth-rate-limit.ts`.
- [ ] **Step 4:** Run `cd apps/api && bun test`. Expected: ≥ 127 pass, 0 fail.
- [ ] **Step 5:** Commit `refactor(api): add the auth module`.

### Task 4: Content module

**Files:**
- Move: `content/repository.ts` (+test) → `modules/content/content.repository.ts`; `content/sample-data.ts`, `content/seed.ts` (+test) → `modules/content/`; `routes/content.ts` (+test) → `modules/content/content.routes.ts`
- Create: `modules/content/content.service.ts` (+test), `modules/content/content-admin.routes.ts`
- Move: the "admin content routes" describe of `routes/admin.test.ts` → `modules/content/content-admin.routes.test.ts`
- Delete: `routes/admin.ts`, `routes/admin.test.ts`, the `routes/` folder
- Modify: `app.ts`, `scripts/seed.ts`, `test/setup-app.ts`

**Interfaces:**
- Consumes: `NotFoundError`, `jsonBody`, `requireSession`, `AuthService`, `createRequestLogger`
- Produces:
  - `ContentRepository` and `createContentRepository(db)`, unchanged
  - `ContentService` with `listProjects()`, `getAbout(): Promise<AboutData>`, `createProject(input)`, `updateProject(id, input): Promise<Project>`, `deleteProject(id): Promise<void>` and `saveAbout(data)`; the methods that can miss throw `NotFoundError`. Created by `createContentService(repository: ContentRepository)`
  - `createContentRoutes(contentService, { log, now })`: public `GET /projects`, `GET /about`, each with its own `createRequestLogger` as today
  - `createContentAdminRoutes({ contentService, authService, siteOrigin })`: `POST /projects` 201, `PUT /projects/:id`, `DELETE /projects/:id` 204, `PUT /about`; all behind `requireSession`
- `app.ts`: `.route('/api', contentRoutes)` and `.route('/api/admin', contentAdminRoutes)`, after the auth routes.

- [ ] **Step 1: Write the failing tests** in `content.service.test.ts`:
  - `test('getAbout throws NotFoundError on an empty database')`
  - `test('updateProject and deleteProject throw NotFoundError for an unknown or malformed id')`, using `'00000000-0000-0000-0000-000000000000'` and `'not-a-uuid'`
- [ ] **Step 2:** Run `cd apps/api && bun test src/modules/content`. Expected: FAIL.
- [ ] **Step 3:** Implement, and point `scripts/seed.ts` at `modules/content/seed.ts`.
- [ ] **Step 4:** Run `cd apps/api && bun test`. Expected: ≥ 129 pass, 0 fail. Then run `bun run db:seed` against a local DB only if one is set up; otherwise skip it and note that in the commit.
- [ ] **Step 5:** Commit `refactor(api): add the content module`.

### Task 5: Chat module and a thin `app.ts`

**Files:**
- Move: `chat/provider.ts` → `modules/chat/chat-provider.ts`; `chat/openai.ts` (+test) → `modules/chat/openai-chat-provider.ts`; `chat/prompt.ts` (+test) → `modules/chat/system-prompt.ts`
- Create: `modules/chat/chat.service.ts` (+test), `modules/chat/chat-response-stream.ts`, `modules/chat/chat-request-log.ts`, `modules/chat/chat.routes.ts`
- Move: the chat tests of `app.test.ts` → `modules/chat/chat.routes.test.ts`; `app.test.ts` keeps the health, preflight, disallowed-origin and malformed-JSON-on-other-routes tests
- Modify: `app.ts` (removes the chat code and the chat branches of `onError`; becomes `.onError(handleError)`), `index.ts`

**Interfaces:**
- Consumes: `jsonBody`, `limitBodySize`, `limitByClientIp`, `RequestLog`, `handleError`
- Produces:
  - `ChatProvider` and `ChatUsage` (unchanged), `createOpenAIProvider` (unchanged), `buildSystemPrompt` (unchanged)
  - `ChatService` with `startReply(messages: ChatMessageInput[], onUsage: (usage: ChatUsage) => void, signal: AbortSignal): AsyncIterator<string>`, created by `createChatService({ provider, knowledge })`, which builds the system prompt once
  - `CHAT_HEARTBEAT_MS = 10_000`
  - `type ChatStreamOutcome = { status: 200 | 502; sentText: boolean }` and `createChatResponseStream({ reply: AsyncIterator<string>; heartbeatMs: number; onFinish: (outcome: ChatStreamOutcome) => void; onCancel: () => void }): ReadableStream<Uint8Array>`. It sends the same bytes and uses the same pull logic as today's `app.ts`, and calls `onFinish` once.
  - `createChatRequestLog(log: RequestLog | undefined, now: () => number)` middleware. Before `next()` it sets `c.set('logChatReply', (fields: { status: number; usage?: ChatUsage; empty?: boolean }) => void)`. After `next()`, a non-200 response is logged at once with `route: '/api/chat'`, the status, the latency and `error` from `c.get('errorTag')` when set. A 200 is logged only through `logChatReply`, and at most once.
  - `createChatRoutes({ chatService, limiter, log, now, heartbeatMs })`: `POST /chat` with `createChatRequestLog` → `limitBodySize` → `jsonBody(chatRequestSchema)` → `limitByClientIp(limiter)` → the stream response with `Content-Type: text/plain; charset=utf-8`

- [ ] **Step 1: Write the failing tests:**
  - `chat.service.test.ts`: `test('startReply passes the system prompt with the knowledge and the messages to the provider')`, using a fake provider that records its input.
  - `chat.routes.test.ts`:
    - `test('an invalid or oversized body does not use up the rate limit')`: with the default limiter, send 10 invalid bodies and 1 oversized body from one `X-Forwarded-For`, then a valid one, which is 200
    - `test('a reply cancelled by the client is logged once')`: cancel the response body after the first heartbeat; `logs` has exactly one entry with status 200
- [ ] **Step 2:** Run `cd apps/api && bun test src/modules/chat`. Expected: FAIL.
- [ ] **Step 3:** Implement. `app.ts` keeps CORS, `GET /api/health`, the admin guards and the module mounts, and builds the services from `AppDeps`.
- [ ] **Step 4:** Run `cd apps/api && bun test`. Expected: ≥ 132 pass, 0 fail, and every test name from the baseline still exists (`git show main:apps/api/src/app.test.ts | grep "test('"` compared with `grep -rh "test('" src`).
- [ ] **Step 5:** Commit `refactor(api): add the chat module and slim app.ts`.

### Task 6: Readability pass, docs and final verification

**Files:**
- Modify: `index.ts`, `db/*.ts`, `scripts/*.ts` (readability only), `AGENTS.md` (Layout → `apps/api/` bullets), `MEMORY.md` (content status line), `specs/005-api-modules/plan.md` (Status)

- [ ] **Step 1:** Reread every file under `apps/api/src` against the readability rules and fix what's left, `index.ts` in particular: its conditional spreads become `if`s.
- [ ] **Step 2:** Update `AGENTS.md` to describe `config/`, `shared/`, `modules/` and the file roles, and update `MEMORY.md`'s folder list.
- [ ] **Step 3:** Run the checks from the root: `bun run test && bun run typecheck && bun run build && bun run lint && bun run format:check`. All must PASS, with lint at 0 warnings.
- [ ] **Step 4:** Check for old paths: `git grep -nE "from '\.\.?/(chat|routes|auth|content)/|/errors'|/request-log'|/client-ip'|/server-options'|from '\./env'" apps/api/src`. Expected: no output. Check `git grep -nE "drizzle-orm|from 'openai'" -- 'apps/api/src/**/*.routes.ts'`. Expected: no output.
- [ ] **Step 5:** Clean-export check (see MEMORY's worktree note): `git archive HEAD | tar -x -C "$CLAUDE_JOB_DIR/tmp/export"`, then inside it run `bun install --frozen-lockfile && bun run typecheck && bun run test`. All must PASS.
- [ ] **Step 6:** Run `bun run dev` with the local `.env.local` files. Check the home boot lines, projects, about, a chat reply, admin login, an edit and logout. If any step can't be run locally, say so in the hand-off.
- [ ] **Step 7:** Commit `docs: describe the API modules`, then push `refactor/api-modules`.
