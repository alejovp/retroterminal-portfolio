# Monorepo and Provider-Agnostic Chatbot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the repo into a Bun workspaces monorepo whose new Hono API streams SYSTEM_99's
replies from any OpenAI-compatible provider, and remove the browser-side Gemini key.

**Architecture:** `apps/web` is the existing Vite app moved as-is; `apps/api` is a Bun + Hono
service built by a `createApp(deps)` factory so every dependency (provider, limiter, clock,
logger) is injectable in tests; `packages/shared` holds the zod request schema, error codes and
limits both sides import. The web app talks to the API through `hc<AppType>` and reads the reply
as a plain-text stream.

**Tech Stack:** Bun workspaces, Vite 6 + React 19 + TypeScript, Hono, `openai` SDK, zod,
`bun test`, Docker (`oven/bun`), Render, Cloudflare Pages.

**Spec:** `specs/001-monorepo-chatbot/spec.md`

## Global Constraints

- Bun for everything; no npm/yarn/pnpm; one `bun.lock` at the root; `bunfig.toml` keeps `install.exact = true`.
- New runtime dependencies are only `hono` (api, web), `openai` (api), `zod` (shared, api); all pinned exactly.
- Tests run with `bun test`: no network, no API keys, no other new packages.
- Limits: `MAX_TURNS = 10`, `MAX_MESSAGES = 20`, `MAX_USER_CHARS = 500`, `MAX_ASSISTANT_CHARS = 2000`.
- Rate limit: 10 requests per rolling minute and 60 per rolling 24 hours per client IP.
- Provider call: `stream: true`, `temperature: 0.4`, `max_tokens: 400`.
- Error codes: `INVALID_INPUT` (400), `RATE_LIMITED` (429 + `Retry-After`), `UPSTREAM_ERROR` (502).
- Terminal lines, verbatim: `ERR: INPUT_REJECTED.`, `ERR: RATE_LIMIT_EXCEEDED. TRY AGAIN SHORTLY.`, `ERR: CONNECTION_LOST. PLEASE RETRY.`, `ERR: CONNECTION_LOST.`, header `BOOTING SYSTEM_99...`.
- Logs never contain message content, knowledge text or the API key.
- Components never call `fetch` or import provider code; network code lives in `apps/web/services/` or `apps/api`.
- No code comments (working agreement). English everywhere.
- Work on a feature branch `feat/monorepo-chatbot` created from `docs/spec-001-monorepo`; never commit to `main`.

## Review Focus

1. A multi-byte character (accent, emoji) split across two network chunks must render intact, not as `�` — test in Task 7.
2. History containing the greeting, an empty streaming placeholder or `ERR:` lines must not be sent to the API (it would fail validation or confuse the model) — test in Task 7.
3. An assistant reply longer than 2,000 characters in history must be truncated client-side, not make every later message fail with `INVALID_INPUT` — test in Task 7.
4. A client that sends its own `X-Forwarded-For: 1.2.3.4, <real>` must still be limited by the real (last) address — test in Task 6.
5. The browser's CORS preflight (`OPTIONS /api/chat` with `Content-Type: application/json`) from an allowed origin must succeed before validation runs — test in Task 6.

---

### Task 1: Monorepo skeleton and move the web app

**Files:**
- Move (`git mv`): `index.html`, `index.tsx`, `App.tsx`, `index.css`, `types.ts`, `metadata.json`, `components/`, `services/`, `public/`, `tests/`, `vite.config.ts`, `tsconfig.json` → `apps/web/`
- Create: `apps/web/package.json`, `tsconfig.base.json`
- Modify: `package.json` (root), `apps/web/tsconfig.json`, `apps/web/vite.config.ts`

**Interfaces:**
- Produces: workspace `@portfolio/web` with scripts `dev`, `build`, `preview`, `typecheck`; root scripts `dev`, `build`, `typecheck`; `tsconfig.base.json` that every workspace extends.

- [ ] **Step 1: Create the branch**

Run: `git switch -c feat/monorepo-chatbot`

- [ ] **Step 2: Move the files** with one `git mv` per path listed above into `apps/web/`.

- [ ] **Step 3: Split the package manifests**
  - Root `package.json`: `"name": "retroterminal-portfolio"`, `"private": true`, `"workspaces": ["apps/*", "packages/*"]`, the existing `packageManager` and `engines`, devDependencies `@types/bun`, `@types/node`, `typescript`, and scripts `"dev": "bun --filter '*' dev"`, `"build": "bun --filter @portfolio/web build"`, `"typecheck": "bun --filter '*' typecheck"`.
  - `apps/web/package.json`: `"name": "@portfolio/web"`, `"private": true`, `"type": "module"`, all current runtime dependencies and the Vite/Tailwind/React-plugin devDependencies, scripts `dev`/`build`/`preview` as today plus `"typecheck": "tsc --noEmit"`.

- [ ] **Step 4: Shared tsconfig**
  - `tsconfig.base.json`: the current `compilerOptions` minus `paths`, `jsx` and `lib`, plus `"strict": true`.
  - `apps/web/tsconfig.json`: `"extends": "../../tsconfig.base.json"`, keeps `lib` (DOM), `jsx` and `paths` `{"@/*": ["./*"]}`.
  - `apps/web/vite.config.ts`: change `loadEnv(mode, '.', '')` to `loadEnv(mode, __dirname, '')`; the `@` alias already resolves relative to the file.

- [ ] **Step 5: Reinstall and fix strict-mode errors**

Run: `bun install && bun run typecheck`
Expected: install succeeds with a single root `bun.lock`. Fix any strict-mode type errors in moved files with the smallest type-only change (no behavior changes).

- [ ] **Step 6: Verify nothing else moved**

Run: `bun test && bun run build`
Expected: the existing font and page-load tests PASS (they resolve paths from `import.meta.dir`), and the build writes `apps/web/dist`.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "refactor: move the web app into a Bun workspaces monorepo"
```

---

### Task 2: Shared package

**Files:**
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`, `packages/shared/src/chat.ts`
- Test: `packages/shared/src/chat.test.ts`

**Interfaces:**
- Produces (from `@portfolio/shared`):
  - `MAX_TURNS = 10`, `MAX_MESSAGES = 20`, `MAX_USER_CHARS = 500`, `MAX_ASSISTANT_CHARS = 2000`
  - `chatMessageSchema` → `ChatMessageInput = { role: 'user' | 'assistant'; content: string }`
  - `chatRequestSchema` → `ChatRequest = { messages: ChatMessageInput[] }`
  - `type ChatErrorCode = 'INVALID_INPUT' | 'RATE_LIMITED' | 'UPSTREAM_ERROR'`
  - `type ChatErrorBody = { error: ChatErrorCode }`

- [ ] **Step 1: Scaffold** `@portfolio/shared` (`"exports": { ".": "./src/index.ts" }`, `typecheck` script, tsconfig extending the base), then `bun add zod --cwd packages/shared`.

- [ ] **Step 2: Write the failing tests** in `chat.test.ts`:

```ts
const user = (content: string) => ({ role: 'user' as const, content });
const assistant = (content: string) => ({ role: 'assistant' as const, content });
const ok = (messages: unknown[]) => chatRequestSchema.safeParse({ messages }).success;

test('accepts 20 alternating messages ending with user', () => {
  const msgs = Array.from({ length: 20 }, (_, i) => (i % 2 ? user('q') : assistant('a')));
  expect(ok(msgs)).toBe(true);
});
test('rejects 21 messages', () => expect(ok(Array.from({ length: 21 }, () => user('q')))).toBe(false));
test('rejects an empty list', () => expect(ok([])).toBe(false));
test('rejects a whitespace-only user message', () => expect(ok([user('   ')])).toBe(false));
test('accepts a 500-char user message', () => expect(ok([user('x'.repeat(500))])).toBe(true));
test('rejects a 501-char user message', () => expect(ok([user('x'.repeat(501))])).toBe(false));
test('rejects when the last message is from assistant', () => expect(ok([user('q'), assistant('a')])).toBe(false));
test('rejects an assistant message over 2000 chars', () => expect(ok([assistant('x'.repeat(2001)), user('q')])).toBe(false));
test('rejects an unknown role', () => expect(ok([{ role: 'system', content: 'x' }])).toBe(false));
```

- [ ] **Step 3: Run to see them fail**

Run: `bun test packages/shared`
Expected: FAIL, `chatRequestSchema` not exported.

- [ ] **Step 4: Implement `packages/shared/src/chat.ts`** and re-export from `index.ts`. User content is `z.string().trim().min(1).max(MAX_USER_CHARS)`; assistant content is `z.string().max(MAX_ASSISTANT_CHARS)`; the last-message rule is a `.refine` on the array.

- [ ] **Step 5: Run to see them pass**

Run: `bun test packages/shared && bun run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add shared chat schema, limits and error codes"
```

---

### Task 3: API package, environment and prompt

**Files:**
- Create: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/.env.example`, `apps/api/knowledge/portfolio.example.md`, `apps/api/src/env.ts`, `apps/api/src/chat/prompt.ts`
- Modify: `.gitignore` (add `apps/api/knowledge/portfolio.md`)
- Test: `apps/api/src/env.test.ts`, `apps/api/src/chat/prompt.test.ts`

**Interfaces:**
- Produces:
  - `type ApiEnv = { llmBaseUrl: string; llmApiKey: string; llmModel: string; knowledge: string; allowedOrigins: string[]; port: number }`
  - `loadEnv(source: Record<string, string | undefined>): Promise<ApiEnv>`; throws `Error` whose message names the missing or invalid variable, or the unreadable path. It never includes the value.
  - `buildSystemPrompt(knowledge: string): string`

- [ ] **Step 1: Scaffold** `@portfolio/api` (`"type": "module"`, `"exports": { ".": "./src/app.ts" }`, scripts `"dev": "bun --watch src/index.ts"`, `"start": "bun src/index.ts"`, `"typecheck": "tsc --noEmit"`, dependency `"@portfolio/shared": "workspace:*"`), then `bun add zod --cwd apps/api`. Write `.env.example` with the six names and examples from the spec's Environment table. Write `portfolio.example.md` with placeholder bio, experience, skills and projects sections that include the sentence `Placeholder knowledge: replace this file with the real portfolio.md.`

- [ ] **Step 2: Write the failing tests**

`env.test.ts` (write a temp knowledge file with `Bun.write` under `os.tmpdir()`):
- full valid source → `llmBaseUrl === 'https://openrouter.ai/api/v1'` when `LLM_BASE_URL` is absent, `port === 8080` when `PORT` is absent, `allowedOrigins` from `'https://a.dev, http://localhost:3000'` equals `['https://a.dev', 'http://localhost:3000']`, and `knowledge` equals the file contents;
- missing `LLM_API_KEY` → rejects with a message containing `LLM_API_KEY`;
- `CHAT_KNOWLEDGE_PATH` pointing to a missing file → rejects with a message containing `CHAT_KNOWLEDGE_PATH`;
- with `LLM_API_KEY: 'sk-secret-123'` and a missing `LLM_MODEL` → the error message does not contain `sk-secret-123`.

`prompt.test.ts`:
- `buildSystemPrompt('KNOWLEDGE_XYZ')` contains `SYSTEM_99`, `## About the owner` and `KNOWLEDGE_XYZ`, and `KNOWLEDGE_XYZ` appears after `## About the owner`.

- [ ] **Step 3: Run to see them fail**

Run: `bun test apps/api`
Expected: FAIL, modules not found.

- [ ] **Step 4: Implement `env.ts` and `prompt.ts`.**
  - `env.ts` validates with a zod object over the source, then reads the file with `Bun.file(path).text()`.
  - The persona text in `prompt.ts` is the existing SYSTEM_99 instruction from `services/gemini.ts` without the "If asked about the developer…" line, followed by the four grounding rules from the spec's pipeline step 4, then `## About the owner` and the knowledge.

- [ ] **Step 5: Run to see them pass**

Run: `bun test apps/api && bun run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add API env loading and SYSTEM_99 prompt builder"
```

---

### Task 4: Rate limiter

**Files:**
- Create: `apps/api/src/chat/rate-limit.ts`
- Test: `apps/api/src/chat/rate-limit.test.ts`

**Interfaces:**
- Produces:
  - `type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number }`
  - `type RateLimiter = { check(key: string): RateLimitResult; size(): number }`
  - `createRateLimiter(opts?: { now?: () => number; perMinute?: number; perDay?: number }): RateLimiter` (defaults 10 and 60)

- [ ] **Step 1: Write the failing tests** with a mutable fake clock `let t = 0; const now = () => t;`:
  - 10 checks at `t=0` are ok; the 11th is not, with `retryAfterSeconds === 60`;
  - after `t = 60_000` the next check is ok again;
  - 60 checks spread at 61 s intervals are ok; the 61st (still within 24 h of the first) is blocked with `retryAfterSeconds` equal to the seconds until the first one is 24 h old, rounded up;
  - different keys are independent;
  - a key whose last request is more than 24 h old is gone after the next `check` of any key (`size()` drops).

- [ ] **Step 2: Run to see them fail**

Run: `bun test apps/api/src/chat/rate-limit.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement.** Keep a `Map<string, number[]>` of request timestamps per key. On each check:
  1. Drop timestamps older than 24 h and delete keys that end up empty.
  2. Count the timestamps inside each window.
  3. If either limit is reached, block with `retryAfterSeconds = ceil((oldestInWindow + window - now) / 1000)`, taking the larger value when both windows are full.
  4. Otherwise record the request.

  Blocked requests are not recorded.

- [ ] **Step 4: Run to see them pass**

Run: `bun test apps/api/src/chat/rate-limit.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add in-memory per-IP rate limiter"
```

---

### Task 5: Provider interface and OpenAI adapter

**Files:**
- Create: `apps/api/src/chat/provider.ts`, `apps/api/src/chat/openai.ts`
- Test: `apps/api/src/chat/openai.test.ts`

**Interfaces:**
- Consumes: `ChatMessageInput` from `@portfolio/shared`.
- Produces:
  - `type ChatUsage = { inputTokens: number; outputTokens: number }`
  - `interface ChatProvider { stream(input: { system: string; messages: ChatMessageInput[]; onUsage?: (u: ChatUsage) => void }, signal: AbortSignal): AsyncIterable<string> }`
  - `createOpenAIProvider(opts: { baseURL: string; apiKey: string; model: string; client?: Pick<OpenAI, 'chat'> }): ChatProvider`

- [ ] **Step 1: Add the dependency**: `bun add openai --cwd apps/api`.

- [ ] **Step 2: Write the failing tests** with a fake `client` whose `chat.completions.create(body, options)` records its arguments and returns an async iterable of chunks:
  - the recorded body has `model: 'm'`, `stream: true`, `temperature: 0.4`, `max_tokens: 400`, `stream_options: { include_usage: true }`, and `messages[0]` equal to `{ role: 'system', content: 'SYS' }` followed by the input messages in order;
  - `options.signal` is the signal passed to `stream`;
  - chunks with deltas `'Hel'`, `''`, `undefined`, `'lo'` yield exactly `['Hel', 'lo']`;
  - a final chunk with `usage: { prompt_tokens: 12, completion_tokens: 34 }` and no choices calls `onUsage({ inputTokens: 12, outputTokens: 34 })`;
  - an error thrown by `create` propagates out of the iteration.

- [ ] **Step 3: Run to see them fail**

Run: `bun test apps/api/src/chat/openai.test.ts`
Expected: FAIL.

- [ ] **Step 4: Implement.** Without `client`, construct `new OpenAI({ baseURL, apiKey })`. `stream` is an async generator over `client.chat.completions.create(body, { signal })`.

- [ ] **Step 5: Run to see them pass**

Run: `bun test apps/api/src/chat/openai.test.ts && bun run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add ChatProvider interface and OpenAI-compatible adapter"
```

---

### Task 6: Hono app and server entry

**Files:**
- Create: `apps/api/src/app.ts`, `apps/api/src/index.ts`
- Test: `apps/api/src/app.test.ts`

**Interfaces:**
- Consumes: `chatRequestSchema`, `ChatErrorBody` (Task 2); `buildSystemPrompt`, `loadEnv` (Task 3); `RateLimiter` (Task 4); `ChatProvider`, `ChatUsage` (Task 5).
- Produces:
  - `type LogEntry = { route: '/api/chat'; status: number; latencyMs: number; usage?: ChatUsage }`
  - `type AppDeps = { provider: ChatProvider; knowledge: string; allowedOrigins: string[]; limiter: RateLimiter; log?: (e: LogEntry) => void; now?: () => number }`
  - `createApp(deps: AppDeps)` returning the chained Hono instance
  - `export type AppType = ReturnType<typeof createApp>`
  - Routes `GET /api/health` → `{ ok: true }`; `POST /api/chat` (JSON body `ChatRequest`) → `text/plain; charset=utf-8` stream or `ChatErrorBody`

- [ ] **Step 1: Add the dependency**: `bun add hono --cwd apps/api`.

- [ ] **Step 2: Write the failing tests.** Use `app.request()`, a fake provider whose behavior each test sets (yield chunks, throw before the first chunk, throw after one chunk, record its input), a real limiter, and a `log` that pushes into an array. `post(body, headers)` is a helper sending JSON to `/api/chat` with `Origin: https://site.dev`.
  - `GET /api/health` → 200 and `{ ok: true }`.
  - Valid request with chunks `['Hel', 'lo']` → 200, `content-type` starts with `text/plain`, body text `'Hello'`.
  - Provider input `system` contains the knowledge string, and `messages` equal the request messages.
  - Invalid body (`{ messages: [] }`) → 400 `{ error: 'INVALID_INPUT' }`, provider not called.
  - 11 requests with `X-Forwarded-For: 9.9.9.9` → the 11th is 429 `{ error: 'RATE_LIMITED' }` with a `Retry-After` header of `'60'`.
  - Spoofing: 10 requests with `X-Forwarded-For: 1.1.1.1, 9.9.9.9` then one with `X-Forwarded-For: 2.2.2.2, 9.9.9.9` → 429 (the key is the last entry).
  - Provider throws before the first chunk → 502 `{ error: 'UPSTREAM_ERROR' }`.
  - Provider yields `'Hel'` then throws → status 200, body text `'Hel'` (stream closed early, no crash).
  - Preflight `OPTIONS /api/chat` with `Origin: https://site.dev`, `Access-Control-Request-Method: POST`, `Access-Control-Request-Headers: content-type` → 204 and `access-control-allow-origin: https://site.dev`.
  - Origin `https://evil.dev` → response has no `access-control-allow-origin`.
  - After a request with user content `SECRET_QUESTION` and knowledge `SECRET_KNOWLEDGE`, `JSON.stringify(logs)` contains neither, and the entry has `status` and a numeric `latencyMs`.

- [ ] **Step 3: Run to see them fail**

Run: `bun test apps/api/src/app.test.ts`
Expected: FAIL.

- [ ] **Step 4: Implement `createApp` in `app.ts`.**
  - `cors({ origin: allowedOrigins, allowMethods: ['GET', 'POST'], allowHeaders: ['Content-Type'] })` on `/api/*`, registered first.
  - Validation uses `validator('json', …)` from `hono/validator` with `chatRequestSchema.safeParse`, returning the 400 body on failure, so `hc` infers the input type.
  - Client IP is the last trimmed entry of `X-Forwarded-For`, else `getConnInfo(c).remote.address` from `hono/bun` inside a try, else `'unknown'`.
  - Build the system prompt once in the factory.
  - Chat handler, which avoids committing to a 200 before the provider has produced anything:

```ts
const controller = new AbortController();
const iterator = provider.stream({ system, messages, onUsage }, controller.signal)[Symbol.asyncIterator]();
let first: IteratorResult<string>;
try {
  first = await iterator.next();
} catch {
  return c.json({ error: 'UPSTREAM_ERROR' }, 502);
}
c.header('Content-Type', 'text/plain; charset=utf-8');
return stream(c, async (s) => {
  s.onAbort(() => controller.abort());
  try {
    if (!first.done) await s.write(first.value);
    for (let r = await iterator.next(); !r.done; r = await iterator.next()) await s.write(r.value);
  } catch {}
});
```

  Log one `LogEntry` per chat request after it finishes or fails (for the streaming path, at the end of the callback).

- [ ] **Step 5: Implement `index.ts`.** It calls `loadEnv(process.env)`. On error it prints only `error.message` and exits with code 1. Otherwise it creates the provider and limiter, logs entries as JSON lines with `console.log`, and does `export default { port: env.port, fetch: app.fetch }`.

- [ ] **Step 6: Run to see them pass**

Run: `bun test apps/api && bun run typecheck`
Expected: PASS.

- [ ] **Step 7: Smoke-test startup without a key**

Run: `cd apps/api && LLM_MODEL=x CHAT_KNOWLEDGE_PATH=./knowledge/portfolio.example.md ALLOWED_ORIGINS=http://localhost:3000 bun src/index.ts; echo "exit=$?"`
Expected: a message naming `LLM_API_KEY`, then `exit=1`.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add Hono chat API with streaming, CORS and rate limiting"
```

---

### Task 7: Web chat client

**Files:**
- Create: `apps/web/services/chat.ts`
- Modify: `apps/web/types.ts` (add `isError?: boolean` to `ChatMessage`), `apps/web/package.json`
- Test: `apps/web/services/chat.test.ts`

**Interfaces:**
- Consumes: `AppType` (Task 6, type-only); `MAX_MESSAGES`, `MAX_ASSISTANT_CHARS`, `ChatErrorCode`, `ChatMessageInput` (Task 2); web `ChatMessage`.
- Produces:
  - `class ChatError extends Error { code: ChatErrorCode }`
  - `toApiMessages(history: ChatMessage[]): ChatMessageInput[]`
  - `createChatClient(opts: { baseUrl: string; fetch?: typeof fetch }): { wake(): Promise<void>; stream(history: ChatMessage[], signal: AbortSignal): AsyncIterable<string> }`
  - `wakeChatApi` and `streamChat`: the same two functions bound to a default client with `baseUrl = import.meta.env.VITE_API_URL || window.location.origin`, created lazily on first call

- [ ] **Step 1: Add the dependencies** to `@portfolio/web`: `bun add hono @portfolio/shared@workspace:* --cwd apps/web` and `bun add -d @portfolio/api@workspace:* --cwd apps/web`.

- [ ] **Step 2: Write the failing tests.** `fakeFetch` records the request and returns a `Response` built from a `ReadableStream` of given `Uint8Array` chunks, or a JSON error with a status.
  - `toApiMessages`:
    - the leading greeting (`model`), messages with empty `text` and messages with `isError` are dropped;
    - `model` becomes `assistant` and `text` becomes `content`;
    - a 2,500-character model message is cut to 2,000;
    - 30 alternating messages produce at most 20, starting with `user` and ending with the last user message.
  - `stream` against `http://test`:
    - POSTs JSON to `http://test/api/chat` with `{ messages: toApiMessages(history) }`;
    - yields `['Hel', 'lo']` for chunks `Hel`, `lo`;
    - for `'é'` (bytes `0xC3 0xA9`) split as `[0xC3]` and `[0xA9]`, the joined output is `'é'`.
  - Errors:
    - 400, 429 and 502 JSON bodies throw `ChatError` with codes `INVALID_INPUT`, `RATE_LIMITED` and `UPSTREAM_ERROR`;
    - `fetch` rejecting throws `UPSTREAM_ERROR`;
    - a body stream erroring after one chunk yields that chunk and then throws `UPSTREAM_ERROR`.
  - `wake` calls `GET http://test/api/health` and resolves even when `fetch` rejects.

- [ ] **Step 3: Run to see them fail**

Run: `bun test apps/web/services`
Expected: FAIL.

- [ ] **Step 4: Implement.**
  - Requests go through `hc<AppType>(baseUrl, { fetch })`.
  - Decode with one `TextDecoder` using `{ stream: true }`, then flush at the end.
  - A non-2xx response with an unparseable body maps to `UPSTREAM_ERROR`.
  - The signal is passed to the request.

- [ ] **Step 5: Run to see them pass**

Run: `bun test apps/web && bun run typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add streaming chat client for the web app"
```

---

### Task 8: Switch the terminal to the API and remove Gemini

**Files:**
- Modify: `apps/web/components/TerminalChat.tsx`, `apps/web/vite.config.ts`, `apps/web/package.json`
- Delete: `apps/web/services/gemini.ts`
- Create: `apps/web/.env.example`
- Test: `apps/web/tests/no-client-secrets.test.ts`

**Interfaces:**
- Consumes: `wakeChatApi`, `streamChat`, `ChatError` (Task 7); `MAX_USER_CHARS` (Task 2).

- [ ] **Step 1: Write the failing test** `no-client-secrets.test.ts`:
  - no `package.json` under the repo root (excluding `node_modules`) lists `@google/genai`;
  - `apps/web/vite.config.ts` does not contain `GEMINI_API_KEY` and does not match `/\bdefine\s*:/`;
  - after `Bun.spawnSync(['bun', '--bun', 'vite', 'build', '--outDir', tmpDir, '--emptyOutDir'], { cwd: <apps/web> })` exits 0, no file in `tmpDir` contains `LLM_API_KEY`, `Placeholder knowledge: replace this file` or `generativelanguage.googleapis.com`.

- [ ] **Step 2: Run to see it fail**

Run: `bun test apps/web/tests/no-client-secrets.test.ts`
Expected: FAIL on `@google/genai` and the `define:` block.

- [ ] **Step 3: Remove Gemini.** Delete `services/gemini.ts`, run `bun remove @google/genai --cwd apps/web`, and remove the `define` block from `vite.config.ts`. Add `server.proxy` `{ '/api': 'http://localhost:8080' }` to the same file. Write `apps/web/.env.example` with `VITE_API_URL=` and a note line giving `https://api.<domain>` for production.

- [ ] **Step 4: Update `TerminalChat.tsx`** (state and handlers only; markup and classes unchanged except the header text and `maxLength`):
  - `booting` state starts `true`; a mount effect calls `wakeChatApi().finally(() => setBooting(false))`. The header shows `> BOOTING SYSTEM_99...` while booting, otherwise `> UPLINK_ESTABLISHED`.
  - An `AbortController` ref is aborted on unmount.
  - On submit:
    1. Append the user message and an empty `model` message.
    2. Iterate `streamChat(historyIncludingNewUserMessage, signal)`, appending each chunk to the last message's `text`.
    3. `PROCESSING...` renders while loading and the last message's text is empty.
  - On `ChatError`, append an `isError` model message whose text is chosen in this order:
    1. `INVALID_INPUT` → `ERR: INPUT_REJECTED.`
    2. `RATE_LIMITED` → `ERR: RATE_LIMIT_EXCEEDED. TRY AGAIN SHORTLY.`
    3. Text had already arrived → `ERR: CONNECTION_LOST.`
    4. Anything else → `ERR: CONNECTION_LOST. PLEASE RETRY.`

    Then remove the placeholder if it is still empty. Ignore errors after an unmount abort.
  - The input gets `maxLength={MAX_USER_CHARS}`.

- [ ] **Step 5: Verify**

Run: `bun test && bun run typecheck && bun run build`
Expected: all PASS; the build succeeds.

- [ ] **Step 6: Manual check** (needs a real key; skip and say so if none is available): copy `apps/api/.env.example` to `apps/api/.env.local` and set the values, then run `bun run dev`. Open `http://localhost:3000`, go to `EXEC.AI` and ask about a project, a skill and something not in the knowledge. Expected: replies stream in; the uncovered question gets an "I don't know" style answer.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: stream SYSTEM_99 replies from the API and drop Gemini"
```

---

### Task 9: Docker image and Render blueprint

**Files:**
- Create: `apps/api/Dockerfile`, `.dockerignore`, `render.yaml`

- [ ] **Step 1: Write `apps/api/Dockerfile`** (the build context is the repo root):
  - **install stage:** `oven/bun:<version from packageManager>`; copy `package.json`, `bun.lock`, `bunfig.toml` and each workspace `package.json`; run `bun install --frozen-lockfile --production`.
  - **runtime stage:** same base; copy `node_modules`, `packages/shared` and `apps/api`; `WORKDIR /app/apps/api`; `ENV PORT=8080`; `EXPOSE 8080`; `USER bun`; `CMD ["bun", "src/index.ts"]`.

- [ ] **Step 2: Write `.dockerignore`** excluding `node_modules`, `**/dist`, `.git`, `.claude`, `**/.env*`, `apps/api/knowledge/portfolio.md` and `apps/web`.

- [ ] **Step 3: Write `render.yaml`**: one `type: web` service, `runtime: docker`, `plan: free`, `dockerfilePath: ./apps/api/Dockerfile`, `dockerContext: .`, `healthCheckPath: /api/health`, `envVars` with `LLM_BASE_URL` (value `https://openrouter.ai/api/v1`), `CHAT_KNOWLEDGE_PATH` (value `/etc/secrets/portfolio.md`), and `LLM_API_KEY`, `LLM_MODEL`, `ALLOWED_ORIGINS` as `sync: false`.

- [ ] **Step 4: Verify** (skip and say so if Docker isn't installed):

Run: `docker build -f apps/api/Dockerfile -t portfolio-api . && docker run --rm -e LLM_API_KEY=x -e LLM_MODEL=x -e ALLOWED_ORIGINS=http://localhost:3000 -e CHAT_KNOWLEDGE_PATH=/app/apps/api/knowledge/portfolio.example.md -p 8080:8080 -d --name portfolio-api portfolio-api && sleep 2 && curl -s localhost:8080/api/health; docker rm -f portfolio-api`
Expected: `{"ok":true}`.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "build: add API Dockerfile and Render blueprint"
```

---

### Task 10: Constitution, docs and final verification

**Files:**
- Modify: `docs/constitution.md`, `AGENTS.md`, `MEMORY.md`, `README.md`

- [ ] **Step 1: Amend the constitution** with the exact wording in the spec's "Constitution impact" section for principles 1, 3 and 5.

- [ ] **Step 2: Update `AGENTS.md`.**
  - Commands table: root scripts, plus `bun test apps/api` style filters.
  - Stack: Hono, `openai`, zod, Docker.
  - Layout: `apps/web`, `apps/api`, `packages/shared`.
  - Configuration: `apps/api/.env.local`, `apps/web/.env.local`, the knowledge file.
  - Replace the Gemini line under Stack.

- [ ] **Step 3: Update `MEMORY.md`.**
  - Mark spec 001 implemented and pending deploy.
  - Remove the `GEMINI_API_KEY` known issue.
  - Keep the file under ~50 lines.

- [ ] **Step 4: Update `README.md`.**
  - Local setup: `bun install`, the two `.env.local` files, `bun run dev`.
  - The owner checklist from the spec's Deployment section.

- [ ] **Step 5: Final verification**

Run: `bun install --frozen-lockfile && bun test && bun run typecheck && bun run build && git grep -n "google/genai\|GEMINI_API_KEY" -- ':!specs' ':!MEMORY.md'`
Expected: tests, typecheck and build PASS; the grep prints nothing.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "docs: update constitution and guides for the monorepo and chat API"
```
