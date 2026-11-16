# Spec 009 — Chat typewriter reveal

- Status: implemented 2026-11-14
- Date: 2026-11-14
- Branch: `feat/chat-typewriter`
- Depends on: spec 004 (component layout and tests), spec 006 (chat SSE events, reply details, `STOP`), spec 007 (props-only `ChatMessage`)

## Intent

Replies should look like a terminal typing them out. Today the reasoning model thinks for about 20 s, then about 100 visible tokens arrive in under a second, so the reply appears all at once. A steady character-by-character reveal fits the retro CRT feel and makes the reply easier to follow as it appears.

## Goals

- Each new `SYS_99` reply is revealed character by character at a steady pace, starting as soon as its first text arrives.
- The greeting is typed out the same way on the first visit to `/chat` after the page loads.
- The pace speeds up when the reveal falls far behind the text received, so a long reply never keeps the visitor waiting long after it has arrived.
- The reply details lines (spec 006) appear once the typing finishes, not before.
- `STOP` during the typing keeps exactly the text already shown, followed by `[STOPPED]`.
- Visitors who ask for reduced motion see the text as it arrives, with no animation.

## Non-goals

- Any API, shared package or wire protocol change. The reveal is web-only.
- Animating user messages, error lines, replies that are already finished, or the greeting again (for example when the visitor comes back to `/chat`).
- A blinking cursor, typing sounds or per-character effects.
- A setting to turn the effect off, other than the reduced-motion preference.

## Anti-goals

This work fails, even if it runs, when:

- the reveal hides a slow or buffered stream: text the browser has received must start showing at once (the production buffering check from spec 006 stays a separate step);
- a long reply makes the visitor wait several seconds after it has fully arrived;
- the text sent back to the model on the next turn differs from what the visitor saw;
- the page stutters, or the scroll jumps, while typing.

## Approaches considered

| Approach | Trade-off | Outcome |
| --- | --- | --- |
| Reveal in the web app: the store keeps the full received text, and `TerminalChat` shows a growing prefix of the reply in progress | Web-only, no protocol change; the full text is already there when typing ends; a stopped reply is cut to what was shown | **Chosen** |
| Pace the deltas on the API before sending them | Holds the Render connection open longer, slows every client, and makes the network panel show slow streaming that isn't real | Rejected |
| CSS animation (`steps()` over the text width) | No JavaScript, but it needs a fixed length known up front and breaks with streamed, wrapping, multi-line text | Rejected |

## Behaviour

- **Which reply:** only the `SYS_99` reply in progress (the one started by the current `handleSubmit`), and the greeting on its first showing. Every other message renders in full, as today.
- **Greeting:** typed with the same pace rule from the moment `TerminalChat` first mounts after a page load. Its whole text counts as backlog, so it finishes in about 2–3 s. A flag in the chat store records that it has been shown, so it renders in full when the visitor comes back to `/chat`; a page reload types it again. The input works while it types; sending a message shows the rest of the greeting at once. It has no details lines and is never sent to the API, so nothing is cut. _(My call.)_
- **Pace:** a base rate of 50 characters per second. When the hidden backlog (received minus shown) is large, the rate rises to `backlog / 2 s`, so the backlog is shown within about 2 s. The raised rate holds (it only goes up while a backlog remains) and drops back to 50 once the reveal has caught up; recomputing it every frame would slow down as the backlog shrinks and stretch a long reply far past 2 s. _(My call; the numbers are constants that can be tuned in review.)_
- **Timing:** driven by `requestAnimationFrame`, advancing by elapsed time, so the pace stays the same whatever the frame rate is, and a background tab catches up when it returns.
- **Thinking line:** `> THINKING...` shows until the first whole character is shown (today: until the first text arrives), so a reply that starts with an emoji never shows an empty bubble.
- **Whole characters:** the reveal never shows or keeps half of an emoji (a UTF-16 surrogate pair). While a reply is still streaming, a last character whose other half hasn't arrived yet waits for it; once the reply is complete, everything received is shown.
- **Details lines:** the footer lines from `replyFooterLines` render only after the reveal has caught up with the full text and `done` has arrived. A reply with `done` but no text shows its lines at once, as today.
- **`STOP` and the input:** the reply counts as in progress until the typing finishes, not only until the stream ends. `STOP` stays in place of `SEND` until then, and Enter still does nothing.
- **`STOP` while typing:** aborts the request if it is still open, cuts the stored text to the characters shown, and marks the reply stopped. `[STOPPED]` follows the shown text. Because the store text is cut, `toApiMessages` sends the model only what the visitor saw. _(My call; it matches spec 006's reason for sending partial text back.)_
- **Error partway through:** the text received before the error is typed out, then the error line appears, as it does today without the reveal.
- **Leaving `/chat`:** unmounting still aborts the stream as today. A reply whose text had fully arrived is kept in full; when the visitor comes back, it renders in full with its details lines. _(My call.)_
- **Reduced motion:** when `prefers-reduced-motion: reduce` matches, the shown length is always the full length, so text appears as it arrives (today's behaviour).
- **Scrolling:** the view keeps following the bottom as the text is typed, without a smooth-scroll animation per frame. The smooth scroll runs only when a message is added; while a reply is in progress, the instant follow scroll alone keeps the bottom in view (including when the details lines appear, and with reduced motion), so the two never overlap.

## Web (`apps/web/src/`)

- `services/typewriter.ts` (new, pure, no React): the reveal step `advanceTypewriter(progress, targetLength, elapsedMs)`, the whole-character helpers and the rate constants. Tested without a DOM or timers.
- `services/chat-session.ts`: a pure helper to cut the last `model` message to a given length and mark it stopped (the existing `markStopped` keeps its current behaviour for a stop with nothing shown). `createChatStore` gains the "greeting shown" flag (read and set through the store, kept for the page's lifetime like the conversation).
### Components

State lives in the smallest component that renders it (the owner's rule, added to `apps/web/AGENTS.md`): typing in the input or a typewriter frame must not re-render the chat around it.

- `components/chat/ChatInput` (new): the form, the text field, its `input` state and the `SEND`/`STOP` button. Props: `busy`, `onSend(text)`, `onStop()`. Typing re-renders only this component. It replaces the input markup and state now in `TerminalChat`; the look and behaviour are unchanged (`maxLength`, placeholder, Enter does nothing while busy).
- `components/chat/TypewriterMessage` (new): renders one message being typed. The shown length, the `requestAnimationFrame` loop (running while it is behind) and the reduced-motion read (`window.matchMedia`) live in its hook `useTypewriter` in `services/use-typewriter.ts`; the component renders `ChatMessage` with the shown prefix, shows `> THINKING...` while nothing is shown, and adds the footer lines once it has caught up. It tells its owner once when typing is done (`onTypingDone`). Per-frame updates re-render only this component.
- The owner reads the shown length only when it needs it (on `STOP`), without re-rendering on each frame, for example through a ref the component keeps up to date. _(The exact mechanism is left to the builder.)_
- `components/chat/TerminalChat`: keeps the conversation, the abort controller and the "in progress" state (now: until `onTypingDone`). It renders the finished messages with `ChatMessage`, the greeting (on its first showing) and the reply in progress with `TypewriterMessage`, and `ChatInput` at the bottom. Its own "THINKING" markup moves into `TypewriterMessage`.
- `ChatMessage` is unchanged: it already renders whatever `message` and `footerLines` it is given.
- Stories: `ChatInput.stories.tsx` (idle and busy) and `TypewriterMessage.stories.tsx` (typing a reply, the greeting), following the rule that presentational components have stories.
- Out of scope: the finished messages still re-render when a stream delta arrives (a new messages array); deltas are few, and memoising the list is not part of this spec.

## Constraints

- No new dependencies (constitution principle 1).
- The reveal logic lives in `services/` as plain functions; the component only renders and holds UI state (principle 3).
- Tests run with the locked dependencies only, no network or keys (principle 4).
- Code style and file roles from `AGENTS.md` and `apps/web/AGENTS.md`.

## Testing

| File | Checks |
| --- | --- |
| `services/typewriter.test.ts` | Base rate over a given elapsed time; a large backlog is shown within 2 s, with the raised rate held until caught up; never past the received length; no change when caught up; a long gap (background tab) catches up fully |
| `services/chat-session.test.ts` | Cutting the last reply to the shown length and marking it stopped; no change to other messages; the greeting flag starts unset and stays set once set |
| `ChatInput.test.tsx` | Sends the text as typed and clears the field; ignores empty input; shows `STOP` while busy and calls `onStop`; Enter does nothing while busy |
| `TypewriterMessage.test.tsx` | Shows a growing prefix as frames advance (stubbed `requestAnimationFrame`); `> THINKING...` while nothing is shown; footer lines only once caught up; `onTypingDone` called once; full text at once with reduced motion |
| `TerminalChat.test.tsx` | A streamed reply ends with its full text and then its details lines; details lines are not shown while the text is still being typed; `STOP` mid-typing keeps the shown prefix and `[STOPPED]`, and the next request sends only that prefix; with reduced motion the text appears at once; the greeting types on the first mount, renders in full on a remount, and finishes at once when a message is sent; existing tests still pass (with reduced motion stubbed on, or by advancing the frame loop) |

## Documentation

- `apps/web/AGENTS.md`: `services/typewriter.ts` in the services list; `ChatInput` and `TypewriterMessage` in the components list; the component-split rule (already added with this spec).
- `MEMORY.md`: chat status line mentions the reveal; roadmap updated.

## Acceptance criteria

1. `bun run test`, `bun run typecheck`, `bun run build`, `bun run lint` and `bun run format:check` pass.
2. Locally (`bun run dev`), a reply types out at a steady pace, a long reply finishes within about 2 s of fully arriving, and the details lines appear when the typing ends.
3. The greeting types out on the first visit to `/chat` and shows in full after navigating away and back.
4. `STOP` during typing keeps the shown text with `[STOPPED]`, and the next question is answered without the hidden rest of the reply.
5. With React DevTools' "highlight updates" on, typing in the input highlights only the input area, and a reply being typed highlights only that reply.
6. With "reduce motion" turned on in the OS, replies appear as they arrive.

## Left to the builder

- Helper names and the exact signature of the reveal step, within the code style rules.
- How the frame loop is driven in component tests (a stubbed `requestAnimationFrame`, a stubbed `matchMedia`, or both).
- Commit order, as long as each commit passes the tests.
