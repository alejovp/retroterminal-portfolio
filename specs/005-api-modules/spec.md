# Spec 005 — API modules

- Status: draft, awaiting approval
- Date: 2026-11-13
- Branch: `refactor/api-modules`
- Depends on: specs 001 (chat API) and 002 (content API, admin login)
- Followed by: spec 006, chat stream events and token usage (draft on `feat/chat-token-usage`,
  first written as 005), which builds on this structure

## Intent

The owner wants the API to read like professional code: one consistent structure that a
person can learn once and then find anything in, and code that is easy to read line by line.
It comes first because spec 006 rewrites the chat endpoint, and that rewrite should land in
its final place instead of being built in today's `app.ts` and moved later.

## Goals

- Every feature (chat, content, auth) lives in its own module folder with the same file roles.
- Each kind of shared concern (error bodies, JSON validation, logging, rate limiting, client
  IP) is done one way, in one place.
- The code follows the owner's readability rules (below).

## Non-goals

- No change in behaviour: URLs, methods, request and response bodies, status codes, headers,
  cookies, CORS, rate limits, heartbeats and log entries stay exactly as they are.
- No change to the web app, `packages/shared`, the database schema or migrations, the
  environment variables, the Dockerfile, `render.yaml` or the package scripts.
- No new dependencies.
- No new features. The chat stream events and token usage are spec 006.

## Anti-goals

This work fails, even if it runs, when:

- a visitor or the admin panel sees any difference;
- a test is weakened or deleted to make the move pass;
- the structure adds layers that only forward calls in a way that makes the code harder to
  follow than today (see "Services" for the one accepted exception).

## Problem today

- The chat endpoint (validation, rate limit, streaming, logging) is written inline in
  `app.ts`, next to the app setup. Chat has no route file, while content and admin do.
- `routes/admin.ts` mixes login, logout and the session check with the content writes.
- The rate limiter lives in `chat/` but admin login uses it too, and `index.ts` imports
  `AUTH_RATE_WINDOWS` from the admin routes.
- Error bodies (`{ error: 'NOT_FOUND' }` and others) are redefined in four files.
- JSON validation is a `body(schema)` helper in admin and repeated inline in chat.
- Chat builds its own log entries, while the other routes use the `request-log.ts`
  middleware.
- Only content has a repository; routes call the database code directly; loose files
  (`env.ts`, `errors.ts`, `request-log.ts`, `client-ip.ts`, `server-options.ts`) sit at the top
  level.

## Approaches considered

| Approach | Trade-off | Outcome |
| --- | --- | --- |
| A. One module per feature, each with the same file roles (routes → service → repository or provider), plus `shared/` and `config/` | Everything about a feature is in one folder and the pattern is learned once; services are thin for plain reads and writes | **Chosen by the owner** |
| B. Layers across the app (`routes/`, `services/`, `repositories/`, `middleware/`) | Consistent, but one feature spreads over four folders | Rejected |
| C. Textbook DDD / hexagonal (`domain/`, `application/`, `infrastructure/`, `interfaces/`) | Most formal, but for ~1,200 lines and mostly simple data it adds more interfaces and mapping than logic, which hurts readability | Rejected |

Approach A keeps the useful part of DDD: code grouped by domain, with an interface only where
an implementation is really swapped (the LLM provider, which tests replace with a fake).

## Target layout (`apps/api/src/`)

```
index.ts                       startup: config, database, modules, server (path unchanged)
app.ts                         createApp: CORS, admin guards, mounts module routes, error handler; exports AppType (path unchanged)
config/
  env.ts                       was env.ts
  server-options.ts            was server-options.ts
db/                            unchanged: client.ts, schema.ts, test-db.ts
shared/
  http/
    api-errors.ts              error bodies, AppError classes, classifyError (was errors.ts + per-file constants)
    error-handler.ts           the app's onError: AppError → JSON body and status; anything else → 500
    json-body.ts               jsonBody(schema) validator
    require-json.ts            the admin "Content-Type must be JSON" check
    body-limit.ts              the 64 KB body limit, throwing InvalidInputError with 413
    same-origin.ts             requireSameOrigin (was in auth/middleware.ts)
    client-ip.ts               was client-ip.ts
  logging/
    request-log.ts             LogEntry, RequestLog type, createRequestLogger (was request-log.ts)
  rate-limit/
    rate-limiter.ts            was chat/rate-limit.ts
modules/
  chat/
    chat.routes.ts             POST /chat
    chat-request-log.ts        chat's logging middleware (refusals at once, replies when the stream ends)
    chat.service.ts            builds the system prompt once; starts a reply from the provider
    chat-response-stream.ts    the ReadableStream with heartbeats, now in app.ts
    chat-provider.ts           ChatProvider interface and ChatUsage (was chat/provider.ts)
    openai-chat-provider.ts    createOpenAIProvider (was chat/openai.ts)
    system-prompt.ts           was chat/prompt.ts
  content/
    content.routes.ts          public GET /projects, /about
    content-admin.routes.ts    session-protected POST/PUT/DELETE /projects, PUT /about (from routes/admin.ts)
    content.service.ts
    content.repository.ts      was content/repository.ts
    sample-data.ts, seed.ts    unchanged content
  auth/
    auth.routes.ts             GET /session, POST /login, POST /logout (from routes/admin.ts)
    auth.service.ts            password check, start and end a session
    session.repository.ts      was auth/sessions.ts
    session-cookie.ts          cookie name, Secure flag, set and delete (was auth/cookies.ts + startSession)
    require-session.ts         was requireSession in auth/middleware.ts
    auth-rate-limit.ts         AUTH_RATE_WINDOWS and the login rate-limit middleware
scripts/                       unchanged paths: seed.ts, hash-password.ts (imports updated)
test/
  setup-app.ts                 was routes/test-setup.ts
```

Every test file moves next to the file it tests, with its name matching
(`content.repository.test.ts`).

## Decisions

### Module file roles

| File | Does | Never does |
| --- | --- | --- |
| `<module>.routes.ts` | Declares routes with Hono, applies middleware and validation, calls the service, turns the result into a response | Talks to the database or the LLM |
| `<module>.service.ts` | The feature's logic; throws an `AppError` for expected failures | Reads the request, cookies or headers |
| `<thing>.repository.ts` | Database reads and writes through Drizzle, mapping rows to shared types | Holds business rules |
| `*-provider.ts` | An external service behind an interface | Knows about HTTP |

### Services

- **Chat:** `createChatService({ provider, knowledge })` builds the system prompt once and
  exposes `startReply(messages, signal)`, which returns the provider's stream.
- **Content:** `createContentService(repository)` has one method per action. `updateProject`,
  `deleteProject` and `getAbout` throw `NotFoundError` instead of returning `null` or `false`.
- **Auth:** `createAuthService({ sessions, adminPasswordHash })` has:
  - `isLoginEnabled()`;
  - `login(password)`, which throws `UnauthorizedError` on a wrong password and returns a
    session token;
  - `isSessionValid(token)`;
  - `logout(token)`.
- The one accepted exception to the "no forwarding layers" anti-goal: thin content methods
  such as `listProjects` exist so every route calls a service the same way.

### Errors

- Every refusal is thrown and turned into a response in one place, both in services and in
  middleware (same origin, require JSON, body limit, JSON validation, rate limits, require
  session, login disabled). _(Builder-check call: one way of refusing everywhere.)_
- `shared/http/api-errors.ts` defines `AppError` (with `code: ApiErrorCode` and `status`) and
  one subclass for each failure that something actually throws; nothing is created for
  later use:

  | Class | Code | Status | Thrown by |
  | --- | --- | --- | --- |
  | `InvalidInputError` | `INVALID_INPUT` | 400 or 413 (the body limit passes 413) | `jsonBody`, `requireJson`, body limit |
  | `UnauthorizedError` | `UNAUTHORIZED` | 401 | `requireSession`, `authService.login` |
  | `ForbiddenError` | `FORBIDDEN` | 403 | `requireSameOrigin` |
  | `NotFoundError` | `NOT_FOUND` | 404 | content service, login while disabled |
  | `RateLimitedError` | `RATE_LIMITED` | 429 (carries `retryAfterSeconds`, sent as `Retry-After`) | chat and login rate limits |

- `error-handler.ts` is the single `onError` and knows nothing about any module:
  - an `AppError` becomes `{ error: code }` with its status;
  - Hono's `HTTPException` 400 (malformed JSON) becomes `INVALID_INPUT` (as today);
  - any other `HTTPException` returns its own response (as today);
  - anything else gets its error tag set (`db` or `internal`) and a plain-text 500
    `Internal Server Error` (as today).
- Expected failures still log no `error` tag, as today.

### Logging

- One `RequestLog` function type (`(entry: LogEntry) => void`) is passed in from `index.ts`.
- Content, admin and auth routes keep using `createRequestLogger`.
- Chat gets its own logging middleware, `modules/chat/chat-request-log.ts`, so it owns its
  log entries and the shared error handler stays generic. _(Builder-check call.)_
  - It runs first on `POST /chat`. After `next()`, a refused request (400, 413, 429, 500) is
    logged at once from the response status and the error tag, with the same fields as today.
  - A 200 reply is logged when its stream finishes, closes with an error or is cancelled, with
    the usage, the `empty` flag and the full latency, as today. `chat-response-stream.ts` tells
    the middleware when the stream is finished.
- The log entries the tests check today (400, 413, 429, 502, 500 with its tag, usage,
  `empty`) stay exactly the same.

### App assembly (`app.ts`)

- `createApp(deps)` keeps today's dependency object (`AppDeps`) and field names, so the tests
  and `index.ts` set it up the same way. Inside, it builds the services and mounts:
  - `/api` → health, `content.routes`, `chat.routes`;
  - `/api/admin` → the admin guards (request logger, same origin, body limit, require JSON, in
    today's order), then `auth.routes` and `content-admin.routes`.
- Routes stay chained (`.get().post().route()`), so `AppType` still describes every route for
  the web's `hc<AppType>` client.
- `CHAT_HEARTBEAT_MS` and the `chatHeartbeatMs` option move to the chat module and stay
  configurable through `AppDeps`.

### Readability rules (from the owner)

- They apply to every file under `src/`, including files that only move (`env.ts`, the rate
  limiter, the provider, the repositories, `db/`, `scripts/`). The owner asked for the whole
  API to be rewritten for readability, not only the parts being split. Behaviour still
  doesn't change.
- A plain `??` is allowed for a one-line default value (`options.now ?? Date.now`).
  _(Builder-check call.)_
- One empty line between code blocks: between declarations and logic, before and after
  `if`/loop blocks, and before a `return` that follows other statements.
- Plain `if` statements instead of terse operators (`??=`, `||=`, nested ternaries) and
  instead of `cond ? { x } : {}` spreads where an `if` reads more clearly.
- Descriptive names (`sessionCookieName`, `askModelForNextChunk`), no abbreviations
  (`opts`, `c` aside, which is Hono's convention for the context).
- Named functions for middleware and helpers, so names show up in stack traces.
- No code comments (working agreement). Prettier and Oxlint stay as configured.

## Testing

- Baseline before the move: `cd apps/api && bun test` → **118 pass, 0 fail, 15 files**.
- Every existing test keeps its assertions. Only imports, setup helpers and file locations
  change:
  - `app.test.ts` keeps the health, CORS and error-handler tests; its chat tests move to
    `modules/chat/chat.routes.test.ts`;
  - `routes/admin.test.ts` splits into `modules/auth/auth.routes.test.ts` and
    `modules/content/content-admin.routes.test.ts`;
  - `routes/content.test.ts` → `modules/content/content.routes.test.ts`;
  - `routes/error-log.test.ts` → `shared/http/error-handler.test.ts`.
- New tests:
  - `content.service.test.ts`: `NotFoundError` on a missing project or about;
  - `auth.service.test.ts`: wrong password → `UnauthorizedError`, right password → token,
    logout ends the session;
  - `error-handler.test.ts`: each `AppError` → body and status, `Retry-After` on
    `RateLimitedError`, and a plain 500 with the error tag for anything else.
- After the move, the test count is at least 118 and every old test name still exists.

## Documentation

- `AGENTS.md` Layout: the `apps/api/` bullets describe `config/`, `shared/`, `modules/` and the
  file roles.
- `MEMORY.md`: the content line's folder list updated.
- `specs/001` and `002` stay as historical records.

## Acceptance criteria

1. `bun run test`, `bun run typecheck`, `bun run build`, `bun run lint` and
   `bun run format:check` pass (typecheck also in the main checkout, see MEMORY's worktree
   note).
2. The API test count is at least 118, and no existing assertion was removed or loosened.
3. `bun run dev`: the home boot lines, projects, about, chat streaming, admin login, edits and
   logout work as before.
4. `git grep` finds no imports of the old paths (`./chat/`, `./routes/`, `./auth/`,
   `./content/`, `./errors`, `./request-log`, `./client-ip`).
5. Every route file follows the file roles above: no Drizzle or `openai` import in a
   `*.routes.ts` file.

## Left to the builder

- Exact names of internal helpers and local variables, within the readability rules.
- The order of commits, as long as each commit passes the tests.
- Whether `createApp` builds the services or receives them, provided `AppDeps` stays
  compatible with the test setup.
