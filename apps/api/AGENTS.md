# apps/api

The Bun + Hono API for chat, content and admin. Repo-wide commands, configuration, code style and working rules are in the root [AGENTS.md](../../AGENTS.md).

## Layout

- `src/`, `drizzle/` (SQL migrations), `knowledge/`, `Dockerfile`
- `src/index.ts` (boot: config, database, app, server options) and `src/app.ts` (`createApp` only assembles middleware and routers; exports `AppType` for the web's typed client)
- `src/config/`: `env.ts` (environment loading) and `server-options.ts`
- `src/db/`: schema, client with startup migrations, PGlite test DB
- `src/shared/`: cross-module helpers
  - `http/`: error classes and the single error handler, body limit, JSON body, require JSON, same-origin, client IP
  - `logging/`: request log
  - `rate-limit/`: limiter and per-IP middleware
- `src/modules/`: one folder per feature
  - `chat/`: routes, service, request log, response stream, provider interface and OpenAI provider, system prompt
  - `content/`: public and admin routes, service, repository, sample data, seed
  - `stats/`: routes, service (in-memory caches), chat events repository, GitHub provider
  - `auth/`: session, login and logout routes, service, session repository, session cookie, session guard, login rate limit
- `src/scripts/`: `seed.ts`, `hash-password.ts`
- `src/test/setup-app.ts`: shared test helper that builds the app with a test database
- Routes: `GET /api/health`, `POST /api/chat`, public content reads, `GET /api/stats` and session-protected admin routes
- Chat stream: `POST /api/chat` answers `text/event-stream` (`Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`) with `delta` events (`{ text }`), at most one `error` event, and one final `done` event carrying `finishReason`, `model`, and optional `thinkingMs` and `usage`; a `: ping` comment is sent at once and every 10 s without an event. The format, `encodeChatEvent` and the parser live in `packages/shared/src/chat-stream.ts` (shared with the web); the API side is `modules/chat/chat-response-stream.ts` (events, heartbeat, `done` details), fed by the provider's reply parts (`chat-provider.ts`, `openai-chat-provider.ts`); the request log (`chat-request-log.ts`) logs each chat request once, with usage when known. Spec: `specs/006-chat-stream-events/`
- `knowledge/portfolio.md` is the private chatbot knowledge (gitignored); `portfolio.example.md` is the template

## Module file roles

| File | Does | Never does |
| --- | --- | --- |
| `<module>.routes.ts` | Declares routes, applies middleware and validation, calls the service, returns the response | Talks to the database or the LLM |
| `<module>.service.ts` | The feature's logic; throws an `AppError` for expected failures | Reads the request, cookies or headers |
| `<thing>.repository.ts` | Database reads and writes through Drizzle | Holds business rules |
| `*-provider.ts` | An external service behind an interface | Knows about HTTP |

- Every refusal (guards and services alike) throws an `AppError` subclass from `shared/http/api-errors.ts`; the one `onError` (`shared/http/error-handler.ts`) turns it into `{ error: CODE }` with its status
- `shared/` never imports from `modules/`
- Keep routes chained (`.get().post().route()`) so `AppType` describes every route
- Middleware and helpers are named functions, so their names show in stack traces
- Tests sit next to the file they test, with the same base name

## Data

- Postgres tables (Neon): projects, about content and admin sessions; schema in `src/db/schema.ts`, migrations in `drizzle/` run at API startup
- `chat_events` stores one row per finished chat reply (time, thinking time, output tokens; never message text, IP or session). `GET /api/stats` (`Cache-Control: public, max-age=60`) answers `{ chat, code }`: chat numbers from the table (cached 60 s) and code numbers from the GitHub REST API for `GITHUB_REPOSITORY` (cached 10 min, one shared request at a time). When GitHub fails the last good `code` is served (or `null`), GitHub is not asked again for 60 s and one `github_failed` log entry is written; the `github_failed` entry carries only a non-secret reason (HTTP status, `timeout`, `invalid_body` or `network`); `GITHUB_TOKEN` (recommended; required only if the repository is private) is never logged
- Visitors read content through the public API routes; the Admin panel writes through admin routes after password login (HttpOnly session cookie, same-origin check on writes)
- `POST /api/admin/login` checks the password against `ADMIN_PASSWORD_HASH` (argon2id, made with `bun run admin:hash`); while it is unset, login returns 404. `SITE_ORIGIN` decides the session cookie name and `Secure`
- Write protection is enforced by API sessions and covered by tests
