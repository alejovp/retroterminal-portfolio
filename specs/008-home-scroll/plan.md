# Home Scroll Story Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Home panel with a five-section scroll story inside the monitor screen, animated with native CSS scroll-driven animations.

**Architecture:** `main` becomes a size container so sections can be `100cqh` tall. `Home` composes five section components in `pages/Home/`; motion lives in one stylesheet, `pages/Home/home-scroll.css`, entirely inside a `@supports (animation-timeline: view())` + `prefers-reduced-motion: no-preference` gate, so the same markup renders statically without it. Only `StackSection` (`aboutQuery`) and `ProjectsSection` (`projectsQuery`) read data.

**Tech Stack:** React 19, Tailwind v4, CSS scroll-driven animations, TanStack Query, Testing Library + happy-dom, `bun test`.

**Spec:** `specs/008-home-scroll/spec.md`

## Global Constraints

- No new dependencies; no scroll event listeners; animate only `transform` and `opacity` (no `filter`).
- Every motion-only rule sits inside `@supports (animation-timeline: view()) { @media (prefers-reduced-motion: no-preference) { … } }`.
- Copy, verbatim: `HELLO_WORLD`, `A portfolio built as a working retro terminal.`, `SCROLL ↓`, `I build fast, accessible interfaces with React and TypeScript, and I care about the details you feel but never notice.`, `SELECTED_WORK`, `> WHAT_NEXT?`, `VIEW_PROJECTS`, `TALK_TO_AI`, `SOURCE`.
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

**Files:** Modify `apps/web/AGENTS.md` (Home layout and decisions: replace the boot-lines decision with the scroll story, `home-scroll.css`, the motion gate, `container-type: size` on `main`), `MEMORY.md` (spec 008 line; typewriter numbering clash note), `specs/008-home-scroll/spec.md` (status).

- [ ] **Step 1:** Update docs.
- [ ] **Step 2:** `bun run test && bun run typecheck && bun run lint && bun run format:check && bun run build` → all PASS, 0 lint warnings.
- [ ] **Step 3: Browser** (`bun run dev`, Chrome via Playwright) at 1440×900 and 390×844: hero zooms out, words light up, rows slide opposite ways, projects pin and slide sideways to the last card then release, CTA items slide in in order; reduced motion emulated → static layout (Review Focus 1); Projects, About, Chat, Admin unchanged; no console errors.
- [ ] **Step 4: Commit** `docs: describe the home scroll story`.
