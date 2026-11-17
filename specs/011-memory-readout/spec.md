# Spec 011 — Memory readout

- Status: approved 2026-11-17
- Date: 2026-11-17
- Branch: `feat/memory-readout`
- Depends on: spec 008 (status bar with the `SCROLL_FX` switch)

## Goal

Replace the fixed `MEM: 64KB` label in the screen's top status bar with a real number: how much
data the site has loaded during this visit.

## Why

The owner found the label fake filler. Every other readout on the site (boot lines, reply
details, `SYSTEM_STATISTICS`) shows something true; this one should too.

## Goals, non-goals, anti-goals

- Goals: a true number that works in Chrome, Firefox and Safari and in Pages previews (no API);
  it grows as the visitor opens pages that load new chunks.
- Non-goals: API changes, JS heap reading, a tooltip or breakdown, animation.
- Anti-goals: a broken-looking value (`NaN`, `0KB`, `1024KB`); the readout re-rendering the
  whole status bar on every update; the label changing the status bar's height or layout.

## Approaches

| Approach                                                                     | Trade-off                                                                       | Outcome             |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------- |
| A. Decoded bytes of the document and every resource loaded (Resource Timing) | Real, every browser, moves while browsing; cross-origin without TAO counts 0    | Chosen by the owner |
| B. Live JS heap (`performance.memory`)                                       | Most literal; Chrome/Edge only, filler fallback elsewhere                       | Rejected            |
| C. Gzipped bundle size baked in at build time                                | Exact and simple; static, repeats the build facts of Home's `SYSTEM_STATISTICS` | Rejected            |

## Behaviour

- Value: the sum of `decodedBodySize` of the navigation entry and every resource entry. Decoded
  size is used so cached files still count and the number is stable across visits.
- On mount it reads the entries already loaded, then adds each new resource entry as it
  arrives. It never goes down during a visit.
- Format (base 1024): below 1024 KB, whole KB rounded, at least `1KB` for any positive size
  (`MEM: 412KB`); from 1024 KB on, MB with one decimal (`MEM: 1.2MB`).
- Fallback: without `PerformanceObserver` it shows the navigation entry's size only; nothing
  measured (total 0) shows `MEM: --KB`.
- Known limit: cross-origin responses without `Timing-Allow-Origin` report 0 bytes (the API on
  its `api.` subdomain in production). They are small JSON, so this is accepted.

## Caching (added 2026-11-17)

A file the browser revalidates and gets back as `304 Not Modified` reports `decodedBodySize` 0.
Pages sends `Cache-Control: public, max-age=0, must-revalidate` by default, so on a repeat visit
every file revalidated and the readout showed `MEM: 2KB` on the production build. The owner
chose to fix it with `apps/web/public/_headers`:

- `/assets/*`: `public, max-age=31536000, immutable` (every file there has a content hash in its
  name, so a changed file gets a new URL)
- `/fonts/*`: `public, max-age=604800` (not hashed, so one week instead of immutable)

The HTML page still revalidates and counts as 0 on repeat visits (about 1 KB), which is
accepted. Also accepted: after a deploy, a stale tab that lazy-loads a deleted old chunk gets
the SPA fallback `index.html` under that `/assets/` URL with the immutable header; the load fails
either way and no new page requests that old URL. Rejected alternative: a file-size list written at build time and fetched by the page,
exact under any caching but about three times the code.

## Structure

- Logic in `apps/web/src/services/loaded-bytes.ts` (summing, formatting, watching) and a
  `useLoadedBytes` hook, testable without React (constitution 3).
- A `MemoryReadout` component in `components/shared/` renders the label, so updates re-render
  only it. `StatusBar` renders it where the fixed text was; the `SCROLL_FX` switch and the `|`
  separator are unchanged.

## Left to the builder

How the watcher is made testable, and whether updates are batched beyond what
`PerformanceObserver` already batches.
