# Chat Typewriter Reveal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Type out the greeting and each new chat reply character by character, with details lines after the typing, `STOP` keeping what was shown, and no animation for reduced motion.

**Architecture:** A pure `services/typewriter.ts` step function decides how far the reveal moves each frame. `TypewriterMessage` owns the per-frame state and the `requestAnimationFrame` loop; `ChatInput` owns the field's text. `TerminalChat` keeps the conversation and the request, and only learns the shown length through a ref when `STOP` is pressed.

**Tech Stack:** React 19, Testing Library + happy-dom 21 (supports `matchMedia` and `requestAnimationFrame`), Storybook, `bun test`.

**Spec:** `specs/008-chat-typewriter/spec.md`

**Status:** implemented; the local walkthrough is the owner's.

## Global Constraints

- Constants: `TYPEWRITER_BASE_CHARS_PER_SECOND = 50`, `TYPEWRITER_CATCH_UP_MS = 2000`.
- Media query, verbatim: `(prefers-reduced-motion: reduce)`, read once when `TypewriterMessage` mounts.
- Copy unchanged, verbatim: `> THINKING...`, `[STOPPED]`, `STOP`, `Send`, `ENTER COMMAND...`, `ERR: CONNECTION_LOST.`.
- No API, shared package or dependency changes. Components never call `fetch` (principle 3).
- State lives in the smallest component that renders it: keystrokes re-render only `ChatInput`, frames only `TypewriterMessage`.
- Code style from `AGENTS.md` (empty line between blocks, plain `if`s, descriptive names, no comments) and file roles from `apps/web/AGENTS.md` (one named-export component per folder with its test and a story).
- Subagent models per `.claude/rules/subagent-models.md`.
- Each commit passes `bun run test`, `bun run typecheck`, `bun run lint` and `bun run format:check`.

## Review Focus

1. **A long reply arriving in one delta** (2,000 characters) must be fully shown about 2 s later, not trail off as the backlog shrinks. Pinned in Task 1 (`'shows a large backlog within 2 s'`).
2. **`STOP` after the stream has ended but while typing continues** (no open request) must still cut the text and add `[STOPPED]`; today `handleStop` returns early without a controller. Pinned in Task 5.
3. **A frame with no elapsed time or a negative one** (first frame, clock quirks) must not move the reveal backwards or produce `NaN`. Pinned in Task 1.
4. **A complete reply with no text** (`done` with `length`) must show its details at once and free the input, with motion on. Pinned in Task 3.
5. **Unmounting while frames are queued** must cancel the loop without errors or state updates. Pinned in Task 3.

---

### Task 1: Typewriter step function

**Files:**
- Create: `apps/web/src/services/typewriter.ts`, `apps/web/src/services/typewriter.test.ts`

**Interfaces:**
- Produces:
  - `TYPEWRITER_BASE_CHARS_PER_SECOND`, `TYPEWRITER_CATCH_UP_MS` (values above)
  - `type TypewriterProgress = { position: number; charsPerSecond: number }` (`position` is fractional)
  - `TYPEWRITER_START: TypewriterProgress` = `{ position: 0, charsPerSecond: 50 }`
  - `advanceTypewriter(progress: TypewriterProgress, receivedLength: number, elapsedMs: number): TypewriterProgress`
  - `typedLength(progress: TypewriterProgress): number` = `Math.floor(progress.position)`

- [ ] **Step 1: Write the failing tests**
  - `'types 50 characters per second'`: `advanceTypewriter(TYPEWRITER_START, 100, 1000).position` is `50`
  - `'moves a fraction of a character in a short frame'`: `advanceTypewriter(TYPEWRITER_START, 100, 16).position` `toBeCloseTo(0.8)`
  - `'shows a large backlog within 2 s'`: from `TYPEWRITER_START` with 2000 received, after 1000 ms `position` is `1000` and `charsPerSecond` `1000`; another 1000 ms gives `position` `2000` and `charsPerSecond` back to `50`
  - `'raises the rate when more text arrives'`: after `advanceTypewriter(TYPEWRITER_START, 100, 1000)` (position 50), `advanceTypewriter(that, 3050, 1000).position` is `1550`
  - `'never passes the received length'`: `advanceTypewriter(TYPEWRITER_START, 10, 1000).position` is `10`
  - `'does not move without elapsed time or when caught up'`: elapsed `0` and `-5` return the same position; `{ position: 5, charsPerSecond: 50 }` with 5 received stays at 5
  - `'catches up fully after a long gap'`: 500 received, 60 000 ms → `500`
  - `'typedLength floors the position'`: `{ position: 10.9, … }` → `10`
- [ ] **Step 2:** Run `cd apps/web && bun test src/services/typewriter.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement. Rule: `backlog = receivedLength - position`; if `elapsedMs <= 0` or `backlog <= 0`, return the progress unchanged (reset `charsPerSecond` to base when caught up). Otherwise `rate = max(progress.charsPerSecond, base, backlog * 1000 / TYPEWRITER_CATCH_UP_MS)`, `position = min(receivedLength, position + rate * elapsedMs / 1000)`, and `charsPerSecond` goes back to base once `position === receivedLength`.
- [ ] **Step 4:** Run the test file. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): add the typewriter step function`.

### Task 2: Stop at the shown length and the greeting flag

**Files:**
- Modify: `apps/web/src/services/chat-session.ts`, `apps/web/src/services/chat-session.test.ts`
- Modify: `apps/web/src/components/chat/ChatSessionProvider/ChatSessionProvider.tsx` and its test

**Interfaces:**
- Produces:
  - `stopAtShownLength(messages: ChatMessage[], shownLength: number): ChatMessage[]`: the last `model` message's text cut to `shownLength`, then `markStopped`; unchanged when the last message is not `model`
  - `ChatStore` gains `isGreetingShown(): boolean` (starts `false`) and `markGreetingShown(): void`
  - `useTypeGreeting(): boolean` in `ChatSessionProvider.tsx`: `true` only for the first component to mount after the store was created (read once with a `useState` initializer, then `markGreetingShown()` in an effect)

- [ ] **Step 1: Write the failing tests**
  - `chat-session.test.ts`: `'stopAtShownLength cuts the reply and marks it stopped'` (`'Hello world'`, 5 → `'Hello'`, `stopped: true`; earlier messages are the same objects); `'stopAtShownLength with nothing shown keeps an empty stopped reply'`; `'stopAtShownLength ignores a last user message'`; `'the greeting flag starts unset and stays set'`
  - `ChatSessionProvider.test.tsx`: `'useTypeGreeting is true on the first mount only'`: a probe rendering `String(useTypeGreeting())` shows `true`, and after unmounting and remounting it inside the same provider shows `false`
- [ ] **Step 2:** Run `cd apps/web && bun test src/services/chat-session.test.ts src/components/chat/ChatSessionProvider`. Expected: FAIL.
- [ ] **Step 3:** Implement the helper, the store flag and the hook.
- [ ] **Step 4:** Run the same tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): stop a reply at the shown length and track the greeting`.

### Task 3: `TypewriterMessage` and the test helpers

**Files:**
- Create: `apps/web/src/components/chat/TypewriterMessage/TypewriterMessage.tsx`, `TypewriterMessage.test.tsx`, `TypewriterMessage.stories.tsx`
- Modify: `apps/web/tests/test-utils.tsx`

**Interfaces:**
- Consumes: Task 1's `TYPEWRITER_START`, `advanceTypewriter`, `typedLength`; `ChatMessage` and `ChatMessageProps`
- Produces:
  - `TypewriterMessageProps extends Omit<ChatMessageProps, 'message'>` plus `text: string`, `complete: boolean`, `shownLengthRef?: React.RefObject<number>`, `onReveal?: () => void`, `onTypingDone?: () => void`
  - `TypewriterMessage` behaviour:
    - shown length 0 and not `complete` → the thinking line, markup moved verbatim from `TerminalChat`: `<div className="flex justify-start"><div className="text-green-500 animate-pulse text-xs md:text-sm">{'>'} THINKING...</div></div>`
    - otherwise `ChatMessage` with `message={text.slice(0, shown)}`; `footerLines` only once typing is done (`complete` and shown equals `text.length`); renders nothing when there is no shown text and no footer line
    - `onTypingDone` exactly once when typing is done; never while not `complete`
    - frames run only while behind; each frame measures elapsed time from the previous frame's timestamp (the first frame only records it); `cancelAnimationFrame` on unmount
    - `shownLengthRef.current` always equals the shown length; `onReveal` after each frame that grew it
    - reduced motion → shown length is always `text.length`
  - `stubReducedMotion(reduce: boolean): void` in `test-utils.tsx`: `spyOn(window, 'matchMedia')` returning a `MediaQueryList`-shaped object whose `matches` is `reduce && query === '(prefers-reduced-motion: reduce)'`
  - `stubAnimationFrames(): { advance(ms: number): void }` in `test-utils.tsx`: stubs `requestAnimationFrame`/`cancelAnimationFrame` with a manual queue and clock; `advance` moves the clock in 16 ms steps, running the queued callbacks with the clock time inside `act`

- [ ] **Step 1: Write the failing tests** (each with `stubAnimationFrames()` and `stubReducedMotion(false)` unless stated; text `'HELLO VISITOR, THIS IS SYS_99 SPEAKING'`)
  - `'types the text gradually'`: after `advance(100)` the shown text is a non-empty strict prefix; after `advance(5000)` the full text is shown
  - `'shows the thinking line before any text'`: `text=''`, `complete={false}` → `> THINKING...`
  - `'shows the footer lines only after typing'`: `footerLines={['THOUGHT FOR 1 S · MODEL']}`, `complete`; absent after `advance(100)`, present after `advance(5000)`
  - `'calls onTypingDone once, and only when complete'`: not called after `advance(5000)` with `complete={false}`; after rerendering with `complete` called once, still once after `advance(1000)`
  - `'a complete reply without text finishes at once'`: `text=''`, `complete`, `footerLines={['[NO TEXT RETURNED]']}` → line shown and `onTypingDone` called once with no `advance`
  - `'shows everything at once with reduced motion'`: `stubReducedMotion(true)` → full text, footer lines and `onTypingDone` without `advance`
  - `'keeps the shown length ref up to date'`: after `advance(100)`, `ref.current` equals the shown text's length
  - `'cancels the frame loop on unmount'`: unmount mid-typing → `cancelAnimationFrame` called; `advance(1000)` afterwards does not throw
- [ ] **Step 2:** Run `cd apps/web && bun test src/components/chat/TypewriterMessage`. Expected: FAIL.
- [ ] **Step 3:** Implement the helpers, the component and the stories (`TypingReply`: complete, a few sentences and two footer lines; `Greeting`: `GREETING`, no footer lines).
- [ ] **Step 4:** Run the same tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(web): add TypewriterMessage`.

### Task 4: `ChatInput`

**Files:**
- Create: `apps/web/src/components/chat/ChatInput/ChatInput.tsx`, `ChatInput.test.tsx`, `ChatInput.stories.tsx`
- Modify: `apps/web/src/components/chat/TerminalChat/TerminalChat.tsx`

**Interfaces:**
- Produces: `ChatInput({ busy, onSend, onStop }: { busy: boolean; onSend: (text: string) => void; onStop: () => void })`. Holds the `input` state; the form, `>` prompt, input (`maxLength={MAX_USER_CHARS}`) and the keyed `STOP`/`Send` buttons are moved verbatim from `TerminalChat`. Submit ignores blank input and does nothing while `busy`; otherwise it calls `onSend(input)` (as typed, not trimmed) and clears the field.
- `TerminalChat`: `handleSubmit(event)` becomes `sendMessage(text: string)`; it renders `<ChatInput busy={isLoading} onSend={sendMessage} onStop={handleStop} />`. No behaviour change.

- [ ] **Step 1: Write the failing tests**: `'sends the text as typed and clears the field'` (`'hello there{Enter}'`); `'ignores blank input'` (`'   {Enter}'`); `'shows STOP while busy and calls onStop'`; `'Enter does nothing while busy'` (`onSend` not called, field keeps `'next'`); `'limits the input to MAX_USER_CHARS'` (`maxLength` attribute).
- [ ] **Step 2:** Run `cd apps/web && bun test src/components/chat/ChatInput`. Expected: FAIL.
- [ ] **Step 3:** Implement `ChatInput` and its stories (`Idle`, `Busy`), and switch `TerminalChat` to it.
- [ ] **Step 4:** Run `cd apps/web && bun test src/components/chat`. Expected: PASS, including every existing `TerminalChat` test unchanged.
- [ ] **Step 5:** Commit `refactor(web): move the chat input into ChatInput`.

### Task 5: Typewriter in `TerminalChat`, docs and final verification

**Files:**
- Modify: `apps/web/src/components/chat/TerminalChat/TerminalChat.tsx`, `TerminalChat.test.tsx`
- Modify: `apps/web/src/pages/Chat/Chat.test.tsx`
- Modify: `apps/web/AGENTS.md`, `MEMORY.md`, `specs/008-chat-typewriter/plan.md` (status line)

**Interfaces:**
- Consumes: Task 2's `stopAtShownLength` and `useTypeGreeting`; Task 3's `TypewriterMessage`; Task 4's `ChatInput`
- `TerminalChat` changes:
  - `isLoading` is replaced by `replyInProgress: { complete: boolean; errorLine?: string } | null`; busy is `replyInProgress !== null`. A `shownLengthRef = useRef(0)` is reset on each send.
  - Stream ends normally → `complete: true`. Error with text received → `{ complete: true, errorLine }` (the line is added by `handleTypingDone` via `finishWithError`). Error without text → `finishWithError` at once and `replyInProgress` back to `null`, as today.
  - `handleTypingDone`: adds the pending error line if any, then `replyInProgress` → `null`.
  - `handleStop`: works whenever busy, with or without an open request (abort only if there is one): `stopAtShownLength(messages, shownLengthRef.current)`, then `replyInProgress` → `null`.
  - `greetingTyping` state starts from `useTypeGreeting()`; `sendMessage` and the greeting's `onTypingDone` set it to `false`.
  - Rendering: the last message while busy → `TypewriterMessage` (`complete`, `footerLines={replyFooterLines(message)}`, `shownLengthRef`, `onReveal`, `onTypingDone={handleTypingDone}`); the first message while `greetingTyping` → `TypewriterMessage` with `complete`; everything else as today. The thinking-line markup is removed (it lives in `TypewriterMessage`).
  - `onReveal` scrolls `messagesEndRef` into view with `{ block: 'end' }` (no smooth scroll); the existing smooth scroll on new messages stays.

- [ ] **Step 1: Keep the existing tests on reduced motion**: `beforeEach(() => stubReducedMotion(true))` in `TerminalChat.test.tsx`'s current `describe` and in `Chat.test.tsx`.
- [ ] **Step 2: Write the failing tests** in a new `describe('TerminalChat typewriter')` with `stubReducedMotion(false)` and `stubAnimationFrames()`, using `openStream()` and waiting for the fetch and stream reads before advancing frames:
  - `'types the greeting on the first mount and shows it in full after a remount'`: `GREETING` absent at first, present after `advance(5000)`; after unmounting and remounting `TerminalChat` in the same provider, present with no `advance`
  - `'sending a message shows the rest of the greeting at once'`
  - `'shows the details lines only after the reply is typed'`: a 200-character delta and a `done` with `thinkingMs: 1000` and model `test/model`; after `advance(100)` no `THOUGHT FOR 1 S · MODEL` and `STOP` shown; after `advance(5000)` the line and `Send` shown
  - `'STOP while typing keeps the shown text, even after the stream ended'`: the same reply fully received; `advance(200)`, click `STOP` → `[STOPPED]`, the shown text is a strict non-empty prefix; sending `'next'` puts exactly that prefix in the second request's assistant message
  - `'an error partway is shown after the received text is typed'`: delta then `error`; `ERR: CONNECTION_LOST.` absent after `advance(100)`, present after `advance(5000)` with the full text
  - `'leaving mid-typing keeps the full reply with its details'`: reply received with `done`, `advance(100)`, unmount and remount → full text and details, no `[STOPPED]`
- [ ] **Step 3:** Run `cd apps/web && bun test src/components/chat src/pages/Chat`. Expected: the new tests FAIL, the existing ones PASS.
- [ ] **Step 4:** Implement the `TerminalChat` changes.
- [ ] **Step 5:** Run the same tests. Expected: PASS.
- [ ] **Step 6: Docs.** `apps/web/AGENTS.md`: `typewriter.ts` in the services list; `chat/ChatInput` and `chat/TypewriterMessage` with the UI kit's `chat/ChatMessage` line. `MEMORY.md`: chat status line mentions the typewriter reveal (greeting and replies, details after typing, `STOP` cuts to the shown text, reduced motion off); roadmap gains spec 008. This plan's header gains `**Status:** implemented; the local walkthrough is the owner's.`
- [ ] **Step 7: Verify.** In the worktree run `bun install --frozen-lockfile`, then `bun run test`, `bun run typecheck`, `bun run build`, `bun run lint` and `bun run format:check`. Expected: all pass with 0 lint warnings.
- [ ] **Step 8:** Commit `feat(web): type out chat replies and the greeting` (docs included).
