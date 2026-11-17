# Spec 010 — Home system statistics

- Status: implemented 2026-11-17
- Date: 2026-11-16
- Branch: `feat/home-stats`
- Depends on: spec 008 (Home scroll story), spec 006 (chat `done` event details), spec 007 (UI kit, Storybook)
- Reference: a throwaway prototype informed the look; it is not part of the code.

## Goal

Replace Home's `SELECTED_WORK` section with `SYSTEM_STATISTICS`: live numbers from the site's
own systems, shown as a tmux-like terminal window inside the CRT screen.

## Why

The owner has few projects, so a row of two or three project cards reads weak. A senior
developer reviewing the owner during hiring is more convinced by proof that the system runs:
real visitors asking the chatbot, a steady commit history, green CI and a known build.
Projects stay on `/projects` (the CTA and the WHAT_YOU_CAN_DO cards still link there).

## Goals, non-goals, anti-goals

- Goals: real numbers, refreshed without a deploy where they can change (chat, GitHub); the
  approved look and motion; fits one screen on every supported size; works without the API
  for the build facts.
- Non-goals: Render deploy data and Cloudflare visitor analytics (need new tokens and services;
  maybe later); the language split (dropped to save height); a stats page of its own.
- Anti-goals: storing or exposing any chat message text, IPs or per-visitor data; a number
  that looks broken (`NaN`, `0` while loading, a red error) on the home page; secrets in the
  web bundle; the panel overlapping the next section or clipping on short screens.

## Approaches

| Approach                                                                                                           | Trade-off                                                                                       | Outcome             |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------- |
| A. Build-time facts + GitHub REST API + chat counts from a new events table, served by one cached `GET /api/stats` | No new tokens for Render or Cloudflare; small API work; chat numbers start from zero on launch  | Chosen by the owner |
| B. A plus Render deploys and Cloudflare visitors                                                                   | Most impressive; two new secret tokens, two new services in the constitution, more ways to fail | Rejected for v1     |
| C. Build-time facts only, no API                                                                                   | No runtime work; numbers only change on deploy, nothing feels live                              | Rejected            |

Display approaches (all prototyped or sketched with the owner):

| Approach                                                                              | Outcome                                                          |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| One dense `htop`-style block                                                          | Rejected: too dense, poor on phones                              |
| Big-number tiles                                                                      | Rejected: repeats the WHAT_YOU_CAN_DO card grid                  |
| tmux panes all on screen at once                                                      | Prototyped, then rejected: too tall, overlapped the next section |
| Pinned tmux window, one card at a time sliding sideways (like the old projects track) | Chosen by the owner                                              |

## What the visitor sees

```
SYSTEM_STATISTICS                                (same size as other Home headings)
┌──────────────────────────────────────────────────────────────┐
│ CHAT                                                         │
│ $ chat --stats                  │ $ chat --activity 14d      │
│ questions answered ...... 1,284 │  ▂▃▁▄▆▅▃▇█▆█▇██             │
│ avg thinking ............ 41.2s │  questions / day · last 14 │
│ tokens served ........... 2.1M  │                            │
│ last question ........ 6 min ago│                            │
├──────────────────────────────────────────────────────────────┤
│ [0] chat  [1] code·build                              ▮ live │
└──────────────────────────────────────────────────────────────┘
          then slides to
│ CODE · BUILD                                                 │
│ $ git log --stat                │ $ cat build.info           │
│ commits ................... 312 │ commit ............ a9220a3│
│ last commit ............ 2 h ago│ built ........... 2026-11-16│
│ CI main ............. ● PASSING │ tests ............. 214 ✓  │
```

- Card titles sit as amber labels in the card's top-left; the status bar is amber with the
  active tab inverted (dark background, amber text); `▮ live` blinks (not under reduced
  motion).
- Values use VT323 with the amber glow; "all good" values (`● PASSING`, `214 ✓`) are green
  (`#4ade80`). A failed CI run shows `● FAILING` and the tests value `✗` in the danger red.
- Desktop: each card has two columns. Phone: the columns stack inside the card.

### Motion (inside the existing motion gate)

- The section pins like the old projects section: `300cqh` tall, a sticky `100cqh` frame, one
  named view timeline (`--stats`) driving everything with `contain` ranges.
- A card's lines are visible as soon as the card is on screen; only numbers, bars and the
  activity chart animate.
- Order: CHAT numbers count up and the chart grows (about 0–30%), the track slides one card
  left (about 36–56%; the active tab switches at the midpoint), then CODE · BUILD numbers
  count up (about 60–100%).
- Count-up: an integer `@property` counter read from a typed `attr()`; browsers without typed
  `attr()` show the final value. During the count, thousands separators are not shown.
  Values shown with one decimal (`16.5s`, `2.3K`, `2.1M`) count in tenths, split with CSS
  `round()` and `mod()`, so the decimal moves too; short counts come from
  `Intl.NumberFormat` compact notation.
- Outside the gate (Firefox, reduced motion, `SCROLL_FX` off): no pin; the window works as a
  tab panel, one panel at a time, switched by clicking a tab or with the arrow keys; final
  values shown.
- Inside the gate the tab bar stays visible as a position indicator (the active tab follows
  the slide, switching at 46% of the pin); clicking a tab scrolls the page to that panel
  (CHAT at 30%, CODE · BUILD at the end of the pin).

### Sizing rules (learned in the prototype)

- The pinned content must fit the frame. Size steps use `@container` height queries on
  `main` (a size container), not viewport media queries: full size, then a medium step
  (`max-height: 470px`) with smaller values and spacing, then a short step
  (`max-height: 330px`) that hides the `$ command` lines and drops the heading to 40px.
  Checked to fit from 375×667 phones to 1440×900 and down to a 620 px tall desktop window.
- `main` has padding the sections don't cover, so the stats section needs
  `margin-bottom: calc(var(--screen-padding) * 2)`; without it the status bar peeks under the
  navigation when WHAT_NEXT is fully in view.

## The numbers

| Card | Value                                      | Source                                                     | Notes                                                                                                                                                                                                                            |
| ---- | ------------------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CHAT | questions answered                         | `chat_events` count                                        | One row per finished reply                                                                                                                                                                                                       |
| CHAT | avg thinking                               | `chat_events` average `thinking_ms`                        | Rows without a thinking time are skipped; shown as `41.2s`                                                                                                                                                                       |
| CHAT | tokens served                              | `chat_events` sum of `output_tokens`                       | Output only: input repeats the knowledge file on every request and would inflate it. Shown short: `2.1M`, `840K`                                                                                                                 |
| CHAT | last question                              | `chat_events` latest `created_at`                          | Relative: `6 min ago`, `3 h ago`, `2 d ago`                                                                                                                                                                                      |
| CHAT | activity                                   | `chat_events` count per UTC day, last 14 days, zero-filled | Bar heights scaled to the busiest day (levels 0–10)                                                                                                                                                                              |
| CHAT | row bars (questions, avg thinking, tokens) | Same per-day data                                          | Today (UTC) vs the daily average of the 14 days: `level = clamp(round(5 × today / average), 0, 10)`, so a normal day is half full and a busier day fills more. No average yet (all zero) → empty bar. `last question` has no bar |

Empty data is shown as real values, never hidden: `questions answered 0`, `avg thinking —`,
`tokens served 0`, `last question —`, empty row bars and a flat chart captioned
`no questions yet` (owner's choice). The tests count is shown plain (`214 ✓`) even though it
is counted statically (owner's choice); if the count can't be read in the build, the line is
hidden.
| CODE | commits | GitHub API, `main` | Total commit count |
| CODE | last commit | GitHub API | Relative time |
| CODE | CI main | GitHub API, latest completed workflow run on `main` | `PASSING` / `FAILING` |
| BUILD | commit | Build time (web) | Short SHA of the deployed web build |
| BUILD | built | Build time (web) | `YYYY-MM-DD` |
| BUILD | tests | Build time count; status from CI main | `214 ✓` green when CI passes, `✗` red when it fails |

## Design

### Shared (`@portfolio/shared`)

- A zod schema and type for the `GET /api/stats` response, used by both apps:
  `chat` (`questionsAnswered`, `averageThinkingMs` or null, `tokensServed`, `lastQuestionAt`
  or null, `days`: the last 14 UTC days oldest first, today last, each with `questions`,
  `averageThinkingMs` or null and `outputTokens`, zero-filled) and `code` (`commits`, `lastCommitAt`,
  `ciStatus`: `passing` / `failing` / `unknown`), or `code: null` when GitHub could not be
  reached and nothing is cached.

### API (`apps/api`)

- New table `chat_events` (Drizzle schema + generated migration): `id`, `created_at`
  (default now), `thinking_ms`, `input_tokens`, `output_tokens`, `reasoning_tokens` (all
  nullable int), `finish_reason` (text). No message text, no IP, no session.
- Recording: `createChatResponseStream` calls `onFinish(outcome)` on every end; insert one
  row only when `outcome.details` exists (the `done` event was sent), including a `done`
  reply with empty text. Cancels and errors (no `details`) are not counted. Routes never
  touch the database: `createApp` builds a `recordChatEvent` function from a new
  `ChatEventsRepository` (in `AppDeps`, wired in `index.ts` and `test/setup-app.ts`) and
  passes it to `createChatRoutes`. A failed insert is logged and never breaks or delays the
  reply.
- New module `modules/stats/`: `stats.routes.ts` (`GET /api/stats`), `stats.service.ts`,
  `chat-events.repository.ts` (records events and computes the chat aggregates) and
  `github-provider.ts` (an interface plus a `fetch` implementation, injected like the chat
  provider so tests need no network).
- GitHub calls: total commits from `GET /repos/{owner}/{repo}/commits?sha=main&per_page=1`
  (the `rel="last"` page number of the `Link` header), last commit date from that first
  item, CI from the last 10 completed runs of the CI workflow on `main` in one request
  (`GET /repos/{owner}/{repo}/actions/workflows/ci.yml/runs?branch=main&status=completed&per_page=10`).
  The status comes from the newest run with a real verdict: `success` → passing;
  `failure`, `timed_out` → failing. Runs ending `cancelled`, `skipped`, `neutral` or any
  other conclusion are skipped, because they say nothing about the code (the workflow's
  `cancel-in-progress` cancels the older run when two commits land on `main` close
  together). `unknown` only when none of the 10 runs has a verdict. The repository is configured
  by `GITHUB_REPOSITORY` (`owner/name`, default `alejovp/retroterminal-portfolio`, a public
  repository; see the token below).
- Caching in memory: chat aggregates for 60 s, GitHub for 10 min. When GitHub fails, serve
  the last good value; with none, `code: null`. The response sets
  `Cache-Control: public, max-age=60`.
- `GITHUB_TOKEN` is recommended: the repository is public, so GitHub answers without it,
  but unauthenticated calls are limited to 60 per hour per IP and Render shares its outbound
  IPs. Use a fine-grained token limited to that one repository with read-only access to
  Metadata, Contents and Actions; fine-grained tokens expire, so renew it before the expiry
  date. If the repository is ever private, the token is required (without it GitHub answers
  404). It is a secret: API env only, `render.yaml` with
  `sync: false`, never logged.
- Rate limit: none, like the public content reads (which only have the request logger);
  the endpoint is cheap and cached. It does get the request logger.

### Web (`apps/web`)

- Build facts: `vite.config.ts` defines `import.meta.env.VITE_BUILD_COMMIT` (from
  `CF_PAGES_COMMIT_SHA` on Cloudflare Pages, else `git rev-parse --short HEAD`, else `dev`),
  `VITE_BUILD_DATE` and `VITE_TEST_COUNT`, read by `services/build-info.ts` with fallbacks
  (so `bun test`, which has no Vite defines, still works). The test count is a static count
  of `test(` / `it(` calls in the repo's `*.test.ts(x)` files at build time (approximate by
  design; running the suite during the Pages build is too slow and couples deploy to tests).
- `services/stats.ts`: fetches `/api/stats` and parses it with the shared schema;
  `services/stats-format.ts`: pure, tested helpers (short numbers, seconds, relative time
  from a `now`, activity levels 0–10). `statsQuery` added to `services/queries.ts` (key in
  `queryKeys`), `staleTime` 60 s.
- Shared presentational component `components/shared/TabPanel/` with a Storybook story:
  a bordered tab panel (`tablist`, `tab`, `tabpanel`) with the tabs in a bottom status bar
  and a right-side slot. `navigation="tabs"` shows one panel at a time (its own state, or
  `activeIndex` + `onSelect`); `navigation="scroll"` lays every panel in a row and shifts to
  `activeIndex` (Home's scroll animation overrides the shift while it runs) and reports tab
  clicks through `onSelect`. It owns its static look, not the scroll motion. No data fetching.
- `pages/Home/sections/StatsSection/scroll-motion.ts`: `useScrollMotion()` (the same three checks as the CSS gate),
  `usePinnedPanelIndex()` and `scrollToPanel()` for the pinned section.
- `pages/Home/sections/StatsSection/StatsSection.tsx` replaces `ProjectsSection.tsx` in `Home.tsx`: builds the two
  cards from `statsQuery` + build facts and renders them in `TabPanel`.
  `ProjectsSection.tsx`, its test and its CSS rules are removed.
- Loading and failure: while the API wakes or is offline, the CHAT and CODE values show
  `ArchiveStatus` inside the window (the BUILD values are always there). `code: null` shows
  `—` for the three GitHub values and `CI main … ● UNKNOWN` in muted amber.
- Motion and sizing CSS live in `sections/StatsSection/stats-section.css` (each Home section owns its stylesheet),
  following its existing `@supports` + reduced-motion + `SCROLL_FX` gate.

### Docs

- Constitution principle 1: approve the GitHub REST API as a service (repository commits and
  CI status, read-only token).
- `apps/api/AGENTS.md`, `apps/web/AGENTS.md`, root `AGENTS.md` (secrets list gains
  `GITHUB_TOKEN`), both `.env.example` files, README deploy section, `MEMORY.md` status.

## Tests

- API: `chat_events` recording on `done` (including an empty reply; not on cancel or error;
  a failed insert does not break the stream); repository aggregates on PGlite including empty table and
  zero-filled days; GitHub provider parsing (Link header, missing header = 1 page; CI status
  skips cancelled and skipped runs to the newest success, failure or timed out run, and is
  unknown when none of the 10 has a verdict) with a stubbed `fetch`; service caching and stale fallback with an injected
  clock; route response matches the shared schema.
- Shared: schema accepts a full and a `code: null` response.
- Web: format helpers (including the row-bar level formula and the empty states); `StatsSection` renders values, the waking state and `code: null`;
  `TabPanel` shows one panel with tab navigation, switches by click and arrow keys, keeps all
  panels with scroll navigation and reports clicks; the scroll-motion helpers; Home no longer renders
  `SELECTED_WORK`; the CSS gate test in `Home.test.tsx` still holds for the new rules.

## Decisions from the builder check

- Owner: empty chat data shows real zeros and `—`; the static test count is shown plain;
  the CHAT row bars stay and compare today to the 14-day daily average; the CI status uses
  the newest run with a real verdict, skipping cancelled and skipped runs.
- Claude's calls (owner to check): tokens served = output tokens only; an empty reply that
  reached `done` counts as answered; CI reads only the `ci.yml` workflow; `/api/stats` has no rate limit, like
  content reads; `GITHUB_REPOSITORY` defaults to this repo (public), with `GITHUB_TOKEN` recommended against the unauthenticated rate limit. Builder to check whether
  the Cloudflare Pages build sees the whole monorepo (root directory); if not, the test
  count falls back to hidden.

## Left to the builder

- Exact SQL for the aggregates, the migration name, file split inside `modules/stats/`.
- `TabPanel` prop names and story variants.
- Exact relative-time wording beyond the examples above.
