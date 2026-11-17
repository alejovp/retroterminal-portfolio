# Spec 012 — Canvas grid background

- Status: approved 2026-11-17
- Date: 2026-11-17
- Branch: `feat/canvas-grid`
- Depends on: spec 008 (screen power states in `MonitorChassis`)
- Reference: the throwaway spike on `spike/canvas-grid` (`?bg=canvas`) matched the look; it is not merged.

## Goal

Draw the curved amber wireframe behind the monitor screen on a 2D canvas and remove Three.js.

## Why

The Three.js chunk is 845 KB (about 60% of a typical page's `MEM:` readout) for one wireframe
plane with fog: no lights, models, textures or shaders. The whole `three` namespace is bundled
because `<Canvas>` registers it. A monochrome CRT never drew real 3D, so Three.js has no
period-correct role on the site. The spike drew the same grid in 2.1 KB.

## Goals, non-goals, anti-goals

- Goals: the same look; a pointer tilt that works (today the content layer covers the
  Three.js canvas, so the tilt never runs); no work while nothing moves.
- Non-goals: a screensaver; changing the look or where the grid shows (every page, behind the
  content, while the screen is not off).
- Anti-goals: a visible change in line density, brightness or curve; a render loop running
  while the tilt is settled; motion under `prefers-reduced-motion: reduce`.

## Approaches

| Approach                                                    | Size (raw / gzip) | Outcome             |
| ----------------------------------------------------------- | ----------------- | ------------------- |
| Today: fiber `<Canvas>` (whole `three` namespace)           | 825 KB / 223 KB   | Replaced            |
| A. fiber `createRoot` + `extend` with only the used classes | 746 KB / 202 KB   | Rejected            |
| B. plain `three` with named imports, no fiber               | 457 KB / 114 KB   | Rejected            |
| C. 2D canvas with the same projection                       | ~2 KB / ~1.2 KB   | Chosen by the owner |

## Behaviour

- Scene values (from the Three.js version): camera at z 8, vertical field of view 45°; plane
  50 × 40 with 40 × 40 segments, bent by `z = -0.02 (x² + y²)`; mesh at (0, -2, -5) with base tilt
  0.2 rad around x; background `#110f0d`; lines `#ffaa00`; layer opacity 80%.
- Wireframe: every triangle edge (vertical, horizontal and one diagonal per cell), each drawn
  once with opacity `1 - (1 - 0.25)²` (Three.js drew each shared edge twice at 0.25).
- Fog: linear from depth 5 (no fog) to 20 (invisible), applied per line from its mean depth.
- Pointer tilt (kept by the owner): pointer position over the canvas, -1..1 on each axis, from
  `pointermove` on `window` for mouse and pen only. Target tilt x `0.2 - y * 0.05`, y `x * 0.05`;
  each frame moves 5% of the way to the target.
- Loop: frames run only while the tilt is moving; once within 0.0001 rad of the target the loop
  stops, and a pointer move restarts it. A resize redraws once.
- Reduced motion: one static frame at the base tilt; no pointer listener, no loop.
- Touch screens: no tilt (touch pointers are ignored).
- Device pixel ratio capped at 2.
- Power: unmounted while the screen is off, as today.

## Structure

- `apps/web/src/services/curved-grid.ts`: pure geometry, projection, fog alpha, pointer mapping
  and tilt easing, with tests.
- `components/shared/CurvedGrid`: the canvas, sizing, listeners and loop; replaces both the old
  `CurvedGrid` and `ThreeScene`.
- `MonitorChassis` renders `CurvedGrid` directly: at ~2 KB it needs no lazy chunk, `Suspense` or
  `ErrorBoundary`; a missing 2D context draws nothing.
- Removed: `three`, `@react-three/fiber`, `@react-three/drei` (unused), `@types/three`, the
  `ThreeScene` folder, the 3D-scene chunk check in `tests/no-client-secrets.test.ts`.
- Docs: `AGENTS.md` (summary, stack), README intro, `apps/web/AGENTS.md`, repo `MEMORY.md`.

## Bundle treemap (added 2026-11-17)

The 845 KB chunk was only found by attributing the build's source maps by hand. To see that at a
glance next time, the owner approved the dev dependency `rollup-plugin-visualizer`, pinned to
7.1.1 (7.1.3 was nine days old):

- `bun run analyze` (root) runs `ANALYZE=true vite build` in `apps/web`; only then is the plugin
  added, so `bun run build`, CI and Pages are unchanged.
- It writes a treemap with raw, gzip and Brotli sizes per module to `apps/web/stats.html`
  (gitignored, outside `dist/`, never deployed) and opens it, except when `CI=true`.
- Rejected: a hand-written source-map treemap script (no dependency, but more code to keep).
