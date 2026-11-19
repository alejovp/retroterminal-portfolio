# PC Power and Reset Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the PC case's `PWR` and `RESET` buttons turn the computer off/on and reboot it, independent of the monitor's `PWR` key.

**Architecture:** `machine-state.ts` gains a `computer: 'on' | 'off'` axis and `casePowerPressed` / `resetPressed` events. `Chassis` passes `computer` down to `MonitorChassis` → `MonitorScreen` (which shows `NO SIGNAL` while the computer is off) and to `PcChassis` → `PcFrontPanel` (real buttons, lamp). A reboot reuses the warm `BootScreen`, which learns to drop its `BOOTING PORTFOLIO_` line with the disk out.

**Tech Stack:** React 19, TypeScript, Tailwind v4 + plain CSS files, Bun test + Testing Library (happy-dom), Storybook 10.

**Spec:** [`spec.md`](spec.md)

## Global Constraints

- Bun only; run tests from `apps/web` (`bun test <path>`), never a plain `bun test` at the root.
- No code comments; no inline `style` props (not even for CSS variables); no `!important`; state shown through data attributes styled in CSS.
- AGENTS.md code style: blank line between blocks and before a trailing `return`; plain `if`s, no `??=`/`||=`/nested ternaries/`cond ? {x} : {}` spreads; descriptive names.
- Existing tokens only (`--chassis-key-pressed-shadow`, `--pc-*`); new values go in CSS custom properties in the component's CSS file, not repeated Tailwind arbitrary values.
- Keep the page mounted on every reboot: chat, content and scroll are never reset.
- Do not commit: the owner commits when they say so. Each task ends with its checks instead.

## Review Focus

1. Computer turned off during the `PORTFOLIO` drive read (pending boot timer): the boot must not fire later. Test in Task 4.
2. Window narrows (case hidden) while the computer is off: computer comes back `on` and the screen shows the program, not `NO SIGNAL`. Tests in Task 1 and Task 4.
3. Case `PWR` pressed while the screen is `booting`: computer `off` must not leave a `BootScreen` running for a dead computer (screen goes `on`, `NO SIGNAL`). Test in Task 1.
4. Monitor `PWR` cycled while the computer is off: monitor turns off and back on to `NO SIGNAL`, never to the page. Test in Task 4.
5. `RESET` mashed during the boot screen: ignored, the boot finishes once. Test in Task 1 (reducer ignores it).

---

### Task 1: Computer power in the machine reducer

**Files:**
- Modify: `apps/web/src/components/machine/Chassis/machine-state.ts`
- Test: `apps/web/src/components/machine/Chassis/machine-state.test.ts`

**Interfaces:**
- Produces:
  - `export type ComputerPower = 'on' | 'off'`
  - `MachineState` gains `computer: ComputerPower`; `initialMachineState` returns `computer: 'on'`
  - `MachineEvent` gains `{ type: 'casePowerPressed'; reducedMotion: boolean }` and `{ type: 'resetPressed'; reducedMotion: boolean }`
  - `export function canReset(state: MachineState): boolean` — true only when computer `on` and screen `on` or `off`

- [ ] **Step 1: Update fixtures and write the failing tests**

Add `computer: 'on'` to the `on` and `dosReady` fixtures and to the `initialMachineState` expectation. New `describe('computer power')` and `describe('reset')` blocks, using `nextMachineState`:

- `'turns the computer off without touching the screen'`: `on` + `casePowerPressed` → `{ ...on, computer: 'off' }`
- `'turning on with the screen on warm-boots the portfolio with the disk in'`: `{ ...on, computer: 'off' }` + `casePowerPressed(false)` → `{ ...on, power: 'booting', bootKind: 'warm' }`
- `'turning on with the disk out boots into DOS'`: `{ ...on, computer: 'off', diskInserted: false }` → `program: 'dos', power: 'booting', bootKind: 'warm', computer: 'on'`
- `'turning on under reduced motion skips the boot screen'`: → `power: 'on'`, `computer: 'on'`
- `'turning on with the screen off only picks the program'`: `{ ...on, power: 'off', computer: 'off', diskInserted: false }` → `{ ..., power: 'off', computer: 'on', program: 'dos' }`
- `'turning off during the boot screen ends the boot'`: `{ ...on, power: 'booting' }` → `power: 'on', computer: 'off'`
- `'turning off keeps the screen animations'`: `{ ...on, power: 'powering-off' }` → `power: 'powering-off', computer: 'off'`
- `'reset warm-boots the program from the disk'`: `dosReady` (disk in) + `resetPressed(false)` → `program: 'portfolio', power: 'booting', bootKind: 'warm'`
- `'reset with the screen off only picks the program'`: `{ ...on, power: 'off', diskInserted: false }` → `program: 'dos', power: 'off'`
- `'reset is ignored while booting, animating or with the computer off'`: for `power` in `booting`, `powering-on`, `powering-off`, and for `{ ...on, computer: 'off' }`, the same state object comes back (`toBe`)
- `'a drive click with the computer off only moves the disk'`: `{ ...on, computer: 'off' }` + `driveClicked` → `{ ...on, computer: 'off', diskInserted: false }` (program stays `portfolio`)
- `'portfolioBooted is ignored with the computer off'`: `{ ...dosReady, computer: 'off' }` → same object
- `'caseHidden turns the computer back on'`: `{ ...on, computer: 'off', diskInserted: false }` → `computer: 'on', diskInserted: true`
- `canReset`: true for `on` and `{ ...on, power: 'off' }`; false for `booting` and for `{ ...on, computer: 'off' }`

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd apps/web && bun test src/components/machine/Chassis/machine-state.test.ts`
Expected: FAIL (new events unhandled, `computer` missing, `canReset` not exported)

- [ ] **Step 3: Implement in `machine-state.ts`**

Add a private `programFromDisk(diskInserted: boolean): Program` and a private `bootIntoProgram(state, reducedMotion): MachineState` that sets `program: programFromDisk(...)`, and when the screen is `on` and motion is allowed sets `power: 'booting', bootKind: 'warm'`. `casePowerPressed` on → `{ ...state, computer: 'off' }` plus `power: 'on'` if it was `booting`; off → `bootIntoProgram({ ...state, computer: 'on' })`. `resetPressed` → `state` unless `canReset(state)`, else `bootIntoProgram`. In `driveClicked`, when the computer is off only toggle `diskInserted`. `portfolioBooted` also returns `state` when the computer is off. `caseHidden` also sets `computer: 'on'`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/web && bun test src/components/machine/Chassis/machine-state.test.ts`
Expected: PASS (all old tests still pass)

---

### Task 2: Screen shows NO SIGNAL; boot screen knows the disk

**Files:**
- Modify: `apps/web/src/components/shared/BootScreen/BootScreen.tsx`
- Modify: `apps/web/src/components/machine/MonitorScreen/MonitorScreen.tsx`, `monitor-screen.css`
- Modify: `apps/web/src/components/machine/MonitorChassis/MonitorChassis.tsx` (pass-through)
- Test: `BootScreen.test.tsx`, `MonitorScreen.test.tsx`

**Interfaces:**
- Consumes: `ComputerPower` from Task 1
- Produces:
  - `BootScreenProps.diskInserted?: boolean` (default `true`)
  - `MonitorScreenProps.computer: ComputerPower`, `MonitorChassisProps.computer: ComputerPower`
  - The `NO SIGNAL` box: `<div className="screen-no-signal" role="status">NO SIGNAL</div>`

- [ ] **Step 1: Write the failing tests**

BootScreen: `'leaves out the BOOTING PORTFOLIO line with the disk out'` — render with `diskInserted={false}`, wait past the archive line, assert `queryByText('BOOTING PORTFOLIO_')` is null while `'DISPLAY ............ AMBER CRT OK'` is shown; and the existing "prints the BIOS lines" test still finds `BOOTING PORTFOLIO_` with the default.

MonitorScreen (add `computer="on"` to the existing renders):
- `'shows NO SIGNAL and hides the page while the computer is off'`: `power="on" computer="off"` → `getByRole('status')` has text `NO SIGNAL`; content wrapper has `inert`; no `canvas`.
- `'hides the DOS screen while the computer is off'`: `program="dos" computer="off"` → no `textbox` named `DOS command`.
- `'shows no NO SIGNAL box while the monitor is off'`: `power="off" computer="off"` → `queryByText('NO SIGNAL')` null.
- `'passes the disk to the boot screen'`: `power="booting" diskInserted={false}` → `waitFor` the `ARCHIVE SERVICE` line, then `queryByText('BOOTING PORTFOLIO_')` is null.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd apps/web && bun test src/components/shared/BootScreen src/components/machine/MonitorScreen`
Expected: FAIL

- [ ] **Step 3: Implement**

BootScreen: when `diskInserted` is false the line list ends at the archive line and finishing waits on that line instead of `bootingLine`. MonitorScreen: `contentHidden` and the grid also depend on `computer === 'off'`; `dosVisible` requires `computer === 'on'`; render the NO SIGNAL box when `computer === 'off' && power !== 'off'`; pass `diskInserted` to `BootScreen`. CSS in `monitor-screen.css`: `.screen-no-signal` centred, VT323, amber, dim, thin amber border, padding; under `.screen-picture` stacking so the glass sits above it. MonitorChassis forwards `computer`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/web && bun test src/components/shared/BootScreen src/components/machine/MonitorScreen src/components/machine/MonitorChassis`
Expected: PASS

---

### Task 3: Real PWR and RESET buttons on the case

**Files:**
- Modify: `apps/web/src/components/machine/PcFrontPanel/PcFrontPanel.tsx`, `pc-front-panel.css`, `PcFrontPanel.stories.tsx`
- Modify: `apps/web/src/components/machine/PcChassis/PcChassis.tsx`, `pc-chassis.css` (lamp off state), `PcChassis.stories.tsx` (new required props)
- Test: `PcFrontPanel.test.tsx`, `PcChassis.test.tsx`

**Interfaces:**
- Consumes: `ComputerPower` from Task 1
- Produces:
  - `PcFrontPanelProps { computer: ComputerPower; resetEnabled: boolean; onPowerPress: () => void; onResetPress: () => void }`
  - `PcChassisProps` gains the same four as `computer`, `resetEnabled`, `onComputerPowerPress`, `onResetPress`
  - Panel root keeps `.pc-controls` and gets `data-power={computer}`

- [ ] **Step 1: Write the failing tests**

Replace `'is decorative'` with:
- `'exposes PWR and RESET as buttons, the rest stays decorative'`: `getByRole('button', { name: 'Computer power' })` has `aria-pressed="true"` when `computer="on"`, `"false"` when off; `getByRole('button', { name: 'Reset' })`; the lamp and `.pc-jacks` have `aria-hidden="true"`; only two buttons in the panel.
- `'calls back on PWR and RESET clicks'`: clicks call `onPowerPress` / `onResetPress` once.
- `'disables RESET when it cannot reset'`: `resetEnabled={false}` → Reset button `disabled`.
- `'lights the power lamp only while the computer is on'`: `.pc-controls` has `data-power="on"` / `"off"`; stylesheet contains `[data-power="off"] .pc-lamp-green`.
- `'sinks the keys while pressed'`: stylesheet contains `--chassis-key-pressed-shadow` under an `:active` rule.

Keep the layout and label tests (update the queries; `switches` text still `PWRRESET`). Update the stories: `Default` with `computer: 'on'`, a `ComputerOff` story, `args` actions for the callbacks.

PcChassis test: renders the panel with the passed props (`Computer power` button `aria-pressed` follows `computer`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd apps/web && bun test src/components/machine/PcFrontPanel src/components/machine/PcChassis`
Expected: FAIL

- [ ] **Step 3: Implement**

`.pc-power-button` and `.pc-button` become `<button type="button">` elements (reset browser button styles in CSS: border none, padding 0, cursor pointer; disabled cursor default). Move `aria-hidden` from the root to the lamp, labels and jacks; labels keep `chassis-label`. `:active` swaps the face shadow for `--chassis-key-pressed-shadow`; `:focus-visible` outline in the case's existing focus style (copy from `MonitorPowerButton` CSS). Lamp off: `.pc-controls[data-power="off"] .pc-lamp-green` uses the unlit look (no glow, dark face) as a custom property in `pc-chassis.css`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/web && bun test src/components/machine/PcFrontPanel src/components/machine/PcChassis`
Expected: PASS

---

### Task 4: Wire it up in Chassis, docs

**Files:**
- Modify: `apps/web/src/components/machine/Chassis/Chassis.tsx`
- Test: `apps/web/src/components/machine/Chassis/Chassis.test.tsx`
- Modify: `MEMORY.md` (roadmap line for spec 014), `specs/014-pc-power/spec.md` (status `implemented 2026-11-19`)

**Interfaces:**
- Consumes: everything from Tasks 1–3

- [ ] **Step 1: Write the failing tests**

Add to `renderChassis`: `casePower = () => screen.getByRole('button', { name: 'Computer power' })`, `resetButton = () => screen.getByRole('button', { name: 'Reset' })`, `noSignal = () => screen.queryByText('NO SIGNAL')`. Tests (finish the first boot first, as the existing tests do):
- `'case PWR turns the computer off to NO SIGNAL and keeps the page mounted'`: click → `noSignal()` shown, `Page content` still in the DOM and `inert`.
- `'case PWR turns it back on through the boot screen to the page'`: click twice → boot screen (`BOOTING PORTFOLIO_`), after it finishes the page is visible; `aperture()` has `data-boot="warm"`.
- `'RESET reboots into the portfolio and keeps the page'`: click Reset → `data-power="booting"`, then `on` with the content not `inert`.
- `'RESET with the disk out lands in DOS'`: eject, Reset, finish boot → `dosInput()` shown, text `Non-System disk or disk error`.
- `'cancels the PORTFOLIO boot when the computer is turned off during the read'` (Review Focus 1): eject, insert, run `A:` + `PORTFOLIO`, click case PWR within `driveReadMs`, wait `driveReadMs + 50` → still `NO SIGNAL`, not booting.
- `'turns the computer back on when the case hides'` (Review Focus 2): computer off, fire the `pcCaseMediaQuery` change to `false` → `noSignal()` null, page visible.
- `'monitor PWR cycles to NO SIGNAL while the computer is off'` (Review Focus 4): computer off, monitor PWR off then on (wait `powerOffMs` + animation ends as the existing power test does) → `noSignal()` shown, content `inert`.
- `'does not light the drive with the computer off'`: computer off, click eject → drive LED not busy (reuse the existing drive-light assertion helper from `'lights the drive and hard disk'`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd apps/web && bun test src/components/machine/Chassis/Chassis.test.tsx`
Expected: FAIL

- [ ] **Step 3: Implement in `Chassis.tsx`**

`pressComputerPower` and `pressReset` callbacks: `cancelPendingBoot()` then dispatch with `reducedMotion: prefersReducedMotion()`. `clickDrive` flashes the LED and bumps the DOS focus signal only when `machineState.computer === 'on'`. Pass `computer` to `MonitorChassis`; pass `computer`, `resetEnabled={canReset(machineState)}`, `onComputerPowerPress`, `onResetPress` to `PcChassis`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/web && bun test src/components/machine/Chassis/Chassis.test.tsx`
Expected: PASS

- [ ] **Step 5: Docs**

`MEMORY.md` roadmap: one line under spec 013 for spec 014 (case PWR/RESET work: computer power separate from the monitor, `NO SIGNAL`, reboot replays the warm boot and lands by the disk). Spec status line → `implemented 2026-11-19`.

- [ ] **Step 6: Full verification**

Run from the repo root: `bun run test`, `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run build`.
Expected: all pass, lint with 0 warnings. Per the worktree memory, re-run `bun run typecheck` in the main checkout if module resolution looks off.
