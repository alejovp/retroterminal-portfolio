# Memory Readout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the fixed `MEM: 64KB` status bar label with the real number of bytes the site has loaded in this visit.

**Architecture:** A service sums `decodedBodySize` over the navigation entry and resource entries and watches new ones through an injectable performance source; a hook exposes the total; a small `MemoryReadout` component formats and renders it inside `StatusBar`.

**Tech Stack:** React 19, TypeScript, Resource Timing / `PerformanceObserver`, Bun test + Testing Library (happy-dom).

**Spec:** `specs/011-memory-readout/spec.md`

## Global Constraints

- No new dependencies; no code comments; no inline `style` props, no `!important`.
- Plain `if` instead of `??=`, `||=`, nested ternaries or conditional spreads; descriptive names; one empty line between code blocks.
- Logic in `apps/web/src/services/`; components only render.
- Label copy exactly `MEM: <value>`; fallback value `--KB`.
- Conventional Commit messages ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never commit to `main`.
- Before finishing: `bun run test`, `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run build` pass.

## Review Focus

1. Rounding edge at the KB/MB switch: `1024 * 1024 - 1` bytes shows `1.0MB`, never `1024KB`. Test in Task 1.
2. Tiny sizes: `300` bytes shows `1KB`, never `0KB`; `0` shows `--KB`. Test in Task 1.
3. A browser without `PerformanceObserver` (or one that throws on `observe`): the readout still shows the navigation total or `--KB` and nothing throws. Test in Task 1.
4. The watcher stops adding after its stop function runs (StrictMode double mount, unmount). Test in Task 1.
5. Entries without a `decodedBodySize` (cross-origin without TAO report 0): they add nothing and do not make `NaN`. Test in Task 1.

---

### Task 1: Loaded-bytes service and hook

**Files:**

- Create: `apps/web/src/services/loaded-bytes.ts`, `apps/web/src/services/loaded-bytes.test.ts`, `apps/web/src/services/use-loaded-bytes.ts`

**Interfaces:**

- Produces:
  - `type SizedEntry = { decodedBodySize: number }`
  - `type PerformanceSource = { readInitialEntries: () => SizedEntry[]; observeResources: (onEntries: (entries: SizedEntry[]) => void) => (() => void) | null }`
  - `sumDecodedBytes(entries: SizedEntry[]): number`
  - `formatMemorySize(bytes: number): string`
  - `watchLoadedBytes(onChange: (bytes: number) => void, source?: PerformanceSource): () => void` (default source: the browser)
  - `browserPerformanceSource: PerformanceSource` (navigation + resource entries; `observeResources` returns `null` when `PerformanceObserver` is missing or `observe` throws)
  - `useLoadedBytes(): number` in `use-loaded-bytes.ts`

- [ ] **Step 1: Write the failing tests** in `loaded-bytes.test.ts`:
  - `formatMemorySize`: `0` → `'--KB'`; `300` → `'1KB'`; `412 * 1024` → `'412KB'`; `1024 * 1024 - 1` → `'1.0MB'`; `1.25 * 1024 * 1024` → `'1.3MB'`.
  - `sumDecodedBytes([{ decodedBodySize: 100 }, { decodedBodySize: 0 }, { decodedBodySize: 50 }])` → `150`; an entry whose `decodedBodySize` is `undefined` (cast) adds 0.
  - `watchLoadedBytes` with a fake source: calls `onChange` once with the initial sum; calls it with the running total when the fake observer delivers entries; after the returned stop runs, later deliveries do not call `onChange` and the fake disconnect was called.
  - `watchLoadedBytes` with `observeResources` returning `null`: calls `onChange` with the initial sum only and stop does not throw.

- [ ] **Step 2: Run** `cd apps/web && bun test src/services/loaded-bytes.test.ts` — expect FAIL (module not found).

- [ ] **Step 3: Implement** `loaded-bytes.ts`. `browserPerformanceSource.readInitialEntries` returns `performance.getEntriesByType('navigation')` only; `observeResources` observes `{ type: 'resource', buffered: true }`, so already-loaded resources arrive through the observer exactly once. `formatMemorySize`: `kilobytes = Math.max(1, Math.round(bytes / 1024))`; below 1024 return `${kilobytes}KB`, else `${(bytes / 1024 / 1024).toFixed(1)}MB`. `useLoadedBytes`: `useState(0)` + `useEffect(() => watchLoadedBytes(setLoadedBytes), [])`.

- [ ] **Step 4: Run** the test file again — expect PASS.

- [ ] **Step 5: Commit** `feat(web): measure the bytes the site has loaded`.

### Task 2: MemoryReadout in the status bar

**Files:**

- Create: `apps/web/src/components/shared/MemoryReadout/MemoryReadout.tsx`, `MemoryReadout.test.tsx`
- Modify: `apps/web/src/components/shared/StatusBar/StatusBar.tsx`, `StatusBar.test.tsx`; `MEMORY.md` (repo)

**Interfaces:**

- Consumes: `useLoadedBytes`, `formatMemorySize` from Task 1.
- Produces: `export const MemoryReadout: React.FC` rendering `<span>MEM: {formatMemorySize(loadedBytes)}</span>`.

- [ ] **Step 1: Write the failing tests:** `MemoryReadout` renders text matching `/^MEM: (--KB|\d+KB|\d+\.\dMB)$/`; `StatusBar` tests replace `'MEM: 64KB'` with `screen.getByText(/^MEM: /)` and add one asserting `screen.queryByText('MEM: 64KB')` is null.
- [ ] **Step 2: Run** `cd apps/web && bun test src/components/shared` — expect FAIL.
- [ ] **Step 3: Implement** `MemoryReadout` and swap it into `StatusBar` in place of the fixed span.
- [ ] **Step 4: Run** the tests — expect PASS.
- [ ] **Step 5: Update repo `MEMORY.md`**: spec 010 roadmap line says merged in PR #18 (and #19 for the section folders); add a spec 011 line.
- [ ] **Step 6: Commit** `feat(web): show the real loaded size in the status bar`.

### Task 3: Verify

- [ ] Run `bun run test`, `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run build` from the repo root — all pass.
- [ ] Open the app in a browser, check the label shows a KB value on `/`, and grows after opening `/chat`.
