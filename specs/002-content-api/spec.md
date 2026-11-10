# Spec 002 — Content API, passkey admin and Firebase removal

- Status: draft, awaiting review
- Date: 2026-11-10
- Branch: `feat/portfolio-chatbot` (spec on `docs/spec-002-content-api`)
- Depends on: spec 001 (monorepo, Hono API, Render, Cloudflare Pages)

## Goal

Projects, About content and the admin login move from Firebase to the project's own API,
backed by Neon Postgres through Drizzle. The owner logs in with a passkey, and write access is
enforced by tested API code instead of Firestore rules kept in a console. Firebase is removed
from the repository.

## Problem today

- The web app reads and writes Firestore directly from the browser (`apps/web/services/cms.ts`).
  Write protection depends on Firestore security rules that live in the Firebase console, not
  in this repo, and `Admin.tsx` treats any signed-in Firebase user as the admin.
- Content and auth are tied to one vendor and to a client SDK in the bundle, while the rest of
  the backend now lives in `apps/api`.

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Database | Neon Postgres (free plan) | Managed, scales to zero, no card; plain Postgres keeps it portable |
| ORM | Drizzle; production driver `drizzle-orm/bun-sql` | Typed schema and queries in TypeScript, plain SQL migrations, uses Bun's built-in Postgres client |
| Migrations | `drizzle-kit generate` writes SQL files; the API applies pending ones at startup | A Render deploy migrates itself; migrations are reviewed as SQL in git |
| Local database | A Neon `dev` branch, connection string in `apps/api/.env.local` | Nothing to install; same engine as production |
| Test database | PGlite (in-memory Postgres) via `drizzle-orm/pglite` | Real SQL in tests with no network or Docker |
| Public content delivery | Live from the API; the site wakes the API on load and shows a waking-up message during a cold start | Owner's choice: simple and always current; cold starts are accepted |
| Initial content | Seeded with the current sample data; the owner replaces it in the Admin panel | Owner's choice: no Firestore migration |
| Admin login | Passkeys (WebAuthn) via SimpleWebAuthn | No password to leak or phish |
| First passkey and recovery | `ADMIN_SETUP_TOKEN` in the API env opens registration; unset closes it | Works from any device; recovery is set token, register, unset |
| Sessions | Random token in an `HttpOnly` cookie; only its SHA-256 hash stored in Postgres; 7 days | Revocable; a database leak does not expose live sessions |
| CSRF | Exact `Origin` check on admin writes, `SameSite=Lax`, JSON-only bodies | Defense in depth for cookie-authenticated writes |

## Scope

In scope:

1. Database layer in `apps/api`: schema, migrations, data access, seed command.
2. Public content routes and admin routes (passkeys, sessions, content writes).
3. Shared zod schemas for `Project` and `AboutData` in `packages/shared`.
4. Web app: new content and admin service clients, waking-up and error states on Projects and
   About, Admin panel split into focused components using passkeys.
5. Removal of Firebase (dependency, config, code, docs).
6. Tests, deploy config, constitution and docs.

Out of scope: TanStack Router and Query (spec 003), feeding database content to the chatbot's
knowledge, image uploads, edit history or drafts, multiple admin users, a static snapshot of
public content.

## Data model

Defined with Drizzle in `apps/api/src/db/schema.ts`; migrations in `apps/api/drizzle/`.

| Table | Columns |
| --- | --- |
| `projects` | `id` uuid PK (default random), `title` text not null, `description` text not null, `tags` text[] not null default `{}`, `link` text null, `year` text not null, `sort_order` integer not null default 0, `created_at` timestamptz default now, `updated_at` timestamptz default now |
| `about` | `id` integer PK, always `1` (check constraint), `bio` text[] not null, `skills` text[] not null, `updated_at` timestamptz default now |
| `passkeys` | `id` text PK (credential ID, base64url), `public_key` bytea not null, `counter` bigint not null, `transports` text[] not null default `{}`, `label` text not null, `created_at` timestamptz default now, `last_used_at` timestamptz null |
| `sessions` | `id_hash` text PK (hex SHA-256 of the cookie token), `expires_at` timestamptz not null, `created_at` timestamptz default now |

Public projects are ordered by `sort_order` ascending, then `created_at` descending.

## Shared package (`packages/shared`)

Adds a zod-free type and a zod schema per entity, following the existing `./limits` pattern so
the web bundle does not pull in zod for types alone:

- `Project`: `{ id: string; title: string; description: string; tags: string[]; link: string | null; year: string; sortOrder: number }`.
- `ProjectInput` (create and update body): `Project` without `id`; `title` 1–120 chars,
  `description` 1–2000, up to 20 `tags` of 1–40 chars each, `link` an `http(s)` URL or null,
  `year` 1–20 chars, `sortOrder` an integer from -1000 to 1000. Strings are trimmed.
- `AboutData`: `{ bio: string[]; skills: string[] }`; up to 10 `bio` paragraphs of 1–2000 chars
  and up to 50 `skills` of 1–80 chars.
- Error codes extend the existing set: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`
  alongside `INVALID_INPUT`, `RATE_LIMITED` and `UPSTREAM_ERROR`. Bodies keep the
  `{ error: CODE }` shape.

The web app's `types.ts` uses these shared types instead of its own `Project` and `AboutData`.

## API (`apps/api`)

### Public routes

No auth. CORS for `ALLOWED_ORIGINS` as in spec 001.

| Method | Path | Response |
| --- | --- | --- |
| `GET` | `/api/projects` | `200 Project[]` |
| `GET` | `/api/about` | `200 AboutData`; `404 { error: 'NOT_FOUND' }` if the row does not exist |

### Admin auth routes

| Method | Path | Behavior |
| --- | --- | --- |
| `GET` | `/api/admin/session` | `200 { authenticated: boolean, canRegister: boolean }`; `canRegister` is true only while `ADMIN_SETUP_TOKEN` is set |
| `POST` | `/api/admin/passkeys/register/options` | Body `{ token, label }`. Returns WebAuthn registration options |
| `POST` | `/api/admin/passkeys/register/verify` | Body `{ token, response }`. Verifies, stores the passkey with its label, starts a session |
| `POST` | `/api/admin/login/options` | Returns authentication options listing the stored passkeys; `404 { error: 'NOT_FOUND' }` when none exist |
| `POST` | `/api/admin/login/verify` | Body `{ response }`. Verifies against the stored passkey, updates `counter` and `last_used_at`, starts a session |
| `POST` | `/api/admin/logout` | Deletes the session row and clears the cookie; `204` |

Registration rules:

- With no `ADMIN_SETUP_TOKEN` configured, both register routes return `404 { error: 'NOT_FOUND' }`.
- A wrong token returns `403 { error: 'FORBIDDEN' }`. The comparison is constant-time.
- Registration options use `attestationType: 'none'`, `residentKey: 'preferred'`,
  `userVerification: 'preferred'`, a fixed user name `admin`, and exclude already registered
  passkeys.

Challenges:

- Each options call creates a challenge kept in API memory for 5 minutes, keyed by a random ID
  sent in an `HttpOnly`, `SameSite=Strict` cookie `challenge_id` (also `Secure` in production)
  scoped to `/api/admin`.
- A challenge is single-use: verify deletes it whether verification succeeds or not. A missing,
  expired or reused challenge returns `400 { error: 'INVALID_INPUT' }`.
- An API restart drops pending challenges; the owner starts the login again.

### Admin content routes

All require a valid session; otherwise `401 { error: 'UNAUTHORIZED' }`.

| Method | Path | Behavior |
| --- | --- | --- |
| `POST` | `/api/admin/projects` | Body `ProjectInput`; `201 Project` |
| `PUT` | `/api/admin/projects/:id` | Body `ProjectInput`; `200 Project`; `404` if unknown |
| `DELETE` | `/api/admin/projects/:id` | `204`; `404` if unknown |
| `PUT` | `/api/admin/about` | Body `AboutData`; `200 AboutData` (upsert of row `1`) |

A malformed `:id` (not a UUID) returns `404 { error: 'NOT_FOUND' }`.

### Sessions and cookies

- Token: 32 random bytes, base64url. Stored only as its hex SHA-256 in `sessions.id_hash`.
- Cookie name: `__Host-session` when `WEBAUTHN_ORIGIN` is `https`, otherwise `session`.
- Attributes: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` 7 days, `Secure` when `https`, no
  `Domain`.
- A session is valid while `expires_at` is in the future; expired rows are deleted when found.
- In production the cookie is set by `api.<domain>` and sent by the web app on `<domain>` with
  `credentials: 'include'`; both share the registrable domain, so the request is same-site.
  Locally everything goes through the Vite proxy on `localhost:3000`.

### CSRF, CORS and limits

- CORS keeps the `ALLOWED_ORIGINS` allow-list and adds `credentials: true`, allowed methods
  `GET`, `POST`, `PUT`, `DELETE`, and header `Content-Type`.
- Every `POST`, `PUT` and `DELETE` under `/api/admin` requires an `Origin` header exactly equal
  to one of `ALLOWED_ORIGINS`; otherwise `403 { error: 'FORBIDDEN' }`.
- Request bodies with content must be `application/json`; body limit 64 KB as for chat.
- Auth routes (`register/*`, `login/*`) share a separate per-IP limiter: 10 requests per rolling
  15 minutes, `429 { error: 'RATE_LIMITED' }` with `Retry-After`.
- Logs record route, status and latency only; never tokens, cookies, setup tokens or passkey
  data.

### Environment

Added to the spec 001 table:

| Name | Example | Required | Secret |
| --- | --- | --- | --- |
| `DATABASE_URL` | Neon connection string | yes | yes |
| `ADMIN_SETUP_TOKEN` | a random string of at least 32 characters | no (registration closed when unset) | yes |
| `WEBAUTHN_RP_ID` | `yourdomain.dev`; locally `localhost` | yes | no |
| `WEBAUTHN_ORIGIN` | `https://yourdomain.dev`; locally `http://localhost:3000` | yes | no |

A set `ADMIN_SETUP_TOKEN` shorter than 32 characters fails startup validation.

### Startup, migrations and seed

- On start the API validates env, connects with `drizzle-orm/bun-sql`, applies pending
  migrations from `apps/api/drizzle/`, then serves. A connection or migration failure exits
  with a clear message that contains no connection string.
- Scripts in `apps/api/package.json`, also exposed at the root:
  - `db:generate`: `drizzle-kit generate` from `src/db/schema.ts`.
  - `db:seed`: inserts the sample projects and About (today's `DEFAULT_PROJECTS` and
    `DEFAULT_ABOUT`) only when `projects` and `about` are both empty; otherwise prints that it
    skipped and changes nothing.

## Web app (`apps/web`)

### Services

`services/cms.ts` is deleted. Network code stays in `services/`.

- `services/content.ts`:
  - `wakeApi(): Promise<void>` — `GET /api/health`, never throws. Replaces `wakeChatApi`.
  - `getProjects(): Promise<Project[]>` and `getAbout(): Promise<AboutData>` through
    `hc<AppType>`; non-2xx responses and network failures throw `ApiError` with the body's
    code, or `UPSTREAM_ERROR`.
- `services/admin.ts`, all requests with `credentials: 'include'`:
  - `getSession(): Promise<{ authenticated: boolean; canRegister: boolean }>`
  - `registerPasskey(token: string, label: string): Promise<void>` using
    `startRegistration` from `@simplewebauthn/browser`
  - `loginWithPasskey(): Promise<void>` using `startAuthentication`
  - `logout(): Promise<void>`
  - `createProject`, `updateProject`, `deleteProject`, `saveAbout`
  - A cancelled browser prompt throws `ApiError('AUTH_CANCELLED')`; other failures throw
    `ApiError` with the API code.
- `fetch` is injectable in both for tests.

`App.tsx` calls `wakeApi()` once on load. `TerminalChat` no longer wakes the API itself; its
`BOOTING SYSTEM_99...` header is removed and it shows `UPLINK_ESTABLISHED` throughout.

### Projects and About

- While loading, after an 800 ms delay, show `> WAKING UP ARCHIVE SERVICE...` in the existing
  terminal style; a warm API never shows it.
- On failure, or after 90 seconds without a response, show `ERR: ARCHIVE_OFFLINE.` and a
  `RETRY` button that repeats the request.
- An empty project list, or `GET /api/about` returning `NOT_FOUND`, shows `NO_RECORDS_FOUND.`
- No bundled fallback content.

### Admin panel

`components/Admin.tsx` becomes a small entry that renders `components/admin/AdminGate.tsx`:

- `AdminGate.tsx`: calls `getSession()`; shows `PasskeyRegister` when `canRegister` is true and
  the owner chooses to register, `PasskeyLogin` when not authenticated, `ContentEditor` when
  authenticated. While checking, it shows the same waking-up message as the public pages.
- `PasskeyLogin.tsx`: the existing `RESTRICTED_AREA` box with one `AUTHENTICATE` button; when
  `canRegister` is true it also shows a `REGISTER_PASSKEY` link.
- `PasskeyRegister.tsx`: fields `SETUP_TOKEN` and `DEVICE_LABEL`, button `REGISTER`.
- `ContentEditor.tsx`: the existing project and About editor without the project ID field and
  with a numeric `ORDER` field; buttons for add, edit, delete, save and `LOGOUT`.
  `SEED_DATABASE` and `TEST_CONNECTION` are removed.
- Error lines in the existing red style: `UNAUTHORIZED` returns to the login screen;
  `AUTH_CANCELLED` shows `AUTH_CANCELLED.`; other codes show `ERR: <CODE>`.

### Configuration

No new web env values. `VITE_API_URL` keeps its spec 001 meaning.

## Dependencies

All pinned exactly. This spec is the principle 1 approval for them and for Neon.

| Package | Workspace | Why |
| --- | --- | --- |
| `drizzle-orm` | api | Schema and queries; `bun-sql` and `pglite` drivers are built in |
| `drizzle-kit` | api (dev) | SQL migration generation |
| `@simplewebauthn/server` | api | Passkey options and verification |
| `@simplewebauthn/browser` | web | Passkey prompts |
| `@electric-sql/pglite` | api (dev) | In-memory Postgres for tests |

Removed: `firebase`.

## Deployment

- `render.yaml` adds `DATABASE_URL` and `ADMIN_SETUP_TOKEN` as `sync: false`, and
  `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN` as `sync: false` (set per domain).
- Owner checklist, added to the README:
  1. Create a Neon project (free plan) and a `dev` branch; put the `dev` connection string in
     `apps/api/.env.local` and the main branch's in Render's `DATABASE_URL`.
  2. Run `bun run db:seed` once against each database.
  3. Set `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN` on Render to the site's domain and origin.
  4. Set `ADMIN_SETUP_TOKEN`, open the Admin panel, register a passkey per device, then remove
     the token and redeploy.
  5. Recovery: set a new token, register, remove it again.
  6. Delete the Firebase project when the new admin works.

## Constitution impact

- Principle 1 (simple stack): the stack line replaces "Firebase for content until spec 002"
  with "Neon Postgres via Drizzle for content; passkey (WebAuthn) admin login". This spec
  approves the packages above and the Neon service.
- Principle 3: unchanged in meaning; content and admin calls live in `apps/web/services/` and
  `apps/api`.
- Principle 5 (user data): write access to content is enforced by API sessions and covered by
  tests, not by Firestore rules; secrets now include `DATABASE_URL` and `ADMIN_SETUP_TOKEN`.

`AGENTS.md`, `MEMORY.md` and `README.md` are updated for the new data layer, commands and
setup. MEMORY's known issues about Firestore rules and "any signed-in user is admin" are
removed.

## Testing

All with `bun test`: no network, no keys, no packages beyond those listed above.

| File | Checks |
| --- | --- |
| `packages/shared` content schema tests | Accept valid `ProjectInput` and `AboutData`; reject each limit's boundary + 1, non-`http(s)` links, non-integer `sortOrder` |
| `apps/api` data layer tests (PGlite with the real migrations) | Project list order; create, update, delete, unknown ID; About read, upsert, missing row; seed inserts once and skips when content exists |
| `apps/api` session tests | Create returns a token whose hash, not the token, is stored; lookup by token; expired session rejected and deleted; logout deletes |
| `apps/api` passkey tests (SimpleWebAuthn verify functions injected and faked) | Options store a single-use challenge with 5-minute expiry; reused, expired or missing challenge → 400; register without configured token → 404; wrong token → 403; successful register stores the passkey and sets the session cookie; login updates `counter` and `last_used_at`; login with no passkeys → 404 |
| `apps/api` route tests (`app.request()`) | Public routes; every admin content route → 401 without a session; admin write with missing or foreign `Origin` → 403; invalid body → 400; unknown or malformed ID → 404; cookie attributes for `http` and `https` origins; auth limiter → 429 with `Retry-After`; logs contain no token, cookie or setup token |
| `apps/api` env tests | New variables validated; short `ADMIN_SETUP_TOKEN` rejected; errors name variables, never values |
| `apps/web/services` tests (fake `fetch`) | Content client maps responses and errors; admin client sends `credentials: 'include'`, maps errors, maps a cancelled prompt to `AUTH_CANCELLED` |
| `apps/web/tests/` | No `firebase` in any `package.json`; built bundle contains none of `DATABASE_URL`, `ADMIN_SETUP_TOKEN`, `firebaseapp.com` |

Manual end-to-end check in a passkey-capable browser: register with the token, log out, log in
with the passkey, create, edit and delete a project, edit About, confirm the public pages show
the changes, remove the token and confirm registration is closed.

## Acceptance criteria

1. No Firebase code, config or dependency remains in the repository.
2. Projects and About load from the API and show the waking-up message during a cold start.
3. Passkey registration works only with the correct setup token and is closed when it is unset.
4. Passkey login, admin edits and logout work end to end; every admin route rejects requests
   without a valid session.
5. The seed loads the sample content into an empty database and changes nothing otherwise.
6. `bun test`, `bun run typecheck` and `bun run build` pass from the repo root.
7. The constitution, `AGENTS.md`, `MEMORY.md`, `README.md` and `render.yaml` reflect the new
   setup.
