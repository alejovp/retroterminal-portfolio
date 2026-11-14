# Spec 008 — Home scroll story

- Status: approved 2026-11-14
- Date: 2026-11-14
- Branch: `feat/home-scroll`
- Depends on: spec 007 (UI kit), the `Button` `icon` prop and pixel icons (carried over from an earlier attempt)

## Goal

The home page tells a visiting senior engineer, usually one reviewing the owner during a hiring
process, who the owner is and what this site is, as a scroll-driven story inside the CRT
monitor's screen, in the style of modern product pages (things scale, slide, pin and light up
as you scroll). It replaces the current single panel.

## Background

- An earlier attempt (a Three.js system map of the app) was rejected by the owner: the design
  did not work and 3D was the wrong tool here. Nothing from it is kept except the `Button`
  `icon` prop and the three pixel icons.
- The owner chose to keep the monitor frame on every page; the effects happen inside its
  screen, where `main` is the scroll container.

## Audience and success

- Reader: a senior developer with a few minutes, judging skills.
- Success: scrolling the home page feels crafted and smooth; by the end they know who the owner
  is, the stack, a few real projects, and have one click to projects, the chat and the source.
- Anti-goals: jank or dropped frames; content that is unreadable without the animation; a
  page that breaks in a browser without scroll-driven animations; motion for users who asked
  for reduced motion.

## Approaches

| Approach | Trade-off | Outcome |
| --- | --- | --- |
| A. Native CSS scroll-driven animations (`animation-timeline: view()` / `scroll()`) + `position: sticky` | No dependency, runs off the main thread; browsers without support (some Firefox versions) get a static page | Chosen by the owner |
| B. Motion (`motion/react`) `useScroll` / `useTransform` | Same in every browser; new runtime dependency (~30 kB) needing a constitution change | Rejected |
| C. GSAP + ScrollTrigger | Most powerful pinning and timelines; new dependency, imperative, heaviest | Rejected |

## The story

Each section is about one screen tall (the visible height of `main`), in this order:

| # | Section | Content | Scroll effect |
| --- | --- | --- | --- |
| 1 | Hero | `HELLO_WORLD` as the page `h1` in very large terminal type; under it `A portfolio built as a working retro terminal.`; a small `SCROLL ↓` hint | As the hero leaves, the title scales up (to about 3×) and fades out, and the hint fades first; no blur filter (it is costly over the live grid canvas) |
| 2 | Statement | One sentence in large type: `I build fast, accessible interfaces with React and TypeScript, and I care about the details you feel but never notice.` | Each word goes from dim (25% opacity) to full amber as it crosses the middle of the screen |
| 3 | Stack | Two rows of skill chips from the CMS (`aboutQuery` `skills`), the first row with the first half of the list, the second with the rest (each row repeated so it never runs short) | The rows move horizontally in opposite directions as the section crosses the screen |
| 4 | Featured projects | Heading `SELECTED_WORK`; the first 4 projects from the CMS (`projectsQuery`, already in sort order), each rendered with the existing `ProjectCard` (its link button only when the project has a link) | With 3 or more cards, the section pins (sticky) and vertical scroll moves the row of cards sideways until the last card is in view; the pinned length grows with the card count. With 1–2 cards it is a plain row, no pin |
| 5 | Call to action | A terminal line `> WHAT_NEXT?` and the buttons `VIEW_PROJECTS` (`FolderIcon`), `TALK_TO_AI` (`ChatIcon`), `SOURCE` (`CodeIcon`, `href` to `https://github.com/alejovp/retroterminal-portfolio`, same tab) | The line and each button slide up and fade in, one after another, as the section enters |

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Stack | CSS only for motion: `animation-timeline: view()` for sections passing through the screen, `animation-range` to time them, `position: sticky` for the pinned section; no new dependency | Owner chose approach A; constitution principle 1 |
| Where the CSS lives | One stylesheet for the home page (`pages/Home/home-scroll.css`, imported by `Home.tsx`), with keyframes and `animation-timeline` rules; Tailwind classes for layout and colour | Tailwind v4 has no first-class utilities for scroll timelines; keeping them in one file keeps them readable |
| Section height | `main` gets `container-type: size` so sections can be `100cqh` tall (the visible height of the screen); the pinned section is `400cqh` tall with a `100cqh` sticky frame | Sections must match the screen, not the window, because the monitor frame takes part of the window |
| Feature detection | All motion rules sit inside `@supports (animation-timeline: view())`; outside it, the page renders the same content statically (words fully lit, rows still, cards in a horizontally scrollable row, buttons visible) | Content never depends on the animation |
| Reduced motion | Under `prefers-reduced-motion: reduce` no scroll animation runs; the static layout above is shown | Accessibility |
| Components | `Home` composes five section components in `pages/Home/`: `HeroSection`, `StatementSection`, `StackSection`, `ProjectsSection`, `CallToActionSection`; each owns its markup; only the stack and projects sections read data | Small files; state stays where it renders |
| Data loading | Stack and projects use the existing `aboutQuery` and `projectsQuery`; while the API wakes or is offline, those sections show the existing `ArchiveStatus` line (via `useArchiveStatus`) in place of their content; the other sections never wait | The API can take a minute to wake on Render |
| Empty data | No skills: the stack section is not rendered. No projects: the projects section is not rendered | No empty pinned screen |
| Word highlight | The statement is split into words in React (`span` per word), each with its own `view()` timeline and range | One element per word is what the effect needs |
| Removed | The boot lines (`INITIALIZING PORTFOLIO SEQUENCE...`), the health-check timer in `Home.tsx`, and the old single panel | Replaced by the story; `__root.tsx` still prefetches the health check for the other pages |
| Other pages | No visual change on other pages from `container-type: size` on `main`; checked in the browser | Shared layout change |
| Performance | Animate only `transform` and `opacity`; no `filter`, no scroll event listeners | Smooth on laptops and phones, over the live grid canvas |
| Backgrounds | Sections are transparent over the shared grid like every other page; cards keep `ProjectCard`'s own solid background; chips use the `Tag` look | Consistent with the rest of the site |
| `main` padding | Unchanged (`p-4 md:p-8`); sections are `100cqh` of `main`'s content box, so slightly shorter than the visible screen; "no visual change on other pages" is an acceptance bar | Avoids a per-route layout change |
| Horizontal travel | The card track moves from `translateX(0)` to `translateX(calc(-100% + 100cqw))` (`%` is the track's own width, `cqw` the screen width); the pinned section height is `calc(100cqh + var(--card-count) * 70cqh)`, with `--card-count` set inline by React | Pure CSS, works for 3 or 4 cards |
| Phones | Same story at 390 px; cards are about `80cqw` wide, so the pinned sideways travel still works | One layout |
| Motion gate | Every motion-only rule (keyframes, `animation-timeline`, sticky pinning, tall pinned height, dimmed words, row offsets) sits inside `@supports (animation-timeline: view())` and `@media (prefers-reduced-motion: no-preference)`; outside the gate the static layout applies, so checking reduced motion also checks the unsupported-browser layout | One static layout to verify |
| Loading states | The stack section renders nothing until skills arrive (no status line); the projects section shows the existing `ArchiveStatus` (normal height, its retry refetches projects) while loading or offline | One status line on the page, not two |
| Repeated rows | Each stack row renders its chips twice; the second copy is `aria-hidden` | Rows never run short while moving; screen readers hear each skill once |
| Statement for assistive tech | The words are plain inline `span`s inside one `p`, so the sentence reads normally | No extra labelling needed |
| Keyboard in the pinned row | Card links stay in DOM order; a known limitation: tabbing to a card that is off to the side while pinned does not slide the row to it. Accepted for this spec | Fixing it needs scroll scripting; out of scope |
| Identity line | `SENIOR_FRONTEND_ENGINEER // BARCELONA` is not shown (the owner dropped it earlier) | Owner decision |

## Testing

- `Home`: renders the sections in order; `HELLO_WORLD` is the `h1`; the statement words render as separate elements whose text joins back to the sentence; the CTA links (`/projects`, `/chat`, the repo URL) each with an icon.
- `StackSection`: renders the CMS skills split into two rows, each skill once outside `aria-hidden`; renders nothing while loading or with no skills.
- `ProjectsSection`: renders the first 4 projects in order; sets `--card-count`; marks itself pinned only with 3 or more; shows the archive status while loading; renders nothing with no projects.
- Unit tests check structure and content only (the test DOM does not run CSS).
- Motion is checked by hand in Chrome at 1440 px and 390 px; reduced motion is emulated to check the static layout (the same one unsupported browsers get); other pages are checked for no visual change.

## Out of scope

- Changes to the monitor frame, navigation or other pages (beyond `container-type: size` on `main`), the typewriter effect, CMS-editable statement text, new dependencies.
