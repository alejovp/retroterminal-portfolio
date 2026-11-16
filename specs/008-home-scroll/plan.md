# Home Scroll Story Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Home panel with a five-section scroll story inside the monitor screen, animated with native CSS scroll-driven animations.

**Architecture:** `main` becomes a size container so sections can be `100cqh` tall. `Home` composes five section components in `pages/Home/`; motion lives in one stylesheet, `pages/Home/home-scroll.css`, entirely inside a `@supports (animation-timeline: view())` + `prefers-reduced-motion: no-preference` gate, so the same markup renders statically without it. Only `StackSection` (`aboutQuery`) and `ProjectsSection` (`projectsQuery`) read data.

**Tech Stack:** React 19, Tailwind v4, CSS scroll-driven animations, TanStack Query, Testing Library + happy-dom, `bun test`.

**Spec:** `specs/008-home-scroll/spec.md`

## Global Constraints

- No new dependencies; no scroll event listeners; animate only `transform` and `opacity` (no `filter`).
- Every motion-only rule sits inside `@supports (animation-timeline: view()) { @media (prefers-reduced-motion: no-preference) { … } }`.
- Copy, verbatim: `HELLO_WORLD`, `A portfolio built as a working retro computer.`, `SCROLL ↓`, `I build fast, accessible interfaces with React and TypeScript, and I care about the details you feel but never notice.`, `SELECTED_WORK`, `> WHAT_NEXT?`, `VIEW_PROJECTS`, `TALK_TO_AI`, `SOURCE`.
- Repo URL `https://github.com/alejovp/retroterminal-portfolio` (same tab).
- Code style from `AGENTS.md`: plain `if`s, descriptive names, blank lines between blocks, no comments, named exports, one component per file.
- Each commit passes `bun run test`, `bun run typecheck`, `bun run lint` with **0 warnings** (count them: lint exits 0 on warnings) and `bun run format:check`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; work on `feat/home-scroll`.

## Review Focus

1. **Browser without scroll-driven animations, or reduced motion:** every word lit, rows still, cards in a horizontally scrollable row, buttons visible, no tall empty pinned area. Checked by hand (Task 5, reduced motion emulation) and pinned by the CSS gate structure.
2. **API asleep on Render:** hero, statement and CTA render at once; projects show `WAKING UP ARCHIVE SERVICE...`; stack appears when data arrives. Pinned in Task 3 and Task 4 tests.
3. **1 or 2 projects:** no pinned section and no tall empty scroll. Pinned in Task 4 (`'does not pin with fewer than three projects'`).
4. **Other pages after `container-type: size` on `main`:** Projects, About, Chat, Admin look unchanged and still scroll. Checked by hand in Task 5.
5. **Screen readers on the moving rows:** each skill is read once. Pinned in Task 3.

---

### Task 1: Size container on `main`

**Files:** Modify `apps/web/src/routes/__root.tsx`, `apps/web/tests/page-load.test.ts`.

- [ ] **Step 1: Test** `'main is a size container for the home sections'` in `page-load.test.ts`: read `src/routes/__root.tsx` and expect the `<main className="…">` classes to contain `[container-type:size]`.
- [ ] **Step 2: Run** `cd apps/web && bun test tests/page-load.test.ts` → FAIL.
- [ ] **Step 3:** Add `[container-type:size]` to `main`'s classes.
- [ ] **Step 4: Run** → PASS; full checks. **Step 5: Commit** `feat(web): make the main screen area a size container`.

### Task 2: Home skeleton with hero, statement and call to action

**Files:** Create `apps/web/src/pages/Home/HeroSection.tsx`, `StatementSection.tsx`, `CallToActionSection.tsx`, `home-scroll.css`, `split-words.ts`, `split-words.test.ts`; rewrite `Home.tsx` and `Home.test.tsx`.

**Interfaces:**

- Produces: `splitWords(sentence: string): string[]`; `HeroSection`, `StatementSection`, `CallToActionSection`: `React.FC` with no props; `Home` renders `HeroSection`, `StatementSection`, `StackSection` and `ProjectsSection` (added in Tasks 3–4), `CallToActionSection`, in that order, each a `section` with `data-section="hero" | "statement" | "stack" | "projects" | "cta"`.
- CSS class contract (used by the stylesheet): `.home-section` (`min-height: 100cqh`), `.hero-title`, `.hero-hint`, `.statement-word`, `.cta-item` (with inline `--item-index`).

- [ ] **Step 1: Tests.** `split-words.test.ts`: `'splits on single spaces and keeps punctuation'` (`'a b, c.'` → `['a', 'b,', 'c.']`); `'ignores repeated spaces'`. `Home.test.tsx` (replace the old boot-line tests): `'renders the sections in order'` (`data-section` order hero, statement, cta with no data; stack/projects absent while their queries have no data); `'uses HELLO_WORLD as the page heading'`; `'shows the tagline'`; `'splits the statement into words that read as the sentence'` (count of `.statement-word` = word count; the `p` text equals the sentence); `'links to projects, chat and source with icons'`; `'no longer shows the boot lines'` (`queryByText(/INITIALIZING PORTFOLIO SEQUENCE/)` is null).
- [ ] **Step 2: Run** `cd apps/web && bun test src/pages/Home` → FAIL.
- [ ] **Step 3: Implement.**
  - `Home.tsx`: no health query, no timer; imports `./home-scroll.css`; root `div` with the sections.
  - Hero: `h1.hero-title` (`font-terminal`, about `text-6xl md:text-9xl`, amber), tagline `p`, `.hero-hint` `SCROLL ↓`; content centred in `.home-section`.
  - Statement: one `p` (`font-prime`, about `text-2xl md:text-5xl`, max width ~ 20ch per line), each word a `span.statement-word` followed by a space text node.
  - CTA: `> WHAT_NEXT?` line and the three `Button`s (`size="lg"`, icons, `VIEW_PROJECTS` contained, others outlined), each wrapped in `.cta-item` with `style={{ '--item-index': n }}`.
  - `home-scroll.css` inside the gate:
    - `.hero-title`: `animation: hero-zoom linear both; animation-timeline: view(); animation-range: exit 0% exit 100%;` keyframes to `transform: scale(3); opacity: 0`.
    - `.hero-hint`: fades out over `exit 0% exit 30%`.
    - `.statement-word`: `opacity: 0.25` base, `animation: word-light linear both; animation-timeline: view(); animation-range: cover 30% cover 50%;` to `opacity: 1`.
    - `.cta-item`: from `translateY(2rem); opacity: 0` to rest, `animation-timeline: view()`, `animation-range: entry calc(var(--item-index) * 10%) entry calc(60% + var(--item-index) * 10%)`.
- [ ] **Step 4: Run** → PASS; full checks (0 lint warnings). **Step 5: Commit** `feat(web): start the home scroll story with hero, statement and call to action`.

### Task 3: Stack section

**Files:** Create `apps/web/src/pages/Home/StackSection.tsx`, `StackSection.test.tsx`, `split-rows.ts`, `split-rows.test.ts`; modify `Home.tsx`, `home-scroll.css`.

**Interfaces:**

- Produces: `splitIntoTwoRows<T>(items: T[]): [T[], T[]]` (first row gets the extra item when odd); `StackSection: React.FC`. Class contract: `.stack-row` with `data-direction="left" | "right"`.

- [ ] **Step 1: Tests.** `split-rows.test.ts`: 5 items → 3 + 2; 4 → 2 + 2; 0 → `[[], []]`. `StackSection.test.tsx` (`setQueryData(queryKeys.about, …)` or pending client): `'renders each skill once for screen readers in two rows'` (each skill appears once outside `[aria-hidden="true"]`, twice in total; two `.stack-row`s with directions left and right); `'renders nothing while skills load'`; `'renders nothing without skills'` (about `null` and `{ bio: [], skills: [] }`).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Each row: a flex track `whitespace-nowrap` holding the chips (`Tag`) then the same chips in an `aria-hidden` group. CSS in the gate: `.stack-row[data-direction="left"]` animates `translateX(0)` → `translateX(-25%)`, `right` from `translateX(-25%)` → `translateX(0)`, `animation-timeline: view()`, `animation-range: cover 0% cover 100%`. Section clips horizontally (`overflow-x: clip`). Mount between statement and CTA in `Home`.
- [ ] **Step 4: Run** → PASS; full checks. **Step 5: Commit** `feat(web): add the stack rows to the home scroll story`.

### Task 4: Projects section

**Files:** Create `apps/web/src/pages/Home/ProjectsSection.tsx`, `ProjectsSection.test.tsx`; modify `Home.tsx`, `home-scroll.css`.

**Interfaces:**

- Produces: `ProjectsSection: React.FC`; `export const pinFromCardCount = 3`. Markup: `section.projects-section` with `data-pinned="true" | "false"` and inline `--card-count`; inside, `.projects-frame` (the sticky frame) holding the heading and `.projects-track` (the card row).

- [ ] **Step 1: Tests** (with `setQueryData(queryKeys.projects, …)`, `stubFetch` hanging for pending):
  - `'renders the first four projects in order'` (5 given → 4 titles, in order)
  - `'pins with three or more projects'` (`data-pinned="true"`, `--card-count` is `3`)
  - `'does not pin with fewer than three projects'` (2 → `data-pinned="false"`)
  - `'shows the archive status while the API wakes'` (pending past 800 ms → `WAKING UP ARCHIVE SERVICE...`, using fake timers or `act` + wait as `Projects.test.tsx` does)
  - `'renders nothing without projects'`
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Reuse `useArchiveStatus` + `ArchiveStatus` like `Projects.tsx`; cards are `ProjectCard` inside `.projects-track` (flex, gap, each card `w-[80cqw] md:w-[40cqw] shrink-0`). Static layout: track `overflow-x: auto`. CSS in the gate, only for `[data-pinned="true"]`: section `height: calc(100cqh + var(--card-count) * 70cqh)`; `.projects-frame` `position: sticky; top: 0; height: 100cqh; overflow: hidden`; track `overflow: visible`, `animation: track-slide linear both; animation-timeline: view(); animation-range: contain 0% contain 100%;` from `translateX(0)` to `translateX(calc(-100% + 100cqw))`. Mount between stack and CTA in `Home`; heading `SELECTED_WORK`.
- [ ] **Step 4: Run** → PASS; full checks. **Step 5: Commit** `feat(web): add pinned selected work to the home scroll story`.

### Task 5: Docs and browser verification

**Files:** Modify `apps/web/AGENTS.md` (Home layout and decisions: replace the boot-lines decision with the scroll story, `home-scroll.css`, the motion gate, `container-type: size` on `main`), `MEMORY.md` (spec 008 line), `specs/008-home-scroll/spec.md` (status).

- [ ] **Step 1:** Update docs.
- [ ] **Step 2:** `bun run test && bun run typecheck && bun run lint && bun run format:check && bun run build` → all PASS, 0 lint warnings.
- [ ] **Step 3: Browser** (`bun run dev`, Chrome via Playwright) at 1440×900 and 390×844: hero zooms out, words light up, rows slide opposite ways, projects pin and slide sideways to the last card then release, CTA items slide in in order; reduced motion emulated → static layout (Review Focus 1); Projects, About, Chat, Admin unchanged; no console errors.
- [ ] **Step 4: Commit** `docs: describe the home scroll story`.

---

# Revision 2 — power button, boot screen and signal-loss hero

**Goal:** Implement the spec's "Revision 2": a working PWR button with a timed CRT power-off/on over the whole screen, a BIOS boot screen on page load that covers the API wake-up, and a signal-loss hero.

**Architecture:** A pure reducer (`screen-power.ts`) owns the power states. `MonitorChassis` holds the reducer state, wraps the grid, content and boot screen in `.screen-picture` (the only animated layer, keyed by `data-power` on the aperture), and turns the PWR light into a button. `BootScreen` is a shared component that reads `healthQuery` and reports when it is done. Power keyframes live in `MonitorChassis/monitor-chassis.css`; the hero bands in `home-scroll.css`.

**Spec:** `specs/008-home-scroll/spec.md` (section "Revision 2")

## Global Constraints (revision 2)

- Everything in the revision 1 Global Constraints still applies, plus: **no inline styles** (`style` props, including CSS variables) and **no `!important`**; per-element values go through data attributes or selectors.
- Copy, verbatim: `Power off`, `Power on`, `Starting up`, `AVP-2026 SYSTEM BIOS v1.0`, `MEMORY TEST ........ 64K OK`, `DISPLAY ............ AMBER CRT OK`, `ARCHIVE SERVICE .... CONNECTING...`, `ARCHIVE SERVICE .... OK`, `ARCHIVE SERVICE .... STILL WAKING`, `BOOTING PORTFOLIO_`.
- Timings: power-off 600 ms, power-on 700 ms, fallback timer = length + 300 ms; boot lines every 250 ms; archive timeout 4000 ms from the boot screen appearing; 400 ms beat before finishing.
- `.screen-picture` carries no `transform`/`will-change` in `on`; the content layer is hidden with `visibility: hidden` + `inert` + `aria-hidden` while booting or off.
- Keep the `{/* MONITOR CHASSIS */}` comment and the chassis classes the `page-load` tests read.

## Review Focus (revision 2)

1. **Tab in the background / animation never ends:** the PWR button must not stay dead. Pinned in Task 6 (fallback `animationFinished`) and Task 8 (`'recovers when the animation never reports its end'`).
2. **Reduced motion on first load:** no flash of the boot screen. Pinned in Task 8.
3. **Cold API:** the boot never lasts longer than about 4.4 s and says `STILL WAKING`. Pinned in Task 7.
4. **Pinned home sections after a power cycle:** statement and projects still pin and animate (no leftover transform). Checked in the browser in Task 10.
5. **Keyboard users during the boot:** Tab reaches the PWR button and does not skip; any other key skips. Pinned in Task 7.

---

### Task 6: Power state reducer

**Files:** Create `apps/web/src/components/shared/MonitorChassis/screen-power.ts`, `screen-power.test.ts`.

**Interfaces — produces:**

```ts
export type ScreenPower = 'booting' | 'on' | 'powering-off' | 'off' | 'powering-on';
export type ScreenPowerEvent =
  | { type: 'powerButtonPressed'; reducedMotion: boolean }
  | { type: 'animationFinished' }
  | { type: 'bootFinished' };
export function initialScreenPower(reducedMotion: boolean): ScreenPower;
export function nextScreenPower(state: ScreenPower, event: ScreenPowerEvent): ScreenPower;
export const powerOffMs = 600;
export const powerOnMs = 700;
```

- [ ] **Step 1: Tests** (one per row): `initialScreenPower(false)` → `booting`, `(true)` → `on`; `on` + press → `powering-off` (reduced motion → `off`); `off` + press → `powering-on` (reduced → `on`); `powering-off` + finished → `off`; `powering-on` + finished → `on`; `booting` + bootFinished → `on`; presses in `booting`, `powering-off`, `powering-on` are ignored; `animationFinished` in `on`, `off`, `booting` is ignored; `bootFinished` outside `booting` is ignored.
- [ ] **Step 2: Run** `cd apps/web && bun test src/components/shared/MonitorChassis/screen-power.test.ts` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(web): add the screen power state rules`.

### Task 7: Boot screen

**Files:** Create `apps/web/src/components/shared/BootScreen/BootScreen.tsx`, `BootScreen.test.tsx`, `BootScreen.stories.tsx`.

**Interfaces — produces:**

```ts
export interface BootScreenProps {
  onFinished: () => void;
  lineIntervalMs?: number; // default 250
  archiveTimeoutMs?: number; // default 4000
  finishDelayMs?: number; // default 400
}
export const BootScreen: React.FC<BootScreenProps>;
```

`BootScreen` reads `useQuery(healthQuery)`; renders `role="status"` with a visually hidden `Starting up` and `aria-hidden` lines (one `p` each); black opaque background, amber `font-terminal` text, top-left aligned; a blinking block cursor on the last line (CSS class, not inline).

- [ ] **Step 1: Tests** (render with short timings, e.g. `lineIntervalMs={5}`, `archiveTimeoutMs={60}`, `finishDelayMs={5}`; health via `setQueryData` or a hanging `stubFetch`):
  - `'announces itself to screen readers'` (`getByRole('status')` has text `Starting up`)
  - `'prints the BIOS lines in order'` (after waiting, the three first lines appear in order)
  - `'shows OK when the archive answers'` (health data set → `ARCHIVE SERVICE .... OK`, then `BOOTING PORTFOLIO_`, then `onFinished` called once)
  - `'shows STILL WAKING when the archive does not answer in time'` (hanging fetch → `STILL WAKING`, then `onFinished`)
  - `'shows STILL WAKING when the archive check fails'` (query error state via a rejecting `stubFetch` and a client with the health query in error)
  - `'finishes at once on a click'` and `'finishes at once on a key press'` (`user.keyboard('a')`, with long timings so only the skip can finish)
  - `'does not finish on Tab or modifier keys'` (`{Tab}`, `{Shift}` → `onFinished` not called)
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (local `useState` for the visible line count and archive result; timers in effects with cleanup; `window` keydown listener while mounted; a ref guard so `onFinished` runs once). Story: default and "cold API" (hanging).
- [ ] **Step 4: Run** → PASS; full checks. **Step 5: Commit** `feat(web): add the BIOS boot screen`.

### Task 8: Power button and power animations in the chassis

**Files:** Modify `apps/web/src/components/shared/MonitorChassis/MonitorChassis.tsx`; create `monitor-chassis.css`, `MonitorChassis.test.tsx`, `apps/web/tests/three-scene-stub.tsx` if the lazy grid needs stubbing.

**Interfaces — consumes:** Task 6 reducer, Task 7 `BootScreen`, `usePrefersReducedMotion`-style read of `matchMedia('(prefers-reduced-motion: reduce)')` (a small local helper `prefersReducedMotion(): boolean`).

- [ ] **Step 1: Tests** (stub `matchMedia`; mock the lazy `ThreeScene` module with a stub that renders `data-testid="three-scene"`; fire `animationEnd` on `.screen-picture` with `animationName`):
  - `'starts booting with the page hidden'` (boot `status` present; content wrapper has `inert` and `aria-hidden="true"`; button named `Power off`)
  - `'shows the page after the boot'` (boot finishes via a key press → content not inert, boot gone)
  - `'starts on with reduced motion'` (no boot status at all on first render)
  - `'powers off and on with the button'` (press → `data-power="powering-off"`; `animationEnd` `screen-power-off` → `off`, content inert, three-scene stub gone, button named `Power on`; press → `powering-on`; `animationEnd` `screen-power-on` → `on`, three-scene back)
  - `'ignores animation ends from inside the page'` (animationEnd on a child element does not change state)
  - `'recovers when the animation never reports its end'` (press, wait `powerOffMs + 300` → `off`)
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Aperture gets `data-power={state}`; `.screen-picture` wraps grid, content and boot screen, `onAnimationEnd` filtered by `event.target === event.currentTarget` and the two keyframe names; fallback `setTimeout` in an effect keyed on `powering-*`. Grid rendered unless `off`. Content wrapper: `inert` and `aria-hidden` while booting or off, class `screen-content-hidden` (visibility hidden). Boot screen rendered while `booting`. PWR becomes `<button type="button" aria-label=…>` with `p-2 -m-2` hit area; light classes switch on `off`. `monitor-chassis.css`: `[data-power="powering-off"] .screen-picture { animation: screen-power-off 600ms ease-in }`, `[data-power="powering-on"] .screen-picture, [data-power="booting"] .screen-picture { animation: screen-power-on 700ms ease-out }` (booting plays once), `[data-power="off"] .screen-picture { visibility: hidden }` over the black aperture; keyframes: power-off = squash to `scale(1.05, 0.004)` with a brightness bloom via an `::after` glowing line layer, then `scale(0, 0.004)`, opacity 0; power-on = reverse plus a two-step opacity flicker. Wrap all keyframes use in `@media (prefers-reduced-motion: no-preference)`.
- [ ] **Step 4: Run** → PASS; full suite (page-load chassis checks included). **Step 5: Commit** `feat(web): power the screen off and on from the PWR button and boot on load`.

### Task 9: Signal-loss hero

**Files:** Modify `apps/web/src/pages/Home/HeroSection.tsx`, `home-scroll.css`; create `HeroSection.test.tsx`.

- [ ] **Step 1: Tests:** `'keeps HELLO_WORLD as the heading name'` (`getByRole('heading', { level: 1, name: 'HELLO_WORLD' })`); `'draws the title as six hidden bands'` (6 `.hero-band` elements, each `aria-hidden` and with text `HELLO_WORLD`); `'keeps a hidden sizing copy'`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** `h1.hero-title` = visually hidden `HELLO_WORLD` + `span.hero-title-sizer` (aria-hidden, `visibility: hidden`) + 6 `span.hero-band` (aria-hidden, absolute, `inset: 0`). CSS outside the gate: `.hero-band:nth-child(n)` sets `clip-path: inset(top% 0 bottom% 0)` for six equal bands. Inside the gate: each band `animation: signal-tear-n steps(…) both; animation-timeline: view(); animation-range: exit 0% exit 70%`, keyframes jump `translateX` to different offsets (±4–30%) and drop `opacity` to 0 at staggered points; remove `hero-zoom`.
- [ ] **Step 4: Run** → PASS; full checks. **Step 5: Commit** `feat(web): make the hero title lose its signal on scroll`.

### Task 10: Docs and browser verification

**Files:** Modify `apps/web/AGENTS.md` (MonitorChassis power states, BootScreen, `monitor-chassis.css`, hero bands), `MEMORY.md` (spec 008 line), `specs/008-home-scroll/spec.md` (status).

- [ ] **Step 1:** Docs. **Step 2:** `bun run test && bun run typecheck && bun run lint && bun run format:check && bun run build` → all PASS, 0 lint warnings.
- [ ] **Step 3: Browser** (`bun run dev`, Playwright) at 1440×900 and 390×844: boot plays on load and finishes on its own and on a key; throttled `/api/health` shows `STILL WAKING` within ~4 s; PWR off/on over the whole screen, light changes, page state kept; after a power cycle the statement and projects still pin; signal-loss hero on scroll; reduced motion (no boot, instant power, static hero); other pages unchanged; no console errors.
- [ ] **Step 4: Commit** `docs: describe the power button, boot screen and signal-loss hero`.
