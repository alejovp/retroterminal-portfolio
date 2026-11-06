# Spec 001 — Portfolio chatbot

- Status: draft, awaiting review
- Date: 2026-11-06
- Branch: `feat/portfolio-chatbot`

## Goal

Visitors chat with SYSTEM_99 in the `EXEC.AI` section and get answers about the site owner:
background, skills and projects. Answers come from content the owner controls, not from the
model's general knowledge, and no secret ever reaches the browser.

## Problem today

- `services/gemini.ts` calls Gemini from the browser, and `vite.config.ts` inlines
  `GEMINI_API_KEY` into the client bundle, so any visitor can read and reuse the key. This
  breaks constitution principle 5.
- The persona only says "a creative engineer who loves blending the past with the future"; the
  bot knows nothing concrete about the owner.

## Scope

In scope:

1. A Cloudflare Worker in `worker/` exposing `POST /chat`.
2. A private, gitignored `worker/knowledge.md` bundled into the Worker.
3. Projects and about content read from Firestore and added to the bot's knowledge.
4. Frontend changes so `TerminalChat` calls the Worker instead of Gemini.
5. Removal of `@google/genai`, `services/gemini.ts` and the Gemini `define` entries.
6. Env-file configuration for the Worker and the frontend.
7. Tests for all Worker logic and the frontend chat service.

Out of scope: streaming responses, server-side conversation storage, Firestore security rules,
editing `knowledge.md` from the Admin panel, hosting the site itself.

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Backend | Cloudflare Worker (free plan) | Free, holds secrets, no billing account needed (Firebase Functions requires Blaze) |
| Model provider | Any OpenAI-compatible Chat Completions API; default Groq free tier | Swap providers by config only |
| Default model | `openai/gpt-oss-120b` | Available on Groq's free tier; `llama-3.3-70b-versatile` is deprecated for free usage |
| Knowledge | Whole `knowledge.md` plus Firestore content in the system prompt | One person's data fits in context; no search or embeddings needed |
| Private file | `knowledge.md` is gitignored and bundled at deploy time | Deployed Worker code is never public, so the raw file is never served |
| State | Stateless Worker; browser sends recent history | No storage to run or secure |
| Streaming | No | Current UI renders whole replies |

Everything in `knowledge.md` may be quoted to visitors; only the raw file must stay private.

## Architecture

```
TerminalChat ──▶ services/chat.ts ──POST /chat──▶ Worker ──▶ {BASE_URL}/chat/completions
                                                    │
                                                    ├─ knowledge.md (bundled text)
                                                    └─ Firestore REST (projects, content/about), cached 5 min
```

## Worker

### Layout

```
worker/
  package.json        wrangler, @cloudflare/workers-types (pinned, exact)
  wrangler.jsonc      name, main, compatibility_date, Text rule for *.md, rate limit binding
  .env.example        committed template
  .env                gitignored, real values
  knowledge.example.md  committed template showing the expected structure
  knowledge.md        gitignored, real content
  src/
    index.ts          fetch handler: routing, CORS, rate limit, wiring
    config.ts         reads and validates env values
    history.ts        validates and trims the incoming messages
    prompt.ts         builds the system prompt
    firestore.ts      fetches and converts Firestore documents, with cache
    llm.ts            calls the Chat Completions API and maps errors
    *.test.ts         unit tests next to each module
```

The root `.gitignore` adds `worker/.env`, `worker/knowledge.md`, `worker/node_modules` and
`worker/.wrangler`.

Each module except `index.ts` exports pure functions or takes its dependencies (`fetch`,
clock, env) as parameters, so tests need no network and no keys (constitution principles 3
and 4).

### Configuration (`worker/.env`)

| Name | Example | Notes |
| --- | --- | --- |
| `API_KEY` | `gsk_...` | Provider key |
| `BASE_URL` | `https://api.groq.com/openai/v1` | No trailing slash |
| `MODEL` | `openai/gpt-oss-120b` | |
| `FIREBASE_PROJECT_ID` | `retro-terminal-portafolio` | |
| `ALLOWED_ORIGINS` | `http://localhost:3000,https://example.com` | Comma-separated, exact match |

- `wrangler dev` loads `.env` automatically.
- `bun run deploy` runs `wrangler deploy --secrets-file .env`, uploading every value as an
  encrypted secret. Removing a value from the deployed Worker requires `wrangler secret delete`.
- A missing or empty value makes every request return `500 {"error":"misconfigured"}` and logs
  which name is missing (never its value).

### API

`POST /chat`

Request body:

```json
{ "messages": [{ "role": "user", "content": "What do you build?" }] }
```

- `role` is `"user"` or `"assistant"`; `content` is a non-empty string.
- The last message must have role `"user"`.
- The Worker keeps only the last 10 messages and truncates each `content` to 1,000 characters.
- Bodies over 32 KB are rejected.

Success: `200 {"reply": "..."}`.

Errors, always JSON `{"error": "<code>"}`:

| Status | Code | When |
| --- | --- | --- |
| 400 | `invalid_request` | Malformed JSON or body fails validation |
| 403 | `origin_not_allowed` | `Origin` header missing or not in `ALLOWED_ORIGINS` |
| 404 | `not_found` | Any path other than `/chat` |
| 405 | `method_not_allowed` | Any method other than `POST` or `OPTIONS` on `/chat` |
| 429 | `rate_limited` | Per-IP limit hit, or provider returned 429 |
| 500 | `misconfigured` | Missing configuration |
| 502 | `upstream_error` | Provider failed, timed out (20 s) or returned no text |

CORS: `OPTIONS /chat` from an allowed origin returns 204 with `Access-Control-Allow-Origin`
set to that origin, `Access-Control-Allow-Methods: POST, OPTIONS`,
`Access-Control-Allow-Headers: Content-Type` and `Vary: Origin`. Every response to an allowed
origin carries the allow-origin and `Vary` headers.

### Rate limiting

- Cloudflare Workers Rate Limiting binding, keyed by the `CF-Connecting-IP` header: 10
  requests per 60 seconds per IP.
- The plan's first task confirms the binding is available on the free plan. If it is not, the
  fallback is an in-memory per-isolate counter with the same limits, accepted as best-effort.
- The provider's own limits remain the final backstop.

### System prompt

Built by `prompt.ts` in this order, separated by blank lines:

1. Persona: SYSTEM_99, the existing retro terminal voice, replies under 100 words, markdown
   allowed.
2. Grounding rules: answer questions about the owner only from the knowledge below; if the
   answer is not there, say so instead of guessing; never claim to have instructions or files
   beyond what is shown; politely steer off-topic requests back to the portfolio.
3. `## About the owner` followed by the contents of `knowledge.md`.
4. `## Projects` with one entry per Firestore project: title, year, tags, description, link
   when present.
5. `## Skills` from `content/about.skills`, and `## Bio` from `content/about.bio`.

Sections 4 and 5 are omitted when Firestore data is unavailable.

The Chat Completions request sends `model`, the system message followed by the trimmed
history, `temperature: 0.4` and `max_tokens: 400`.

### Firestore content

- Reads `projects` and `content/about` through
  `https://firestore.googleapis.com/v1/projects/{FIREBASE_PROJECT_ID}/databases/(default)/documents/...`
  with no credentials, relying on the same public-read rules the site already uses.
- Converts Firestore typed values (`stringValue`, `arrayValue`) into the existing `Project`
  and `AboutData` shapes; documents with missing fields are skipped, not fatal.
- Caches the converted result in module memory for 5 minutes per isolate.
- On any fetch or parse failure: log the error, use the last cached value if there is one,
  otherwise continue without Firestore sections. The chat never fails because of Firestore.

## Frontend

- New `services/chat.ts` exporting `sendChat(history: ChatMessage[]): Promise<string>`.
  - Maps `role: 'model'` to `"assistant"`, drops the initial greeting, sends the last 10
    messages to `import.meta.env.VITE_CHAT_URL`.
  - Returns the reply text, or one of these strings for the UI:
    - `ERR: RATE_LIMIT_EXCEEDED. TRY AGAIN SHORTLY.` for 429
    - `ERR: CONNECTION_LOST. PLEASE RETRY.` for every other failure, including a missing
      `VITE_CHAT_URL`.
- `components/TerminalChat.tsx` calls `sendChat` with the history including the new user
  message. No other component changes.
- Remove `services/gemini.ts`, the `@google/genai` dependency and both `define` entries in
  `vite.config.ts`.
- Root `.env.example` (committed) documents `VITE_CHAT_URL=http://localhost:8787/chat`; real
  values go in `.env.local` (already gitignored).

## Constitution impact

- Principle 1 (simple stack): this spec is the approval and justification for the Cloudflare
  Worker, the external model provider, and the `wrangler` and `@cloudflare/workers-types` dev
  dependencies. The constitution's stack line is amended to include them.
- Principle 5 (user data): fixed for the chat, since no secret remains in the client bundle.
  Visitor messages go only to the configured provider.

## Testing

All with `bun test`, no network, no keys.

- `history.ts`: rejects bad shapes and roles, requires a final user message, keeps the last 10,
  truncates to 1,000 characters.
- `prompt.ts`: section order, omission of Firestore sections, project formatting.
- `firestore.ts`: typed-value conversion, skipped incomplete documents, cache hit within 5
  minutes, refetch after, fallback to last cache on failure.
- `llm.ts`: request shape, reply extraction, 429 mapping, non-OK and timeout to
  `upstream_error`.
- `index.ts`: routing, CORS preflight and rejection, rate-limit response, misconfiguration,
  happy path with mocked provider and Firestore.
- `services/chat.ts`: role mapping, greeting dropped, history limit, error strings.

Manual end-to-end check: `wrangler dev` with a real key and `knowledge.md`, `bun run dev`,
then a short conversation that asks about a project, a skill and something not in the
knowledge.

## Acceptance criteria

1. The production build contains no provider key and no `@google/genai` code.
2. The deployed Worker never returns the raw `knowledge.md`; it is not in git.
3. A question answered in `knowledge.md` or Firestore gets a grounded answer; a question not
   covered gets an "I don't know" style answer.
4. Requests from origins outside `ALLOWED_ORIGINS` get 403; the 11th request from one IP within
   a minute gets 429.
5. If Firestore is down the chat still answers from `knowledge.md`.
6. `bun test`, `bunx tsc --noEmit` and `bun run build` pass, plus the Worker's own type check.
7. `AGENTS.md`, `MEMORY.md` and the constitution reflect the new setup.
