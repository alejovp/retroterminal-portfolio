# Spec 006 — Chat stream events and reply details

- Status: approved 2026-11-14
- Date: 2026-11-13
- Branch: `feat/chat-token-usage`
- Depends on: spec 001 (chat API and streaming client), spec 004 (component layout and tests), spec 005 (API modules), spec 007 (UI kit: `Button`, props-only `ChatMessage`)
- Supersedes: spec 001's "Replies: streamed as plain text" decision and its `text/plain` description of `POST /api/chat`

## Intent

Visitors should see that a real language model is answering them, the way developer playgrounds show it. Under each reply the terminal shows how long the model thought, which model answered and how many tokens the reply used, and the header keeps a running total for the conversation. While a reply is being generated, visitors can stop it.

## Goals

- Each finished reply shows its thinking time, model name and token counts in small dim text.
- The chat header shows the conversation's token total.
- A reply cut off by the token limit or filtered by the provider says so.
- A `STOP` button replaces `SEND` while a reply is in progress.
- A failure partway through a reply is signalled by a clean `error` event instead of a broken stream. Visitors see the same error lines as today. _(Builder-check call.)_

## Non-goals

- Cost in money, tokens per second or latency display.
- Streaming the model's reasoning text.
- Resuming a reply after a dropped connection, or keeping the conversation beyond the page's memory.
- Any change to the request body, the rate limit, the error responses sent before streaming starts, or the content and admin APIs.

## Anti-goals

This work fails, even if it runs, when:

- the numbers shown are estimated or made up instead of reported by the provider;
- the thinking time includes the API waking up on Render, which would misrepresent the model;
- replies arrive all at once instead of streaming (for example, because a proxy buffers the new format);
- the details line is louder than the reply itself.

## Approaches considered

| Approach | Trade-off | Outcome |
| --- | --- | --- |
| SSE events in the `POST /api/chat` response body, read with `fetch` and a small parser | Standard framing with named events and comment heartbeats; proxies and CDNs stream `text/event-stream` without buffering; about 40 lines of parser | **Chosen** |
| `EventSource` | GET only with no body, so the history would go in the URL or need server-side state; reconnects on its own and would rerun the model; hides error status codes | Rejected |
| Keep plain text and add more sentinel characters | No new parser, but every new piece of data needs another sentinel; no clean error or end-of-reply signal | Rejected |

## Wire protocol

The request is unchanged (`chatRequestSchema`). Responses before streaming starts (400, 413, 429, 500) stay JSON as today.

Success response:

```
HTTP/1.1 200 OK
Content-Type: text/event-stream; charset=utf-8
Cache-Control: no-cache, no-transform
X-Accel-Buffering: no

: ping

event: delta
data: {"text":"Hello"}

event: delta
data: {"text":", I build"}

event: done
data: {"finishReason":"stop","model":"nvidia/nemotron-3.5-lightning:free","thinkingMs":38120,"usage":{"inputTokens":1834,"outputTokens":412,"reasoningTokens":290,"cachedInputTokens":1500}}

```

| Event | Data | When |
| --- | --- | --- |
| `delta` | `{ text: string }`, never empty | Each piece of reply text, in order |
| `done` | `{ finishReason, model, thinkingMs?, usage? }` | Last event of a reply that finished; the body then closes |
| `error` | `{ error: 'UPSTREAM_ERROR' }` | The provider failed after the response started; last event, then the body closes normally |

- `finishReason`: `'stop' | 'length' | 'content_filter' | 'other'`, mapped from the provider's `finish_reason` (`stop`, `length`, `content_filter`; anything else or missing → `other`).
- `model`: the model id the provider reports in the stream (the model actually served); `LLM_MODEL` when the provider reports none.
- `thinkingMs`: milliseconds from the API calling the provider to the first text piece. Left out when the reply had no text.
- `usage`: `{ inputTokens, outputTokens, reasoningTokens?, cachedInputTokens? }` from `prompt_tokens`, `completion_tokens`, `completion_tokens_details.reasoning_tokens` and `prompt_tokens_details.cached_tokens`. Optional fields are left out when not reported. Left out entirely when the provider reports no usage.
- Heartbeat: the SSE comment `: ping`, sent at once and after `CHAT_HEARTBEAT_MS` (10 s) without an event. Comments carry nothing.
- A reply is complete only when `done` arrives. A body that ends without `done` or `error` is a lost connection.
- The parser ignores unknown events and unknown fields, so events can be added later without breaking clients.

## Shared (`packages/shared/src/chat-stream.ts`, exported as `@portfolio/shared/chat-stream`)

- No zod (the web bundle stays free of it at runtime).
- Types: `ChatFinishReason`, `ChatReplyUsage`, `ChatReplyDetails` (the `done` data), `ChatStreamEvent` (a union of the three events, discriminated on `type`).
- `encodeChatEvent(event: ChatStreamEvent): string` returns one SSE block (`event: <type>\ndata: <json>\n\n`).
- `CHAT_STREAM_PING = ': ping\n\n'`.
- `createChatEventParser()` returns `{ push(text: string): ChatStreamEvent[]; end(): ChatStreamEvent[] }`. It keeps text across calls, so an event split over several reads is parsed once complete. It accepts `\n` and `\r\n` line endings, and skips comments, unknown events, invalid JSON and events missing a required field.
- `STREAM_HEARTBEAT` is removed from `limits.ts`.

## API (`apps/api/src/modules/chat/`)

### Provider (`chat-provider.ts`, `openai-chat-provider.ts`)

```ts
type ChatStreamPart =
  | { type: 'text'; text: string }
  | { type: 'model'; model: string }
  | { type: 'usage'; usage: ChatReplyUsage }
  | { type: 'finish'; reason: ChatFinishReason };

interface ChatProvider {
  stream(input: { system: string; messages: ChatMessageInput[] }, signal: AbortSignal): AsyncIterable<ChatStreamPart>;
}
```

- `onUsage` is removed.
- `createOpenAIProvider` yields `model` once from the first chunk that has a `model` field, `text` for each non-empty `delta.content`, `finish` when a chunk has `finish_reason`, and `usage` when a chunk has `usage`. The request body is unchanged.

### Service (`chat.service.ts`)

- `startReply(messages, signal)` returns the provider's parts iterator; the system prompt is still built once. It also takes the configured model name (`LLM_MODEL`) as the fallback for `model`.

### Stream (`chat-response-stream.ts`)

- Same pull-based `ReadableStream`, heartbeat timing and abort wiring; it writes SSE instead of raw text.
- Sends `: ping` first, then a `delta` for each text part. It measures `thinkingMs` from when the stream asks the provider for its first part to the first text part, using the injected `now`.
- It keeps the `model`, `usage` and `finish` parts, and when the provider's iterator ends sends one `done` with them (`finishReason` `other` if no finish part came; `model` falls back to `LLM_MODEL`).
- If the provider throws after the response has started, it sends `error { error: 'UPSTREAM_ERROR' }` and closes the body normally instead of erroring the stream.
- `onFinish` still runs exactly once and now also carries the reply details for logging.

### Route (`chat.routes.ts`)

- Same middleware order: chat request log → body limit → JSON validation → rate limit.
- Headers: `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`.

### Logging (`chat-request-log.ts`, `shared/logging/request-log.ts`)

- Same entries, rules and "logged exactly once" guarantee as today. A failure partway through still logs 200 if text was sent and 502 if not.
- `TokenUsage` in `shared/logging/request-log.ts` gains the optional `reasoningTokens` and `cachedInputTokens`.
- A chat entry adds `finishReason` when it isn't `stop`. No message text, model output or knowledge is ever logged.

## Web (`apps/web/src/`)

### `services/chat.ts`

- `streamChat(history, signal): AsyncIterable<ChatStreamEvent>`.
- Sends `Accept: text/event-stream`, reads the body with the shared parser and yields `delta` and `done` events as they arrive.
- An `error` event throws `ChatError('UPSTREAM_ERROR')`. A body that ends without `done` or `error`, or a read failure, throws `ChatError('UPSTREAM_ERROR')`. An abort rethrows the abort error as today. Non-2xx mapping and `toApiMessages` are unchanged.

### `services/chat-session.ts` and `src/types.ts`

- `ChatMessage` gains `details?: ChatReplyDetails` and `stopped?: true`. Neither is ever sent to the API.
- `toApiMessages` is unchanged: a stopped reply's partial text is sent back as a normal assistant turn, so the model knows what the visitor saw. A stopped reply with no text is dropped as today's empty messages are. _(Builder-check call.)_
- New pure helpers next to `appendChunk`:
  - `setReplyDetails(messages, details)`: sets `details` on the last `model` message;
  - `markStopped(messages)`: sets `stopped` on the last `model` message (keeping it even when its text is empty);
  - `conversationTokens(messages): number | undefined`: the sum of input and output tokens over every reply with `details.usage`, or `undefined` when none has.

### `services/reply-details-format.ts` (new)

- `formatTokens(count)`: thousands separator (`1,834`).
- `formatTokenTotal(count)`: the header total; the count under 1,000 (`412`), otherwise thousands with up to two decimals and a `k` (`2.25 k`, `13.44 k`, `13 k`).
- `formatThinkingTime(ms)`: whole seconds with `S`, `<1 S` under a second (`38 S`).
- `formatModelName(id)`: drops the vendor prefix up to the last `/` and any `:` suffix, then uppercases (`nvidia/nemotron-3.5-lightning:free` → `NEMOTRON-3.5-LIGHTNING`).
- `replyDetailLines(details): string[]`, in this order, leaving out parts that weren't reported:
  1. `THOUGHT FOR 38 S · NEMOTRON-3.5-LIGHTNING` (just the model when there's no thinking time)
  2. `TOKENS: 1,834 IN (1,500 CACHED) / 412 OUT (290 REASONING)`; `CACHED` and `REASONING` only when above zero; no line without usage
  3. `[OUTPUT TRUNCATED: TOKEN LIMIT]` for `length`, `[REPLY FILTERED]` for `content_filter`; for a reply with no text and neither marker, `[NO TEXT RETURNED]` _(Builder-check call.)_

### `components/chat/TerminalChat`

- Handles each event: `delta` → `appendChunk`, `done` → `setReplyDetails`. The thinking line and error lines stay as they are.
- A reply that ends with `done` but no text is a real reply, not a failure: it stays as a `SYS_99` message showing only its details lines. Today's "no text received → `ERR: CONNECTION_LOST. PLEASE RETRY.`" rule now applies only when neither text nor `done` arrived. _(Builder-check call.)_
- Messages render when they have text, `details` or `stopped` (today: text only).
- While a reply is in progress, the `SEND` button becomes `STOP` in the same place and style: the same UI kit `Button` (`variant="outlined"`), now `type="button"` with an `onClick`. Pressing it aborts the request and calls `markStopped`; the partial text stays. Enter still does nothing while a reply is in progress.
- Unmounting still aborts and drops an empty reply silently, as today; only the button marks a reply as stopped.
- Header bar: next to `● REC`, `Σ 2.25 k TOKENS` (`formatTokenTotal(conversationTokens)`), hidden until a reply has usage. The `Σ` is a size smaller than the rest of the header (`text-sm md:text-base`), because the terminal font has no `Σ` glyph and the fallback font renders it oversized.

### `components/chat/ChatMessage`

`ChatMessage` stays a props-only UI kit component (spec 007). It gains one optional prop:

- `footerLines?: string[]`: rendered under the message, one per line, styled like the sender line (`text-[10px] md:text-xs opacity-50`, with a dashed top border instead of a bottom one). Nothing extra renders when it is absent or empty.
- `ChatMessage.stories.tsx` gains an `AssistantWithDetails` story (thinking time, model, tokens) and an `AssistantStopped` story.

`TerminalChat` decides the lines, through a pure helper `replyFooterLines(message: ChatMessage): string[]` in `services/reply-details-format.ts`:

- a `SYS_99` reply with `details` → `replyDetailLines(details)`;
- a stopped reply → `['[STOPPED]']` and no details; a stopped reply with no text shows only that line;
- the greeting, user messages and error lines → no lines.

## Constraints

- No new dependencies (constitution principle 1).
- Components never call `fetch`; parsing and formatting live in `services/` and the shared package (principle 3).
- Tests run with the locked dependencies only, no network or keys (principle 4).
- Code style and file roles from `AGENTS.md`, `apps/api/AGENTS.md` and `apps/web/AGENTS.md`.
- No compatibility layer for the old plain-text format. Web and API ship from the same merge; the short gap between the Render and Pages deploys is accepted. _(My call.)_

## Testing

| File | Checks |
| --- | --- |
| `packages/shared/src/chat-stream.test.ts` | Encode → parse round trip for each event; an event split across `push` calls; `\r\n` endings; comments, unknown events, invalid JSON and missing fields skipped; `end()` flushes a final event without a trailing blank line |
| `modules/chat/openai-chat-provider.test.ts` | Yields `model` once, `text`, `usage` (with and without the details fields) and `finish` parts from a fake client; `finish_reason` mapping; request body unchanged |
| `modules/chat/chat.routes.test.ts` | SSE and cache headers; `: ping` first and while the provider is silent; `delta` events in order, then one `done` with `finishReason`, `model`, `thinkingMs` (with an injected clock) and `usage`; `done` without `usage` or `thinkingMs` when not available; `model` falls back to `LLM_MODEL`; `error` event and a clean close on a failure partway through; JSON 400/413/429/500 unchanged; existing logging tests kept, plus `finishReason` and the usage details in the log; cancel still logs once and aborts the provider |
| `services/chat.test.ts` | Sends `Accept: text/event-stream`; yields events across chunk boundaries; ignores pings; `error` → `ChatError('UPSTREAM_ERROR')`; body end without `done` → `UPSTREAM_ERROR`; non-2xx mapping unchanged |
| `services/chat-session.test.ts` | `setReplyDetails`, `markStopped` (also on an empty reply), `conversationTokens` |
| `services/reply-details-format.test.ts` | Number and time formatting; model names with and without a vendor prefix or `:` suffix; lines with and without thinking time, usage, cached and reasoning tokens, and each marker |
| `TerminalChat.test.tsx` | Streamed reply shows its details and the header total; a `done` with no text (`length`) shows a `SYS_99` reply with the truncation marker and no error line; `STOP` replaces `SEND` while streaming and stopping keeps the partial text with `[STOPPED]`; an error event partway keeps the partial text and adds the error line; existing tests switched to SSE bodies (an `sseResponse(events)` helper in `tests/test-utils.tsx`) |
| `ChatMessage.test.tsx` | `footerLines` render under the message in order; nothing extra without them |
| `services/reply-details-format.test.ts` (also) | `replyFooterLines`: details lines for a reply with details, `[STOPPED]` alone for a stopped reply with or without text, no lines for the greeting, user messages and error lines |

## Documentation

- `specs/001-monorepo-chatbot/spec.md`: a note on the "Replies" decision and the `POST /api/chat` row pointing to this spec.
- `apps/api/AGENTS.md` and `apps/web/AGENTS.md`: the chat stream format and where its parts live; the UI kit line for `chat/ChatMessage` lists the new `footerLines` prop.
- `MEMORY.md`: chat status line and roadmap updated; `STREAM_HEARTBEAT` no longer exists.

## Acceptance criteria

1. `bun run test`, `bun run typecheck`, `bun run build`, `bun run lint` and `bun run format:check` pass.
2. Locally (`bun run dev`), a reply streams as before and then shows its details lines; the header total grows with each reply.
3. `STOP` during a reply ends it, keeps the partial text with `[STOPPED]`, and the API log shows the reply logged once.
4. With `LLM_MAX_TOKENS` set low, a reply shows `[OUTPUT TRUNCATED: TOKEN LIMIT]`.
5. In production, the reply streams through Cloudflare and Render with text arriving gradually (checked in the browser's network panel).

## Left to the builder

- Internal helper names and local variables, within the code style rules.
- Whether `thinkingMs` is measured inside the stream or the route, as long as it uses the injected clock and starts when the provider is called.
- Commit order, as long as each commit passes the tests.
