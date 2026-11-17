# Canvas Grid Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Three.js background with a 2D canvas grid of the same look, keep a working pointer tilt, and remove Three.js.

**Architecture:** Pure grid maths in `services/curved-grid.ts`; a `CurvedGrid` component owns the canvas, listeners and an on-demand animation loop; `MonitorChassis` renders it directly.

**Tech Stack:** React 19, TypeScript, Canvas 2D, Bun test + Testing Library (happy-dom).

**Spec:** `specs/012-canvas-grid/spec.md`

## Global Constraints

- No new dependencies; no code comments; no inline `style` props, no `!important`.
- Plain `if` instead of `??=`, `||=`, nested ternaries or conditional spreads; descriptive names; one empty line between code blocks.
- Logic in `apps/web/src/services/`; components render and handle UI state.
- Scene values exactly as in the spec's Behaviour section.
- Conventional Commit messages ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never commit to `main`.
- Before finishing: `bun run test`, `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run build` pass.

## Review Focus

1. A zero-size canvas (hidden or not laid out yet): no division by zero, nothing drawn, no exception. Test in Task 1 (`projectGridVertices` with height 0 returns an empty list).
2. Vertices behind the camera or nearer than 0.1: their edges are skipped, never drawn across the screen. Test in Task 1.
3. The loop stops once the tilt settles and restarts on the next pointer move. Test in Task 1 (`isTiltSettled`).
4. Reduced motion: no pointer listener and no animation frame. Test in Task 2.
5. Unmount (power off) cancels the frame, disconnects the resize observer and removes the listener. Test in Task 2.

---

### Task 1: Grid maths

**Files:** Create `apps/web/src/services/curved-grid.ts`, `apps/web/src/services/curved-grid.test.ts`

**Interfaces (produces):**

- `type GridPoint = { x: number; y: number; z: number }`
- `type GridTilt = { x: number; y: number }`, `type PointerPosition = { x: number; y: number }`
- `type ProjectedPoint = { screenX: number; screenY: number; depth: number }`
- `gridBackgroundColor = '#110f0d'`, `gridLineRgb = '255, 170, 0'`, `baseGridTilt: GridTilt = { x: 0.2, y: 0 }`, `restingPointer: PointerPosition = { x: 0, y: 0 }`
- `buildGridVertices(): GridPoint[]`, `buildGridEdges(): [number, number][]`
- `projectGridVertices(vertices: GridPoint[], tilt: GridTilt, width: number, height: number): ProjectedPoint[]`
- `isEdgeVisible(start: ProjectedPoint, end: ProjectedPoint): boolean`
- `edgeAlpha(start: ProjectedPoint, end: ProjectedPoint): number`
- `pointerPositionIn(bounds: { left: number; top: number; width: number; height: number }, clientX: number, clientY: number): PointerPosition`
- `easeTilt(tilt: GridTilt, pointer: PointerPosition): GridTilt`, `isTiltSettled(tilt: GridTilt, pointer: PointerPosition): boolean`

- [ ] **Step 1: Failing tests:** 1681 vertices; corner vertex 0 is `{ x: -25, y: 20, z: -20.5 }`; 4880 edges, none repeated (as unordered pairs); centre vertex at base tilt on 1000 × 500 projects to `screenX` 500 and `screenY` ≈ 342.86 (`(1 + (1 / tan(22.5°)) * 2 / 13) / 2 * 500`), depth 13; height 0 returns `[]`; `isEdgeVisible` false when either depth < 0.1; `edgeAlpha` 0.4375 at depths 4/5, 0 at 20/22, 0.21875 at mean 12.5; `pointerPositionIn({left:0,top:0,width:200,height:100}, 200, 0)` → `{ x: 1, y: 1 }`; `easeTilt(baseGridTilt, { x: 1, y: 0 })` → `{ x: 0.2, y: 0.0025 }`; `isTiltSettled(baseGridTilt, restingPointer)` true, `isTiltSettled(baseGridTilt, { x: 1, y: 0 })` false.
- [ ] **Step 2: Run** `cd apps/web && bun test src/services/curved-grid.test.ts`: FAIL (module missing).
- [ ] **Step 3: Implement** with the spike's maths (`spike/canvas-grid`, `CanvasGrid.tsx`): rotation y then x as Three.js `XYZ` Euler; projection `screenX = ((f / aspect) * x / depth + 1) / 2 * width`, `screenY = (1 - f * y / depth) / 2 * height`, `f = 1 / tan(fov / 2)`; settled threshold 0.0001.
- [ ] **Step 4: Run** again: PASS.
- [ ] **Step 5: Commit** `feat(web): add the curved grid maths for a 2D canvas`.

### Task 2: Canvas component, chassis swap and Three.js removal

**Files:**

- Replace: `apps/web/src/components/shared/CurvedGrid/CurvedGrid.tsx`; create `CurvedGrid.test.tsx`
- Delete: `apps/web/src/components/shared/ThreeScene/`
- Modify: `MonitorChassis.tsx`, `MonitorChassis.test.tsx`, `apps/web/tests/no-client-secrets.test.ts`, `apps/web/package.json`, `bun.lock`

**Interfaces:** consumes Task 1; produces `export const CurvedGrid: React.FC` rendering `<div className="absolute inset-0 z-0 opacity-80"><canvas aria-hidden="true" className="block w-full h-full" /></div>`.

- [ ] **Step 1: Failing tests** in `CurvedGrid.test.tsx`: renders a hidden canvas; with reduced motion stubbed on, `window.addEventListener` is never called with `'pointermove'` and `requestAnimationFrame` is never called; with it off, unmount removes the `'pointermove'` listener. In `MonitorChassis.test.tsx` mock `@/components/shared/CurvedGrid/CurvedGrid` (test id `curved-grid`) instead of `ThreeScene`.
- [ ] **Step 2: Run** `cd apps/web && bun test src/components/shared/CurvedGrid src/components/shared/MonitorChassis`: FAIL.
- [ ] **Step 3: Implement** `CurvedGrid`: one `useEffect` builds vertices/edges once, sizes the canvas to its client size × capped DPR via `ResizeObserver` (redraw on resize), draws background + visible edges with `edgeAlpha`; unless reduced motion, listens to `pointermove` (mouse and pen) and runs `requestAnimationFrame` until `isTiltSettled`. `MonitorChassis` renders `<CurvedGrid />` inside the existing `power !== 'off'` check, without `lazy`, `Suspense` or `ErrorBoundary`.
- [ ] **Step 4: Remove** `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three` with `bun remove` in `apps/web`; delete `ThreeScene/`; drop the `['the 3D scene', 'WebGLRenderer']` row in `no-client-secrets.test.ts`.
- [ ] **Step 5: Run** the tests, `bun run typecheck` and `bun run build`: PASS, and no `ThreeScene` chunk in the build output.
- [ ] **Step 6: Commit** `feat(web): draw the background grid on a 2D canvas and remove Three.js`.

### Task 3: Docs and verification

- [ ] Update `AGENTS.md` (summary line, stack line), README intro, `apps/web/AGENTS.md` (`MonitorChassis` and `CurvedGrid` description, `curved-grid.ts` service), repo `MEMORY.md` (spec 012 line). Commit `docs: describe the canvas grid background`.
- [ ] Run `bun run test`, `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run build`: all pass.
- [ ] In a browser: the grid looks as before, tilts with the mouse and stops redrawing once still.
