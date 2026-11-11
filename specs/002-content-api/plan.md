# Content API, Passkey Admin and Firebase Removal Implementation Plan

> Amended 2026-11-10: passkey tasks superseded by the password login in spec 002's amendment.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve projects and About from the Hono API backed by Neon Postgres via Drizzle, protect admin writes with passkey sessions, and remove Firebase.

**Architecture:** `apps/api` gains a Drizzle data layer (`src/db/`), a content repository, a session store, an in-memory challenge store and a passkey service with an injectable verifier; Hono sub-apps for public content and admin routes are mounted into the existing `createApp(deps)`. `apps/web` replaces `services/cms.ts` with `services/content.ts` and `services/admin.ts` and splits the Admin panel into focused components. Shared zod schemas and zod-free types live in `packages/shared`.

**Tech Stack:** Bun workspaces, Hono 4.13.17, Drizzle (`drizzle-orm`, `drizzle-kit`), Neon Postgres via `drizzle-orm/bun-sql`, PGlite via `drizzle-orm/pglite` for tests, `@simplewebauthn/server` and `@simplewebauthn/browser`, zod 4, React 19, `bun test`.

**Spec:** `specs/002-content-api/spec.md`

## Global Constraints

- Bun only; one root `bun.lock`; exact pins via `bunfig.toml`.
- New packages are only `drizzle-orm` (api), `drizzle-kit` (api dev), `@simplewebauthn/server` (api), `@simplewebauthn/browser` (web), `@electric-sql/pglite` (api dev). `firebase` is removed.
- Tests: `bun test`, no network, no keys, no Docker.
- Error bodies are `{ error: CODE }` with `CODE` in `INVALID_INPUT | RATE_LIMITED | UPSTREAM_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT`.
- Session: 32 random bytes base64url token; only hex SHA-256 stored; 7 days; cookie `__Host-session` when `WEBAUTHN_ORIGIN` is `https`, else `session`; `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `https`, no `Domain`.
- Challenges: in memory, 5 minutes, single-use, keyed by `challenge_id` cookie (`HttpOnly`, `SameSite=Strict`, `Path=/api/admin`, `Secure` when `https`).
- Auth routes (`register/*`, `login/*`): 10 requests per rolling 15 minutes per IP.
- Admin `POST`/`PUT`/`DELETE`: `Origin` must exactly equal one of `ALLOWED_ORIGINS`, else `403 FORBIDDEN`.
- `ADMIN_SETUP_TOKEN` unset → register routes `404 NOT_FOUND`; wrong → `403 FORBIDDEN` (constant-time compare); set but shorter than 32 chars → startup fails.
- Web copy, verbatim: `> WAKING UP ARCHIVE SERVICE...` (after 800 ms), `ERR: ARCHIVE_OFFLINE.` + `RETRY` (on failure or after 90 s), `NO_RECORDS_FOUND.`, `AUTH_CANCELLED.`, `ERR: <CODE>`.
- Logs never contain tokens, cookies, setup tokens, passkey data or connection strings.
- No code comments. English everywhere. Feature branch `feat/content-api` from `docs/spec-002-content-api`.

## Review Focus

1. A project saved with an empty `link` field in the editor must be stored as `null` and render as a disabled link, not `href="#"` that jumps the page — test in Task 1 (schema maps `""` to `null`) and Task 8 (render).
2. Two browser tabs: logging out in one must make the next admin write in the other return `UNAUTHORIZED` and show the login screen, not a raw error — test in Task 6 (write after logout → 401) and Task 7 (`UNAUTHORIZED` maps to `ApiError('UNAUTHORIZED')`).
3. A passkey from a different site (credential ID not in `passkeys`) must fail login with `400 INVALID_INPUT` and consume the challenge, not throw a 500 — test in Task 5.
4. `PUT /api/admin/projects/:id` with a non-UUID ID must be `404`, not a Postgres cast error 500 — test in Task 3 (repository returns `null`) and Task 6 (route).
5. The seed command run twice in a row, or against a database where only `about` exists, must not duplicate rows — test in Task 3.

---

### Task 1: Shared content schemas and types

**Files:**
- Create: `packages/shared/src/content.ts`, `packages/shared/src/content-types.ts`
- Modify: `packages/shared/src/limits.ts`, `packages/shared/src/index.ts`, `packages/shared/package.json` (add `"./content-types"` export), `apps/web/types.ts`
- Test: `packages/shared/src/content.test.ts`

**Interfaces:**
- Produces from `@portfolio/shared/content-types` (zod-free):
  - `type Project = { id: string; title: string; description: string; tags: string[]; link: string | null; year: string; sortOrder: number }`
  - `type ProjectInput = Omit<Project, 'id'>`
  - `type AboutData = { bio: string[]; skills: string[] }`
  - `type SessionState = { authenticated: boolean; canRegister: boolean }`
- Produces from `@portfolio/shared/limits`: `type ApiErrorCode = ChatErrorCode | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT'`; `type ApiErrorBody = { error: ApiErrorCode }`.
- Produces from `@portfolio/shared`: `projectInputSchema`, `aboutSchema` (zod).

- [ ] **Step 1: Write the failing tests** in `content.test.ts`:
  - a valid `ProjectInput` parses, with `title` and `description` trimmed;
  - `link: ''` parses to `null`; `link: 'ftp://x'` and `link: 'notaurl'` fail; `link: 'https://a.dev/x'` passes;
  - `title` of 121 chars fails, 120 passes;
  - `description` of 2001 chars fails;
  - 21 tags fail; a 41-char tag fails;
  - `year` of 21 chars fails;
  - `sortOrder: 1.5` and `sortOrder: 1001` fail, `-1000` passes;
  - `aboutSchema`: 11 bio paragraphs fail; a 2001-char paragraph fails; 51 skills fail; an 81-char skill fails; `{ bio: [], skills: [] }` passes.

- [ ] **Step 2: Run** `bun test packages/shared` — expect FAIL (module not found).

- [ ] **Step 3: Implement** `content-types.ts` (types only) and `content.ts` (`projectInputSchema`, `aboutSchema` with the spec's limits; `link` as `z.union([z.literal('').transform(() => null), z.null(), z.url({ protocol: /^https?$/ })])`). Add `ApiErrorCode`/`ApiErrorBody` to `limits.ts`, re-export `content` from `index.ts`, add the `./content-types` export. In `apps/web/types.ts` replace the local `Project` and `AboutData` with re-exports from `@portfolio/shared/content-types`.

- [ ] **Step 4: Run** `bun test packages/shared && bun run typecheck` — expect PASS. Typecheck errors in web components caused by `link: string | null` or the new `sortOrder` are fixed with the smallest type-only change (they are rewritten in Tasks 8–9).

- [ ] **Step 5: Commit** `feat: add shared content schemas and API error codes`.

---

### Task 2: Database schema, migrations and test database

**Files:**
- Create: `apps/api/src/db/schema.ts`, `apps/api/src/db/client.ts`, `apps/api/src/db/test-db.ts`, `apps/api/drizzle.config.ts`, `apps/api/drizzle/` (generated)
- Modify: `apps/api/package.json` (deps, scripts `db:generate`, `db:seed`), root `package.json` (scripts `db:generate`, `db:seed` forwarding with `bun --filter @portfolio/api`)
- Test: `apps/api/src/db/schema.test.ts`

**Interfaces:**
- Produces:
  - Drizzle tables `projects`, `about`, `passkeys`, `sessions` with the spec's columns (TS names camelCase, SQL names snake_case).
  - `type Db = PgDatabase<any, typeof schema>` (exported from `client.ts`), usable with both drivers.
  - `connectDb(url: string): Promise<Db>` — `drizzle-orm/bun-sql`, then `migrate(db, { migrationsFolder })` with the folder resolved from `import.meta.dir`.
  - `createTestDb(): Promise<Db>` — new in-memory `PGlite`, `drizzle-orm/pglite`, same migrations.

- [ ] **Step 1: Add dependencies** `bun add drizzle-orm @simplewebauthn/server --cwd apps/api` and `bun add -d drizzle-kit @electric-sql/pglite --cwd apps/api`.

- [ ] **Step 2: Write the failing test** `schema.test.ts`: on `createTestDb()`, inserting a project with only required fields returns a row with a UUID `id`, `tags` `[]`, `sortOrder` `0`, `link` `null`; inserting an `about` row with `id: 2` fails (check constraint); inserting two `sessions` with the same `idHash` fails.

- [ ] **Step 3: Run** `bun test apps/api/src/db` — expect FAIL.

- [ ] **Step 4: Implement** `schema.ts`, `drizzle.config.ts` (`dialect: 'postgresql'`, `schema: './src/db/schema.ts'`, `out: './drizzle'`), then run `bun run db:generate` from `apps/api` and commit the generated SQL. Implement `client.ts` and `test-db.ts`.

- [ ] **Step 5: Run** `bun test apps/api/src/db && bun run typecheck` — expect PASS.

- [ ] **Step 6: Commit** `feat: add Drizzle schema, migrations and PGlite test database`.

---

### Task 3: Content repository and seed

**Files:**
- Create: `apps/api/src/content/repository.ts`, `apps/api/src/content/sample-data.ts`, `apps/api/src/content/seed.ts`, `apps/api/src/scripts/seed.ts`
- Test: `apps/api/src/content/repository.test.ts`, `apps/api/src/content/seed.test.ts`

**Interfaces:**
- Consumes: `Db`, `createTestDb` (Task 2); `Project`, `ProjectInput`, `AboutData` (Task 1).
- Produces:
  - `createContentRepository(db: Db): ContentRepository` with `listProjects(): Promise<Project[]>`, `createProject(input: ProjectInput): Promise<Project>`, `updateProject(id: string, input: ProjectInput): Promise<Project | null>`, `deleteProject(id: string): Promise<boolean>`, `getAbout(): Promise<AboutData | null>`, `saveAbout(data: AboutData): Promise<AboutData>`
  - `seedContent(db: Db): Promise<'seeded' | 'skipped'>`
  - `SAMPLE_PROJECTS: ProjectInput[]` and `SAMPLE_ABOUT: AboutData` (today's `DEFAULT_PROJECTS` without `id`, `link: '#'` → `null`, `sortOrder` 0, 1, 2; today's `DEFAULT_ABOUT`)

- [ ] **Step 1: Write the failing tests**:
  - list orders by `sortOrder` asc then `createdAt` desc (three inserts with sort 1, 0, 0 → the two 0s newest first, then 1);
  - update of an existing ID returns the new values and bumps `updatedAt`; update of a random UUID returns `null`; update and delete with `'not-a-uuid'` return `null`/`false` without throwing;
  - delete returns `true` once, then `false`;
  - `getAbout()` is `null` on an empty DB; `saveAbout` twice leaves one row with the second value;
  - `seedContent` on empty → `'seeded'` with 3 projects and About; second call → `'skipped'` and still 3 projects; with only an `about` row present → `'skipped'` and 0 projects.

- [ ] **Step 2: Run** `bun test apps/api/src/content` — expect FAIL.

- [ ] **Step 3: Implement** the repository (UUID check with a regex before querying), sample data and `seedContent` (skips if either table has any row; inserts in one transaction). `scripts/seed.ts` reads `DATABASE_URL` from env, calls `connectDb` and `seedContent`, prints `seeded` or `skipped`, exits 1 with a message without the URL on error. Wire `db:seed` to it.

- [ ] **Step 4: Run** `bun test apps/api/src/content && bun run typecheck` — expect PASS.

- [ ] **Step 5: Commit** `feat: add content repository and idempotent seed`.

---

### Task 4: Sessions, challenges, rate-limit windows and env

**Files:**
- Create: `apps/api/src/auth/sessions.ts`, `apps/api/src/auth/challenges.ts`, `apps/api/src/auth/cookies.ts`
- Modify: `apps/api/src/chat/rate-limit.ts`, `apps/api/src/env.ts`, `apps/api/.env.example`
- Test: `apps/api/src/auth/sessions.test.ts`, `apps/api/src/auth/challenges.test.ts`, `apps/api/src/chat/rate-limit.test.ts`, `apps/api/src/env.test.ts`

**Interfaces:**
- Produces:
  - `createSessionStore(db: Db, opts?: { now?: () => number }): SessionStore` with `create(): Promise<string>` (returns token), `isValid(token: string): Promise<boolean>`, `destroy(token: string): Promise<void>`
  - `hashToken(token: string): string` (hex SHA-256)
  - `type ChallengeEntry = { challenge: string; label?: string }`
  - `createChallengeStore(opts?: { now?: () => number; ttlMs?: number }): ChallengeStore` with `put(entry: ChallengeEntry): string` (returns ID), `take(id: string): ChallengeEntry | null` (deletes; `null` if missing or expired)
  - `sessionCookieName(origin: string): '__Host-session' | 'session'`, `cookieSecure(origin: string): boolean`
  - `createRateLimiter(opts?: { now?: () => number; windows?: { ms: number; max: number }[] })` — default windows `[{ ms: 60_000, max: 10 }, { ms: 86_400_000, max: 60 }]`
  - `ApiEnv` gains `databaseUrl: string`, `adminSetupToken?: string`, `webauthnRpId: string`, `webauthnOrigin: string`

- [ ] **Step 1: Write the failing tests**:
  - sessions: `create()` returns a 43-char base64url token; the `sessions` row's `idHash` equals `hashToken(token)` and no column contains the token; `isValid` true; after 7 days + 1 ms (fake clock) `isValid` false and the row is gone; `destroy` makes it false;
  - challenges: `take(put({ challenge: 'c', label: 'Mac' }))` → `{ challenge: 'c', label: 'Mac' }`; a second `take` → `null`; after 5 min + 1 ms → `null`; unknown ID → `null`;
  - rate limit: existing tests updated to the `windows` option; new test with `[{ ms: 900_000, max: 10 }]` blocks the 11th call with `retryAfterSeconds` 900 and allows again after 15 minutes;
  - env: the four new variables parse; `ADMIN_SETUP_TOKEN` of 31 chars fails naming the variable; empty `ADMIN_SETUP_TOKEN` → `undefined`; missing `DATABASE_URL` fails without printing values;
  - cookies: `sessionCookieName('https://a.dev')` → `'__Host-session'`, `('http://localhost:3000')` → `'session'`.

- [ ] **Step 2: Run** `bun test apps/api` — expect the new tests to FAIL.

- [ ] **Step 3: Implement.** Token via `crypto.getRandomValues` (32 bytes) → base64url; hash via `new Bun.CryptoHasher('sha256')`. Update the chat's `createRateLimiter()` call to keep its current defaults. Add the four names to `.env.example`.

- [ ] **Step 4: Run** `bun test apps/api && bun run typecheck` — expect PASS.

- [ ] **Step 5: Commit** `feat: add session store, challenge store and configurable rate-limit windows`.

---

### Task 5: Passkey service

**Files:**
- Create: `apps/api/src/auth/passkeys.ts`
- Test: `apps/api/src/auth/passkeys.test.ts`

**Interfaces:**
- Consumes: `Db` (Task 2); `ChallengeStore`, `SessionStore` (Task 4).
- Produces:
  - `type WebAuthnVerifier = { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse }` (the four `@simplewebauthn/server` functions; real ones by default, fakes in tests)
  - `createPasskeyService(deps: { db: Db; challenges: ChallengeStore; rpId: string; origin: string; verifier?: WebAuthnVerifier }): PasskeyService` with:
    - `registrationOptions(label: string): Promise<{ options: unknown; challengeId: string }>`
    - `register(challengeId: string, response: unknown): Promise<'ok' | 'invalid'>` (the label comes from the stored challenge entry)
    - `loginOptions(): Promise<{ options: unknown; challengeId: string } | 'none'>`
    - `login(challengeId: string, response: { id: string }): Promise<'ok' | 'invalid'>`
  - `rpName` is `'retroterminal-portfolio'`; registration user name `'admin'`; `attestationType: 'none'`, `residentKey: 'preferred'`, `userVerification: 'preferred'`; `excludeCredentials` and `allowCredentials` from stored passkeys.

- [ ] **Step 1: Write the failing tests** with a fake verifier:
  - `registrationOptions('MacBook')` passes `rpID`, user name `admin`, existing passkeys as `excludeCredentials`, and stores the returned challenge with the label;
  - `register` with the stored challenge and a fake `{ verified: true, registrationInfo: { credential: { id, publicKey, counter: 0, transports: ['internal'] } } }` inserts a `passkeys` row with label `'MacBook'`; the challenge is consumed (a second call → `'invalid'`);
  - `register` with a fake `{ verified: false }` or a thrown error → `'invalid'`, no row, challenge consumed;
  - expired challenge (fake clock) → `'invalid'` without calling the verifier;
  - `loginOptions` with no passkeys → `'none'`;
  - `login` with an unknown credential ID → `'invalid'` and the challenge consumed;
  - `login` success updates `counter` to `newCounter` and sets `lastUsedAt`;
  - `verifyRegistrationResponse`/`verifyAuthenticationResponse` receive `expectedOrigin` and `expectedRPID` from deps.

- [ ] **Step 2: Run** `bun test apps/api/src/auth/passkeys.test.ts` — expect FAIL.

- [ ] **Step 3: Implement.** Store `publicKey` as bytes and `counter` as a number; never log verifier errors.

- [ ] **Step 4: Run** `bun test apps/api/src/auth && bun run typecheck` — expect PASS.

- [ ] **Step 5: Commit** `feat: add passkey registration and login service`.

---

### Task 6: Content and admin routes, startup wiring

**Files:**
- Create: `apps/api/src/routes/content.ts`, `apps/api/src/routes/admin.ts`, `apps/api/src/auth/middleware.ts`
- Modify: `apps/api/src/app.ts`, `apps/api/src/index.ts`, `apps/api/src/app.test.ts` (setup helper only)
- Test: `apps/api/src/routes/content.test.ts`, `apps/api/src/routes/admin.test.ts`

**Interfaces:**
- Consumes: Tasks 3–5.
- Produces:
  - `AppDeps` gains `content: ContentRepository`, `sessions: SessionStore`, `passkeys: PasskeyService`, `authLimiter: RateLimiter`, `adminSetupToken?: string`, `webauthnOrigin: string`.
  - Routes exactly as the spec's tables, mounted with `.route()` on the chained app so `AppType` includes them.
  - `requireSession` and `requireSameOrigin(allowedOrigins)` middleware.

- [ ] **Step 1: Write the failing tests** (`app.request()`, `createTestDb()`, real stores, fake verifier):
  - `GET /api/projects` returns seeded order; `GET /api/about` → 404 `NOT_FOUND` on empty DB, 200 after `saveAbout`;
  - `GET /api/admin/session`: `{ authenticated: false, canRegister: false }` with no token configured; `canRegister: true` when configured; `authenticated: true` with a valid cookie;
  - register routes: no token configured → 404; wrong token → 403; correct token → options then verify → 200 with a `Set-Cookie` for `session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=604800`, no `Domain`); with `webauthnOrigin: 'https://a.dev'` the name is `__Host-session` and `Secure` is present;
  - login: no passkeys → 404; verify without the `challenge_id` cookie → 400;
  - every admin content route without a cookie → 401; with an expired session → 401;
  - admin `POST` with no `Origin` → 403; with `Origin: https://evil.dev` → 403; with an allowed origin and a session → proceeds;
  - `POST /api/admin/projects` invalid body → 400; valid → 201 with an `id`; `PUT` unknown UUID → 404; `PUT /api/admin/projects/not-a-uuid` → 404; `DELETE` → 204 then 404;
  - after `POST /api/admin/logout` (204), a write with the old cookie → 401;
  - 11 `POST /api/admin/login/options` from one IP in 15 minutes → 429 with `Retry-After`;
  - CORS preflight from an allowed origin for `PUT` returns `access-control-allow-credentials: true`;
  - logs contain neither the session token, the setup token nor `challenge_id` values.

- [ ] **Step 2: Run** `bun test apps/api/src/routes` — expect FAIL.

- [ ] **Step 3: Implement** with `hono/cookie` (`getCookie`, `setCookie`, `deleteCookie`). Admin routes with a body use `bodyLimit` 64 KB and reject a non-`application/json` `Content-Type` with `400 INVALID_INPUT` (add a test: `PUT /api/admin/about` with `text/plain` → 400). Setup-token comparison with `crypto.timingSafeEqual` on equal-length buffers (different lengths → 403). Admin JSON bodies are validated with `validator('json', …)` and the shared schemas. In `index.ts`: `connectDb(env.databaseUrl)` before serving; on failure print `Database connection or migration failed` and exit 1.

- [ ] **Step 4: Run** `bun test apps/api && bun run typecheck` — expect PASS.

- [ ] **Step 5: Commit** `feat: add content and passkey admin routes`.

---

### Task 7: Web content and admin services

**Files:**
- Create: `apps/web/services/content.ts`, `apps/web/services/admin.ts`, `apps/web/services/api-error.ts`
- Modify: `apps/web/services/chat.ts` (remove `wakeChatApi`), `apps/web/package.json`
- Test: `apps/web/services/content.test.ts`, `apps/web/services/admin.test.ts`

**Interfaces:**
- Consumes: `AppType` (type-only), `Project`, `ProjectInput`, `AboutData`, `SessionState`, `ApiErrorCode`.
- Produces:
  - `class ApiError extends Error { code: ApiErrorCode | 'AUTH_CANCELLED' }`
  - `content.ts`: `createContentClient({ baseUrl, fetch? })` and default-bound `wakeApi(): Promise<void>`, `getProjects(): Promise<Project[]>`, `getAbout(): Promise<AboutData>`
  - `admin.ts`: `createAdminClient({ baseUrl, fetch?, webauthn? })` and default-bound `getSession(): Promise<SessionState>`, `registerPasskey(token: string, label: string): Promise<void>`, `loginWithPasskey(): Promise<void>`, `logout(): Promise<void>`, `createProject(input: ProjectInput): Promise<Project>`, `updateProject(id: string, input: ProjectInput): Promise<Project>`, `deleteProject(id: string): Promise<void>`, `saveAbout(data: AboutData): Promise<AboutData>`
  - `webauthn` defaults to `{ startRegistration, startAuthentication }` from `@simplewebauthn/browser`.

- [ ] **Step 1: Add** `bun add @simplewebauthn/browser --cwd apps/web`.

- [ ] **Step 2: Write the failing tests** (fake `fetch`, fake `webauthn`):
  - `getProjects` returns parsed JSON; a 502 body → `ApiError('UPSTREAM_ERROR')`; a network rejection → `ApiError('UPSTREAM_ERROR')`; a 404 on about → `ApiError('NOT_FOUND')`;
  - `wakeApi` resolves when `fetch` rejects;
  - every admin call passes `credentials: 'include'`;
  - `loginWithPasskey` posts options, calls `startAuthentication({ optionsJSON })`, posts the result to verify;
  - a `NotAllowedError` from `startAuthentication` or `startRegistration` → `ApiError('AUTH_CANCELLED')`;
  - a 401 on `updateProject` → `ApiError('UNAUTHORIZED')`.

- [ ] **Step 3: Run** `bun test apps/web/services` — expect FAIL.

- [ ] **Step 4: Implement.** Default clients are created lazily, as in `chat.ts`.

- [ ] **Step 5: Run** `bun test apps/web && bun run typecheck` — expect PASS.

- [ ] **Step 6: Commit** `feat: add web content and passkey admin clients`.

---

### Task 8: Public pages, wake on load and chat header

**Files:**
- Create: `apps/web/components/ArchiveStatus.tsx`, `apps/web/services/load-state.ts`
- Modify: `apps/web/App.tsx`, `apps/web/components/Projects.tsx`, `apps/web/components/About.tsx`, `apps/web/components/TerminalChat.tsx`
- Test: `apps/web/services/load-state.test.ts`

**Interfaces:**
- Consumes: `wakeApi`, `getProjects`, `getAbout`, `ApiError` (Task 7).
- Produces:
  - `load-state.ts`: `loadWithStatus<T>(load: () => Promise<T>, onStatus: (s: 'loading' | 'waking' | 'offline') => void, opts?: { wakeAfterMs?: number; timeoutMs?: number }): Promise<T | undefined>` — emits `'waking'` after `wakeAfterMs` (800) if unresolved, `'offline'` on rejection or after `timeoutMs` (90 000); `NOT_FOUND` resolves `undefined` instead of going offline.
  - `ArchiveStatus` renders the spec's copy for `'waking'` and `'offline'` (with a `RETRY` button calling `onRetry`).

- [ ] **Step 1: Write the failing tests** for `loadWithStatus` with fake timers: resolves at 100 ms → no `'waking'`; resolves at 1 s → `'waking'` emitted once; rejects → `'offline'`; never resolves → `'offline'` at 90 s; `ApiError('NOT_FOUND')` → resolves `undefined`.

- [ ] **Step 2: Run** `bun test apps/web/services/load-state.test.ts` — expect FAIL.

- [ ] **Step 3: Implement**, then:
  - `App.tsx` calls `wakeApi()` once in a mount effect.
  - `Projects` and `About` use `loadWithStatus` and `ArchiveStatus`; empty list or `undefined` About shows `NO_RECORDS_FOUND.`; a project with `link: null` renders the `ACCESS_SOURCE` control as a non-link element with reduced opacity.
  - `TerminalChat` drops the `booting` state and always shows `UPLINK_ESTABLISHED`.

- [ ] **Step 4: Run** `bun test && bun run typecheck && bun run build` — expect PASS.

- [ ] **Step 5: Commit** `feat: load public content from the API with waking-up states`.

---

### Task 9: Passkey Admin panel and Firebase removal

**Files:**
- Create: `apps/web/components/admin/AdminGate.tsx`, `apps/web/components/admin/PasskeyLogin.tsx`, `apps/web/components/admin/PasskeyRegister.tsx`, `apps/web/components/admin/ContentEditor.tsx`
- Modify: `apps/web/components/Admin.tsx` (renders `AdminGate` only), `apps/web/package.json`, `apps/web/tests/no-client-secrets.test.ts`
- Delete: `apps/web/services/cms.ts`

**Interfaces:**
- Consumes: Task 7 admin client; `ArchiveStatus` (Task 8); `projectInputSchema` is not imported in web (zod stays out of the bundle) — the editor relies on API `INVALID_INPUT`.

- [ ] **Step 1: Write the failing test** additions in `no-client-secrets.test.ts`: no `package.json` lists `firebase`; the built bundle contains none of `DATABASE_URL`, `ADMIN_SETUP_TOKEN`, `firebaseapp.com`.

- [ ] **Step 2: Run** `bun test apps/web/tests` — expect FAIL on `firebase`.

- [ ] **Step 3: Implement** the four components per the spec's Admin panel section, moving the existing editor markup from `Admin.tsx`'s `Dashboard` into `ContentEditor` without the ID field, `SEED_DATABASE`, `TEST_CONNECTION` and `SYS.NET` badge, adding an `ORDER` number input. `UNAUTHORIZED` from any call returns to `PasskeyLogin`. Delete `cms.ts`; `bun remove firebase --cwd apps/web`.

- [ ] **Step 4: Run** `bun install --frozen-lockfile && bun test && bun run typecheck && bun run build` — expect PASS; `git grep -n firebase -- apps packages` prints nothing.

- [ ] **Step 5: Commit** `feat: passkey admin panel and Firebase removal`.

---

### Task 10: Deploy config, constitution and docs

**Files:**
- Modify: `render.yaml`, `docs/constitution.md`, `AGENTS.md`, `MEMORY.md`, `README.md`

- [ ] **Step 1:** `render.yaml` adds `DATABASE_URL`, `ADMIN_SETUP_TOKEN`, `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN` as `sync: false`.
- [ ] **Step 2:** Constitution principles 1 and 5 per the spec's "Constitution impact".
- [ ] **Step 3:** `AGENTS.md` (stack, layout with `src/db`, `src/content`, `src/auth`, `src/routes`, commands `db:generate`, `db:seed`, Data section rewritten), `MEMORY.md` (spec 002 status; remove the Firestore-rules and any-signed-in-user issues; ≤ ~50 lines), `README.md` (owner checklist from the spec's Deployment section).
- [ ] **Step 4: Verify** `bun install --frozen-lockfile && bun test && bun run typecheck && bun run build && git grep -n -i firebase -- ':!specs' ':!MEMORY.md'` — tests, typecheck and build PASS; the grep prints nothing.
- [ ] **Step 5: Manual end-to-end check** (needs a Neon `dev` connection string in `apps/api/.env.local` and a passkey-capable browser; skip and say so if unavailable): `bun run db:seed`, set `ADMIN_SETUP_TOKEN`, `bun run dev`, register a passkey, log out, log in, create/edit/delete a project, edit About, confirm Projects and About show the changes, unset the token and confirm `REGISTER_PASSKEY` disappears.
- [ ] **Step 6: Commit** `docs: update constitution, guides and deploy config for the content API`.
