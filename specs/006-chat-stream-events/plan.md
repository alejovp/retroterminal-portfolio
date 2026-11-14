# Chat Stream Events and Reply Details Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stream chat replies as SSE events (`delta`, `done`, `error`) and show each reply's thinking time, model and tokens, a conversation token total, and a `STOP` button in the terminal chat.

**Architecture:** A zod-free `@portfolio/shared/chat-stream` module holds the event types, the encoder and an incremental parser used by both apps. The API's chat provider yields typed parts; the response stream turns them into SSE and one `done` event with the reply details. The web client parses events; pure helpers in `services/` format the details; `ChatMessage` stays props-only and gains `footerLines`.

**Tech Stack:** Bun, Hono 4, `openai` SDK, React 19, Testing Library, Storybook, `bun test`.

**Spec:** `specs/006-chat-stream-events/spec.md`

**Status:** implemented; the local `bun run dev` walkthrough and the production check are left to the owner.

## Global Constraints

- Wire format exactly as the spec's "Wire protocol" section: `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`; heartbeat `: ping\n\n` sent at once and after `CHAT_HEARTBEAT_MS` (10 000 ms) without an event.
- Request body, rate limit, middleware order (chat request log → body limit → JSON validation → rate limit) and the JSON 400/413/429/500 responses are unchanged.
- Every chat request is logged exactly once; no message text, model output or knowledge in logs.
- Copy, verbatim: `THOUGHT FOR <n> S`, `<1 S`, ` · `, `TOKENS: <in> IN (<cached> CACHED) / <out> OUT (<reasoning> REASONING)`, `[OUTPUT TRUNCATED: TOKEN LIMIT]`, `[REPLY FILTERED]`, `[NO TEXT RETURNED]`, `[STOPPED]`, `Σ <n> TOKENS`, `STOP`, `Send`.
- Details styling: `text-[10px] md:text-xs opacity-50`, dashed top border.
- No new dependencies. Components never call `fetch`; parsing and formatting live in `services/` and `packages/shared`.
- Code style and file roles from `AGENTS.md`, `apps/api/AGENTS.md`, `apps/web/AGENTS.md` (empty line between blocks, plain `if`s, descriptive names, no comments; `shared/` never imports from `modules/`).
- Subagent models per `.claude/rules/subagent-models.md`.
- Each commit passes `bun run test`, `bun run typecheck`, `bun run lint` and `bun run format:check`.

## Review Focus

1. **An event split across network reads**, including inside a multibyte character, must arrive whole and correct. Pinned in Task 5 (`'handles an event split inside a multibyte character'`).
2. **`STOP` before any text** must show only `[STOPPED]` and leave the input usable (`SEND` back, not loading). Pinned in Task 5.
3. **Sending again right after `STOP`** must not let the stopped stream append text into the new reply. Pinned in Task 5.
4. **A provider that reports no model and no usage** (another OpenAI-compatible base URL) must still finish: `done` carries the `LLM_MODEL` fallback and no `usage`; the web shows only the model line and no header total. Pinned in Tasks 2 and 5.
5. **Unmounting mid-reply** must stay silent (no `[STOPPED]`, empty reply dropped), as today. Pinned in Task 5.

---

### Task 1: Shared chat stream module

**Files:**
- Create: `packages/shared/src/chat-stream.ts`, `packages/shared/src/chat-stream.test.ts`
- Modify: `packages/shared/package.json` (add the `"./chat-stream": "./src/chat-stream.ts"` export)

**Interfaces:**
- Produces:
  - `type ChatFinishReason = 'stop' | 'length' | 'content_filter' | 'other'`
  - `type ChatReplyUsage = { inputTokens: number; outputTokens: number; reasoningTokens?: number; cachedInputTokens?: number }`
  - `type ChatReplyDetails = { finishReason: ChatFinishReason; model: string; thinkingMs?: number; usage?: ChatReplyUsage }`
  - `type ChatStreamEvent = { type: 'delta'; text: string } | ({ type: 'done' } & ChatReplyDetails) | { type: 'error'; error: 'UPSTREAM_ERROR' }`
  - `encodeChatEvent(event: ChatStreamEvent): string` — `event: <type>\ndata: <json of the event without type>\n\n`
  - `CHAT_STREAM_PING = ': ping\n\n'`
  - `createChatEventParser(): { push(text: string): ChatStreamEvent[]; end(): ChatStreamEvent[] }`

- [ ] **Step 1: Write the failing tests** in `chat-stream.test.ts`:
  - `test('encodes and parses every event')`: round trip of a `delta` (`'Hello\nworld'`), a `done` with all fields, a `done` with only `finishReason` and `model`, and an `error`
  - `test('parses an event split across pushes')`: push `encodeChatEvent(delta)` in three slices; only the last push returns the event
  - `test('accepts CRLF line endings')`
  - `test('skips comments, unknown events, invalid JSON and missing fields')`: `: ping`, `event: other`, `data: {nope`, a `delta` without `text`, a `done` without `model` → `[]`
  - `test('end flushes a final event without a trailing blank line')`
- [ ] **Step 2:** Run `cd packages/shared && bun test`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `chat-stream.ts` (no zod; validate with plain type checks; a `delta` needs a non-empty string `text`, a `done` needs a known `finishReason` and a string `model`, an `error` needs `error: 'UPSTREAM_ERROR'`). Add the export.
- [ ] **Step 4:** Run `cd packages/shared && bun test` and `bun run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(shared): add the chat stream event format`.

### Task 2: API streams SSE events with reply details

**Files:**
- Modify: `apps/api/src/modules/chat/chat-provider.ts`, `openai-chat-provider.ts` (+test), `chat.service.ts` (+test), `chat-response-stream.ts`, `chat.routes.ts` (+test), `chat-request-log.ts`, `apps/api/src/shared/logging/request-log.ts`, `apps/api/src/app.ts`, `apps/api/src/index.ts`, `apps/api/src/test/setup-app.ts`

**Interfaces:**
- Consumes: Task 1's types, `encodeChatEvent`, `CHAT_STREAM_PING`.
- Produces:
  - `type ChatStreamPart = { type: 'text'; text: string } | { type: 'model'; model: string } | { type: 'usage'; usage: ChatReplyUsage } | { type: 'finish'; reason: ChatFinishReason }`
  - `ChatProvider.stream(input: { system: string; messages: ChatMessageInput[] }, signal: AbortSignal): AsyncIterable<ChatStreamPart>` (no `onUsage`)
  - `ChatService.startReply(messages: ChatMessageInput[], signal: AbortSignal): AsyncIterator<ChatStreamPart>`; `createChatService({ provider, knowledge })`
  - `createChatResponseStream({ reply: AsyncIterator<ChatStreamPart>; heartbeatMs: number; now: () => number; fallbackModel: string; onFinish: (outcome: ChatStreamOutcome) => void; onCancel: () => void })`, with `ChatStreamOutcome = { status: 200 | 502; sentText: boolean; details?: ChatReplyDetails }`
  - `AppDeps` gains `chatModelName: string` (`index.ts` passes `env.llmModel`; `test/setup-app.ts` passes `'test-model'`)
  - `TokenUsage` gains `reasoningTokens?: number; cachedInputTokens?: number`; `LogEntry` gains `finishReason?: ChatFinishReason` (imported from `@portfolio/shared/chat-stream`)

- [ ] **Step 1: Write the failing tests:**
  - `openai-chat-provider.test.ts`: `test('yields the served model once, text, usage details and the finish reason')` (fake chunks with `model`, two `delta.content`, a `finish_reason: 'length'` and a `usage` with `completion_tokens_details.reasoning_tokens: 290` and `prompt_tokens_details.cached_tokens: 1500` → parts in that order with `reason: 'length'`); `test('maps unknown or missing finish reasons to other')`; `test('leaves out usage details the provider does not report')`. Keep the existing request-body tests.
  - `chat.routes.test.ts` (keep every existing test, switched from heartbeat bytes to SSE parsing with `createChatEventParser`):
    - `test('responds with SSE and cache headers')`
    - `test('sends a ping first and while the provider is silent')`
    - `test('streams deltas then one done with the reply details')`: fake provider yields `model`, `text` ×2, `finish`, `usage`; injected clock returns 1 000 when the stream asks for the first part and 39 120 at the first text → `done` has `thinkingMs: 38120`, the model, `finishReason` and `usage`
    - `test('done falls back to the configured model and leaves out what was not reported')`: provider yields only text → `done` is `{ finishReason: 'other', model: 'test-model' }` plus `thinkingMs`
    - `test('done without text has no thinking time')`
    - `test('a failure after text sends an error event and closes normally')` (log status 200) and the existing before-text case (log status 502)
    - `test('logs the finish reason and usage details')`: a `length` reply logs `finishReason: 'length'` and the reasoning and cached counts; a `stop` reply has no `finishReason` key
- [ ] **Step 2:** Run `cd apps/api && bun test src/modules/chat`. Expected: FAIL.
- [ ] **Step 3:** Implement. The stream keeps today's pull loop and once-only `finish`; it records the time before the first `reply.next()` and at the first text part; `model`, `usage` and `finish` parts are kept and sent in one `done` when the iterator ends; on a thrown provider error it enqueues an `error` event and closes. `chat.routes.ts` sets the three headers and logs `outcome.details?.usage` and `finishReason` (when not `stop`). Remove `STREAM_HEARTBEAT` from the API.
- [ ] **Step 4:** Run `cd apps/api && bun test`, then `bun run typecheck && bun run lint && bun run format:check`. Expected: all PASS, 0 fail.
- [ ] **Step 5:** Commit `feat(api): stream chat replies as SSE events with reply details`.

### Task 3: Web reply-details helpers

**Files:**
- Modify: `apps/web/src/types.ts`, `apps/web/src/services/chat-session.ts` (+test)
- Create: `apps/web/src/services/reply-details-format.ts`, `reply-details-format.test.ts`

**Interfaces:**
- Consumes: `ChatReplyDetails`, `ChatReplyUsage` from `@portfolio/shared/chat-stream`.
- Produces:
  - `ChatMessage` gains `details?: ChatReplyDetails; stopped?: true`
  - `setReplyDetails(messages: ChatMessage[], details: ChatReplyDetails): ChatMessage[]`, `markStopped(messages: ChatMessage[]): ChatMessage[]`, `conversationTokens(messages: ChatMessage[]): number | undefined`
  - `formatTokens(count: number): string`, `formatThinkingTime(ms: number): string`, `formatModelName(id: string): string`, `replyDetailLines(details: ChatReplyDetails, hasText: boolean): string[]`, `replyFooterLines(message: ChatMessage): string[]`

- [ ] **Step 1: Write the failing tests:**
  - `chat-session.test.ts`: `setReplyDetails` sets details on the last model message only; `markStopped` marks the last model message, also when its text is empty; `conversationTokens` sums `inputTokens + outputTokens` over replies with usage (1 834 + 412 and 100 + 20 → 2 366) and is `undefined` when none has usage.
  - `reply-details-format.test.ts`:
    - `formatTokens(1834)` → `'1,834'`; `formatThinkingTime(38120)` → `'38 S'`, `formatThinkingTime(400)` → `'<1 S'`
    - `formatModelName('nvidia/nemotron-3.5-lightning:free')` → `'NEMOTRON-3.5-LIGHTNING'`; `formatModelName('gpt-4o')` → `'GPT-4O'`
    - `replyDetailLines` with everything → `['THOUGHT FOR 38 S · NEMOTRON-3.5-LIGHTNING', 'TOKENS: 1,834 IN (1,500 CACHED) / 412 OUT (290 REASONING)']`; with zero cached and reasoning → `'TOKENS: 1,834 IN / 412 OUT'`; without thinking time → model only; without usage → no tokens line; `length` adds `'[OUTPUT TRUNCATED: TOKEN LIMIT]'`; `content_filter` adds `'[REPLY FILTERED]'`; `stop` with `hasText` false adds `'[NO TEXT RETURNED]'`
    - `replyFooterLines`: details lines for a model reply with details; `['[STOPPED]']` for a stopped reply with or without text; `[]` for the greeting, a user message and an error line
- [ ] **Step 2:** Run `cd apps/web && bun test src/services`. Expected: FAIL.
- [ ] **Step 3:** Implement. `formatTokens` uses `toLocaleString('en-US')`; `formatThinkingTime` rounds to whole seconds.
- [ ] **Step 4:** Run `cd apps/web && bun test` and `bun run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): add reply details helpers`.

### Task 4: `ChatMessage` footer lines

**Files:**
- Modify: `apps/web/src/components/chat/ChatMessage/ChatMessage.tsx`, `ChatMessage.test.tsx`, `ChatMessage.stories.tsx`

**Interfaces:**
- Produces: `ChatMessageProps` gains `footerLines?: string[]`.

- [ ] **Step 1: Write the failing tests:** `test('renders footer lines under the message in order')` (two lines, in order, after the message text); `test('renders no footer without footer lines')` (absent and `[]`).
- [ ] **Step 2:** Run `cd apps/web && bun test src/components/chat/ChatMessage`. Expected: FAIL.
- [ ] **Step 3:** Implement the footer (`text-[10px] md:text-xs opacity-50 mt-1 border-t border-dashed border-current pt-1`, one element per line). Add the stories `AssistantWithDetails` (the two details lines from Task 3's example) and `AssistantStopped` (`['[STOPPED]']`).
- [ ] **Step 4:** Run `cd apps/web && bun test`, `bun run typecheck` and `bun run build-storybook` (from `apps/web`). Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): show footer lines under chat messages`.

### Task 5: Web SSE client, `STOP` and the token total

**Files:**
- Modify: `apps/web/src/services/chat.ts` (+test), `apps/web/src/components/chat/TerminalChat/TerminalChat.tsx` (+test), `apps/web/tests/test-utils.tsx`, `packages/shared/src/limits.ts` (remove `STREAM_HEARTBEAT`)

**Interfaces:**
- Consumes: Task 1's parser and types, Task 3's helpers, Task 4's `footerLines`.
- Produces:
  - `streamChat(history: ChatMessage[], signal: AbortSignal): AsyncIterable<Extract<ChatStreamEvent, { type: 'delta' | 'done' }>>`
  - `sseResponse(events: ChatStreamEvent[], options?: { pings?: boolean; endWithoutDone?: boolean }): Response` in `tests/test-utils.tsx`

- [ ] **Step 1: Write the failing tests:**
  - `chat.test.ts` (keep the error-mapping and `toApiMessages` tests): sends `Accept: text/event-stream`; yields `delta` and `done` across chunk boundaries; ignores pings; `test('handles an event split inside a multibyte character')` (a `delta` with `'é'`, bytes split between two chunks); an `error` event throws `ChatError` `UPSTREAM_ERROR`; a body that ends without `done` throws `UPSTREAM_ERROR`.
  - `TerminalChat.test.tsx` (existing tests switched to `sseResponse`):
    - a streamed reply shows its text, its details lines and `Σ 2,246 TOKENS` in the header
    - a `done` with `finishReason: 'length'` and no text shows a `SYS_99` reply with `[OUTPUT TRUNCATED: TOKEN LIMIT]` and no error line
    - while streaming, the button reads `STOP`; clicking it keeps the partial text, shows `[STOPPED]` and the button reads `Send` again
    - `test('stopping before any text shows only STOPPED')`
    - `test('a reply sent right after stopping gets only its own text')`
    - `test('a done without usage shows the model line and no header total')`
    - `test('unmounting mid-reply drops the empty reply without STOPPED')`
    - an `error` event after text keeps the partial text and adds `ERR: CONNECTION_LOST.`
- [ ] **Step 2:** Run `cd apps/web && bun test src/services/chat.test.ts src/components/chat/TerminalChat`. Expected: FAIL.
- [ ] **Step 3:** Implement. `TerminalChat` keeps a `stoppedByVisitorRef`: `STOP` sets it, aborts and calls `markStopped`; the catch block's early return on abort applies to unmount only. "No text received" becomes an error only when neither text nor `done` arrived. Messages render when they have text, `details` or `stopped`, with `footerLines={replyFooterLines(message)}`. The header shows `Σ <formatTokens(total)> TOKENS` when `conversationTokens` is defined. Remove `STREAM_HEARTBEAT` from `limits.ts` and every remaining import.
- [ ] **Step 4:** From the root, run `bun run test && bun run typecheck && bun run build && bun run lint && bun run format:check`. Expected: all PASS, 0 fail.
- [ ] **Step 5:** Commit `feat(web): read chat events, add STOP and the token total`.

### Task 6: Docs and final verification

**Files:**
- Modify: `specs/001-monorepo-chatbot/spec.md` (one note on the "Replies" decision and on the `POST /api/chat` row pointing to spec 006), `apps/api/AGENTS.md`, `apps/web/AGENTS.md` (chat stream format, where its parts live, and the `footerLines` prop on the `chat/ChatMessage` UI kit line), `MEMORY.md` (chat status line; roadmap: spec 006 done), `specs/006-chat-stream-events/plan.md` (Status)

- [ ] **Step 1:** Update the docs above. Remove any follow-up these changes close, in the same commit.
- [ ] **Step 2:** Check that no `STREAM_HEARTBEAT` or `text/plain` chat code is left: `git grep -n "STREAM_HEARTBEAT\|text/plain; charset" -- apps packages`. Expected: no output.
- [ ] **Step 3:** From the root: `bun run test && bun run typecheck && bun run build && bun run lint && bun run format:check`. Expected: all PASS.
- [ ] **Step 4:** Clean-export check: `mkdir -p "$CLAUDE_JOB_DIR/tmp/export-006"`, `git archive HEAD | tar -x -C` it, then inside run `bun install --frozen-lockfile && bun run typecheck && bun run test`. Expected: PASS. Delete the directory.
- [ ] **Step 5:** Commit `docs: describe the chat stream events`. The `bun run dev` walkthrough (acceptance criteria 2–4) is the owner's, because the `.env.local` files live only in the main checkout.
