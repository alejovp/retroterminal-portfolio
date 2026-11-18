# PC Case Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On wide, tall windows, show a PC case to the right of the monitor whose drive A holds the `PORTFOLIO` disk; ejecting it drops the screen to a DOS prompt, and inserting it plus `A:` and `PORTFOLIO` reboots back to the same page.

**Architecture:** A new parent `Chassis` owns one pure machine reducer (screen power, program `portfolio | dos`, disk) and renders a now-controlled `MonitorChassis` and a presentational `PcChassis` side by side. `MonitorChassis` shows a new `DosPrompt` while the program is `dos`; `DosPrompt` runs commands through the pure `services/dos-shell.ts`.

**Tech Stack:** React 19, TypeScript, Tailwind v4 + plain CSS files, Bun test + Testing Library (happy-dom), Storybook 10.

**Spec:** `specs/013-pc-case/spec.md` (visual reference: `specs/013-pc-case/mockup.html`, the `case-drives-v7` mockup)

## Global Constraints

- No new dependencies; no code comments (existing JSX comments in `MonitorChassis.tsx` stay, the page-load test reads `{/* MONITOR CHASSIS */}`); no `style` props, no `!important`; state shown through data attributes.
- Plain `if` instead of `??=`, `||=`, nested ternaries or conditional spreads; descriptive names, no abbreviations (`c` only for Hono); one empty line between code blocks.
- Logic in `apps/web/src/services/` or pure modules; components render and handle UI state.
- One named-export component per folder with its RTL test next to it; shared presentational components get a `<Name>.stories.tsx`.
- Case visible only under `(min-width: 1440px) and (min-height: 760px)`; case width 320px; grille at least 240px.
- Timings: drive LED and drive read 500 ms; lever turn 300 ms; disk slide 400 ms; all motion only under `prefers-reduced-motion: no-preference`.
- DOS copy exactly as in the spec (messages, listings, hint lines `INSERT DISK · TYPE A: THEN PORTFOLIO` / `TYPE A: THEN PORTFOLIO`).
- Conventional Commit messages ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; work on `feat/floppy-case`, never commit to `main`.
- Run tests per workspace: `cd apps/web && bun test <path>`; before finishing, from the repo root: `bun run test`, `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run build`.

## Review Focus

1. Enter (or any key other than A/R/F) pressed while `Abort, Retry, Fail?` waits: ignored, no new prompt, no echo (Task 4 test).
2. A command line longer than DOS allowed: the input has `maxLength={127}` (Task 4 test).
3. Browser autofill, spellcheck and mobile autocapitalize on the DOS input: `autoComplete="off"`, `spellCheck={false}`, `autoCapitalize="off"` (Task 4 test).
4. Eject, then insert again within the 500 ms boot wait: the pending boot stays cancelled; the visitor must run `PORTFOLIO` again (Task 5 test).
5. Scrollback past 200 lines: the oldest lines drop, the prompt stays (Task 4 test).

---

### Task 1: DOS shell interpreter

**Files:**
- Create: `apps/web/src/services/dos-shell.ts`
- Test: `apps/web/src/services/dos-shell.test.ts`

**Interfaces:**
- Produces:
  - `type DosDrive = 'A' | 'C'`
  - `interface DosShellState { drive: DosDrive; pendingCommand: string | null }` (`pendingCommand` is the line waiting on `Abort, Retry, Fail?`)
  - `interface DosShellResult { lines: string[]; state: DosShellState; readsDriveA: boolean; effect: 'boot' | 'clear' | null }`
  - `const initialDosShellState: DosShellState` = `{ drive: 'C', pendingCommand: null }`
  - `const dosErrorLines: string[]` = `['Non-System disk or disk error', 'Replace and strike any key when ready']`
  - `const dosScrollbackLimit = 200`
  - `const dosCommandMaxLength = 127`
  - `function dosPromptText(drive: DosDrive): string` → `'C:\\>'` / `'A:\\>'`
  - `function runDosCommand(state: DosShellState, line: string, diskInserted: boolean): DosShellResult`
  - `function answerDriveNotReady(state: DosShellState, key: string, diskInserted: boolean): DosShellResult | null` (null = key ignored)

- [ ] **Step 1: Write the failing tests** in `dos-shell.test.ts`, one `test` per behaviour, with these assertions:

```ts
const onC = initialDosShellState;
const onA = { drive: 'A', pendingCommand: null } as const;
const notReady = ['Not ready reading drive A', 'Abort, Retry, Fail?'];

expect(dosPromptText('C')).toBe('C:\\>');
expect(runDosCommand(onC, 'a:', true)).toEqual({ lines: [], state: onA, readsDriveA: true, effect: null });
expect(runDosCommand(onC, '  A:  ', false)).toEqual({ lines: notReady, state: { drive: 'C', pendingCommand: 'A:' }, readsDriveA: true, effect: null });
expect(runDosCommand(onA, 'c:', false).state).toEqual(onC);
expect(runDosCommand(onA, 'dir', false).lines).toEqual(notReady);
expect(runDosCommand(onA, 'PORTFOLIO', true).effect).toBe('boot');
expect(runDosCommand(onA, 'portfolio.exe', true).effect).toBe('boot');
expect(runDosCommand(onC, 'PORTFOLIO', true).lines).toEqual(['Bad command or file name']);
expect(runDosCommand(onA, 'PORTFOLIO', false).lines).toEqual(notReady);
expect(runDosCommand(onC, 'cls', true)).toMatchObject({ lines: [], effect: 'clear' });
expect(runDosCommand(onC, '', true)).toEqual({ lines: [], state: onC, readsDriveA: false, effect: null });
expect(runDosCommand(onC, 'format c:', true).lines).toEqual(['Bad command or file name']);
expect(runDosCommand(onC, 'DIR', true).lines).toEqual([
  ' Volume in drive C has no label',
  ' Directory of  C:\\',
  '',
  'COMMAND  COM    25307  11-18-26  12:00p',
  'AUTOEXEC BAT       64  11-18-26  12:00p',
  'CONFIG   SYS       32  11-18-26  12:00p',
  '        3 File(s)  41000960 bytes free',
]);
expect(runDosCommand(onA, 'DIR', true).lines).toEqual([
  ' Volume in drive A is PORTFOLIO',
  ' Directory of  A:\\',
  '',
  'PORTFOLIO EXE   64512  11-18-26  12:00p',
  '        1 File(s)    297472 bytes free',
]);
const waiting = { drive: 'C', pendingCommand: 'A:' } as const;
expect(answerDriveNotReady(waiting, 'r', true)).toEqual({ lines: [], state: onA, readsDriveA: true, effect: null });
expect(answerDriveNotReady(waiting, 'R', false)?.lines).toEqual(notReady);
expect(answerDriveNotReady({ drive: 'A', pendingCommand: 'DIR' }, 'a', false)).toEqual({ lines: [], state: onC, readsDriveA: false, effect: null });
expect(answerDriveNotReady(waiting, 'F', false)?.state).toEqual(onC);
expect(answerDriveNotReady(waiting, 'Enter', true)).toBeNull();
expect(answerDriveNotReady(waiting, 'x', true)).toBeNull();
```

- [ ] **Step 2: Run** `cd apps/web && bun test src/services/dos-shell.test.ts`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement `dos-shell.ts`** with the interfaces above. Lines are trimmed and upper-cased before matching. Every command that reads drive A (`A:` from anywhere, `DIR`/`PORTFOLIO`/`PORTFOLIO.EXE` on A:) sets `readsDriveA: true`, including when it fails. A failure returns the two not-ready lines and stores the normalised line as `pendingCommand`. `R` reruns `pendingCommand` with `pendingCommand` cleared; `A`/`F` clear it and set the drive to C.

- [ ] **Step 4: Run** the same command. Expected: PASS.

- [ ] **Step 5: Commit** `feat(web): add the DOS shell interpreter for the PC case`.

---

### Task 2: Machine state reducer

**Files:**
- Move: `apps/web/src/components/shared/MonitorChassis/screen-power.ts` and `screen-power.test.ts` → `apps/web/src/components/shared/Chassis/` (`git mv`, contents unchanged)
- Create: `apps/web/src/components/shared/Chassis/machine-state.ts`
- Test: `apps/web/src/components/shared/Chassis/machine-state.test.ts`
- Modify: `apps/web/src/components/shared/MonitorChassis/MonitorChassis.tsx` and its test (import paths only)

**Interfaces:**
- Produces:
  - `type Program = 'portfolio' | 'dos'`
  - `interface MachineState { power: ScreenPower; program: Program; diskInserted: boolean }`
  - `type MachineEvent = ScreenPowerEvent | { type: 'driveClicked' } | { type: 'portfolioBooted'; reducedMotion: boolean } | { type: 'caseHidden' }`
  - `function initialMachineState(reducedMotion: boolean): MachineState` (`program: 'portfolio'`, `diskInserted: true`)
  - `function nextMachineState(state: MachineState, event: MachineEvent): MachineState`
  - `function canClickDrive(power: ScreenPower): boolean` (true only for `on` and `off`)
  - `const pcCaseMediaQuery = '(min-width: 1440px) and (min-height: 760px)'`
  - `const driveReadMs = 500`
  - `ScreenPower`, `ScreenPowerEvent`, `powerOffMs`, `powerOnMs` now imported from `@/components/shared/Chassis/screen-power`

- [ ] **Step 1: Move the files** with `git mv` and fix the two imports in `MonitorChassis.tsx` and `MonitorChassis.test.tsx`. Run `cd apps/web && bun test src/components/shared/Chassis src/components/shared/MonitorChassis`. Expected: PASS.

- [ ] **Step 2: Write the failing tests** in `machine-state.test.ts`:

```ts
const on = { power: 'on', program: 'portfolio', diskInserted: true } as const;
expect(initialMachineState(false)).toEqual({ power: 'booting', program: 'portfolio', diskInserted: true });
expect(nextMachineState(on, { type: 'driveClicked' })).toEqual({ power: 'on', program: 'dos', diskInserted: false });
expect(nextMachineState({ ...on, power: 'off' }, { type: 'driveClicked' })).toEqual({ power: 'off', program: 'dos', diskInserted: false });
expect(nextMachineState({ power: 'on', program: 'dos', diskInserted: false }, { type: 'driveClicked' })).toEqual({ power: 'on', program: 'dos', diskInserted: true });
for (const power of ['booting', 'powering-on', 'powering-off'] as const) {
  expect(nextMachineState({ ...on, power }, { type: 'driveClicked' })).toEqual({ ...on, power });
}
const dosReady = { power: 'on', program: 'dos', diskInserted: true } as const;
expect(nextMachineState(dosReady, { type: 'portfolioBooted', reducedMotion: false })).toEqual({ power: 'booting', program: 'portfolio', diskInserted: true });
expect(nextMachineState(dosReady, { type: 'portfolioBooted', reducedMotion: true })).toEqual(on);
expect(nextMachineState({ ...dosReady, diskInserted: false }, { type: 'portfolioBooted', reducedMotion: false })).toEqual({ ...dosReady, diskInserted: false });
expect(nextMachineState({ ...dosReady, power: 'powering-off' }, { type: 'portfolioBooted', reducedMotion: false }).power).toBe('powering-off');
expect(nextMachineState({ power: 'on', program: 'dos', diskInserted: false }, { type: 'caseHidden' })).toEqual(dosReady);
const powerCycle = [{ type: 'powerButtonPressed', reducedMotion: false }, { type: 'animationFinished' }, { type: 'powerButtonPressed', reducedMotion: false }, { type: 'animationFinished' }] as const;
expect(powerCycle.reduce(nextMachineState, dosReady)).toEqual(dosReady);
expect(canClickDrive('on')).toBe(true);
expect(canClickDrive('booting')).toBe(false);
```

- [ ] **Step 3: Run** `cd apps/web && bun test src/components/shared/Chassis/machine-state.test.ts`. Expected: FAIL, module not found.

- [ ] **Step 4: Implement `machine-state.ts`**: power events delegate to `nextScreenPower` and keep `program` and `diskInserted`; the rest follow the spec's transition table.

- [ ] **Step 5: Run** the Chassis and MonitorChassis tests. Expected: PASS.

- [ ] **Step 6: Commit** `feat(web): add the machine state for the monitor and PC case`.

---

### Task 3: `PcChassis` component

**Files:**
- Create: `apps/web/src/components/shared/PcChassis/PcChassis.tsx`, `pc-chassis.css`, `PcChassis.test.tsx`, `PcChassis.stories.tsx`

**Interfaces:**
- Produces: `PcChassis: React.FC<PcChassisProps>` with `interface PcChassisProps { diskInserted: boolean; driveBusy: boolean; hardDiskBusy: boolean; driveClickable: boolean; onDriveClick: () => void }`

- [ ] **Step 1: Write the failing tests**:
  - `names drive A by what it does`: `diskInserted` true → `getByRole('button', { name: 'Eject portfolio disk' })`; false → `'Insert portfolio disk'`.
  - `calls onDriveClick`: one click → called once.
  - `disables the drive when it can't be clicked`: `driveClickable={false}` → `toBeDisabled()`.
  - `shows the state in data attributes`: drive A element has `data-disk="in"`/`"out"`; `data-busy` present only when `driveBusy`; the hard disk bay has `data-busy` only when `hardDiskBusy`.
  - `hides everything but drive A from assistive tech`: exactly one button in the case; the controls, cage seams, hard disk, drive B, grille and badge sit under `aria-hidden="true"` elements.
  - `shows only on wide, tall windows`: read `pc-chassis.css`; it contains `@media (min-width: 1440px) and (min-height: 760px)` and the base `.pc-chassis` rule contains `display: none;`.
  - `moves only under no-preference`: every `transition` or `animation` declaration in the stylesheet sits inside `@media (prefers-reduced-motion: no-preference)` (same text check style as the Home stylesheets test in `pages/Home/Home.test.tsx`).

- [ ] **Step 2: Run** `cd apps/web && bun test src/components/shared/PcChassis`. Expected: FAIL.

- [ ] **Step 3: Implement** the markup and `pc-chassis.css` by porting the `case.a`, `controls`, `drive-cage`, `hdd`, `drive`, `drive-led`, `drive-recess`, `drive-slot`, `drive-lever`, `drive-disk` and `ventilation` rules from `specs/013-pc-case/mockup.html`, scoped under `.pc-chassis` (class names prefixed `pc-`). Root: `<aside className="pc-chassis">`, 320px wide, full height, flex column, 40px radius, the monitor's plastic, noise and bevel. Drive A is the `<button type="button">`; drive B is a plain `div`. Base the lever on closed (rotated 90° about `6% 50%`), open when `data-disk="out"` and on drive B. The HDD lights flicker with `data-busy` on the hard disk bay. The grille has `min-height: 240px`.

- [ ] **Step 4: Add `PcChassis.stories.tsx`** with stories `DiskIn`, `DiskOut`, `DriveBusy`, `Booting` (`hardDiskBusy`, `driveClickable` false), on a dark 320×900 frame.

- [ ] **Step 5: Run** the tests. Expected: PASS.

- [ ] **Step 6: Commit** `feat(web): add the PC case with 5.25-inch drives`.

---

### Task 4: `DosPrompt` component

**Files:**
- Create: `apps/web/src/components/shared/DosPrompt/DosPrompt.tsx`, `dos-prompt.css`, `DosPrompt.test.tsx`, `DosPrompt.stories.tsx`

**Interfaces:**
- Consumes: Task 1's exports.
- Produces: `DosPrompt: React.FC<DosPromptProps>` with `interface DosPromptProps { diskInserted: boolean; focusSignal: number; onDriveRead: () => void; onBoot: () => void }`

- [ ] **Step 1: Write the failing tests** (render with `render` from `@tests/test-utils`; type with `user.type(input, 'A:{Enter}')`, where `input = getByRole('textbox', { name: 'DOS command' })`):
  - `shows the disk error, the prompt and the hint`: the text contains both `dosErrorLines`, `C:\>` and `INSERT DISK · TYPE A: THEN PORTFOLIO`; with `diskInserted` the hint is `TYPE A: THEN PORTFOLIO`.
  - `focuses the input on mount`, and again when `focusSignal` changes (rerender with `focusSignal={1}` after blurring) and when the screen is clicked.
  - `echoes the line and the output`: `A:` with the disk in → `C:\>A:` shown, prompt now `A:\>`, `onDriveRead` called once.
  - `asks Abort, Retry, Fail? and takes one key`: disk out, `A:{Enter}` → `Abort, Retry, Fail?` shown and the prompt row is hidden; `{Enter}` and `x` change nothing (Review Focus 1); rerender with `diskInserted`, press `r` → question line reads `Abort, Retry, Fail?r`, prompt `A:\>`, `onDriveRead` called twice in total.
  - `boots from drive A`: `A:{Enter}` then `PORTFOLIO{Enter}` with the disk in → `onBoot` called once.
  - `clears the screen`: `CLS{Enter}` → the error lines are gone and only the prompt remains.
  - `keeps the last 200 lines`: press `{Enter}` 210 times → the error lines are gone, the line count in the log is 200 (Review Focus 5).
  - `turns off browser helpers on the input`: `maxLength` 127, `autocomplete="off"`, `spellcheck="false"`, `autocapitalize="off"` (Review Focus 2 and 3).

- [ ] **Step 2: Run** `cd apps/web && bun test src/components/shared/DosPrompt`. Expected: FAIL.

- [ ] **Step 3: Implement** `DosPrompt`: shell state, lines and the input value live here and start from `initialDosShellState` and `[...dosErrorLines, '']`. Layout like `BootScreen` (`absolute inset-0 z-30 bg-[#0a0806] p-6 md:p-12 font-terminal text-lg md:text-2xl text-[#ffb000]`). The lines sit in a `role="log"` element with `white-space: pre` and are capped with `dosScrollbackLimit`. The prompt row is `dosPromptText(drive)` plus the input; it is hidden (not unmounted, still focused) while `pendingCommand` is set. All keys are handled in the input's `onKeyDown`. The hint line is dim, at the bottom. The cursor blink reuses the BootScreen look and runs only under no-preference.

- [ ] **Step 4: Add `DosPrompt.stories.tsx`** with `DiskOut` and `DiskIn`, using no-op callbacks.

- [ ] **Step 5: Run** the tests. Expected: PASS.

- [ ] **Step 6: Commit** `feat(web): add the DOS prompt screen`.

---

### Task 5: `Chassis` wiring and controlled `MonitorChassis`

**Files:**
- Create: `apps/web/src/components/shared/Chassis/Chassis.tsx`, `Chassis.test.tsx`
- Modify: `apps/web/src/components/shared/MonitorChassis/MonitorChassis.tsx`, `MonitorChassis.test.tsx`
- Modify: `apps/web/src/routes/__root.tsx` (render `Chassis` instead of `MonitorChassis`)
- Modify: `apps/web/tests/test-utils.tsx` (add `stubMediaQueries`)

**Interfaces:**
- Consumes: Tasks 2, 3 and 4.
- Produces:
  - `Chassis: React.FC<{ children: React.ReactNode }>`
  - `interface MonitorChassisProps { power: ScreenPower; program: Program; diskInserted: boolean; dosFocusSignal: number; onPowerButtonPressed: () => void; onPowerAnimationFinished: () => void; onBootFinished: () => void; onDriveRead: () => void; onBootPortfolio: () => void; children: React.ReactNode }`
  - `stubMediaQueries(matchesByQuery: Record<string, boolean>): { change(query: string, matches: boolean): void }` in `tests/test-utils.tsx`. Unlisted queries don't match; `change` updates `matches` and calls the `change` listeners inside `act`.

- [ ] **Step 1: Move the behaviour tests.** Move the existing power tests from `MonitorChassis.test.tsx` into `Chassis.test.tsx`, rendering `<Chassis><p>Page content</p></Chassis>` (same assertions). Keep the two stylesheet tests in `MonitorChassis.test.tsx`, plus one new one: with `program="dos"` and `power="on"` it renders the `DOS command` textbox and the content has `inert`.

- [ ] **Step 2: Write the new failing tests** in `Chassis.test.tsx`. Use `stubMediaQueries({ [pcCaseMediaQuery]: true })` plus reduced motion where noted, and boot past the BIOS with `user.keyboard('a')` as the existing tests do:
  - `ejecting shows the DOS screen and keeps the page mounted`: click `Eject portfolio disk` → the textbox is focused, `Page content` is still in the DOM under `inert`.
  - `brings the portfolio back with A: and PORTFOLIO`: eject, type `A:` → `Not ready reading drive A`; press `a`, click `Insert portfolio disk` → textbox focused again; type `A:`, then `PORTFOLIO` → after `driveReadMs` the aperture has `data-power="booting"`; finish the boot → `data-power="on"` and the content is no longer inert.
  - `boots at once under reduced motion`: same flow with reduced motion → `data-power="on"` right after `PORTFOLIO`, no `status` role.
  - `cancels the boot when the disk is ejected during the read`: `PORTFOLIO`, then within 500 ms click eject and insert → after 600 ms still on the DOS screen (Review Focus 4). Same for PWR pressed during the wait.
  - `puts the disk back when the case hides`: eject, `change(pcCaseMediaQuery, false)` → the hint reads `TYPE A: THEN PORTFOLIO`; the drive button says `Eject portfolio disk`.
  - `keeps the DOS screen across a monitor power cycle`: eject, power off and on (animation ends as in the moved tests) → the error lines and `C:\>` show again.
  - `lights the drive and hard disk`: drive A has `data-busy` right after an eject and not after 600 ms; the hard disk bay has `data-busy` while booting.

- [ ] **Step 3: Run** `cd apps/web && bun test src/components/shared/Chassis src/components/shared/MonitorChassis`. Expected: the new tests FAIL.

- [ ] **Step 4: Implement.**
  - `MonitorChassis` takes `MonitorChassisProps`. Its root becomes the `{/* MONITOR CHASSIS */}` div with `relative flex-1 min-w-0 h-full …` (no `w-full`, no `max-w-`). The old outer wrapper moves to `Chassis` as a row: `w-full h-dvh bg-[#050505] flex gap-3 md:p-2 overflow-clip`. The content is hidden while booting, off, or `program === 'dos'`. `DosPrompt` renders while `program === 'dos'` and power is `on`, `powering-on` or `powering-off`. The fallback timers and `animationend` handling stay and call `onPowerAnimationFinished`.
  - `Chassis` holds `useReducer(nextMachineState, …, initialMachineState(prefersReducedMotion()))`, a drive-light timer (500 ms, restarted on every flash), a pending-boot timer (`driveReadMs`), and `dosFocusSignal` (incremented on a drive click while `program === 'dos'`).
  - Drive click, PWR and the case hiding clear the pending boot. `onBootPortfolio` dispatches `portfolioBooted` at once under reduced motion; otherwise it flashes the drive and dispatches after `driveReadMs`.
  - A `matchMedia(pcCaseMediaQuery)` `change` listener dispatches `caseHidden` when it stops matching. `hardDiskBusy` is `power === 'booting'`. `driveClickable` is `canClickDrive(power)`. Render `PcChassis` after `MonitorChassis`.

- [ ] **Step 5: Run** the full web suite `cd apps/web && bun test`. Expected: PASS, including `tests/page-load.test.ts` unchanged.

- [ ] **Step 6: Commit** `feat(web): wire the PC case and DOS screen through a Chassis parent`.

---

### Task 6: Docs, verification and a real-browser check

**Files:**
- Modify: `apps/web/AGENTS.md` (Layout: `Chassis`, `PcChassis`, `DosPrompt`, `services/dos-shell.ts`; Decisions: the owner chose a `Chassis` parent over a state inside `MonitorChassis` or a `/dos` route, and the monitor's PWR never reboots the computer)
- Modify: `MEMORY.md` (roadmap line for spec 013)
- Modify: `specs/013-pc-case/spec.md` (Status: `approved 2026-11-18`)

- [ ] **Step 1: Update the three docs** as listed.
- [ ] **Step 2: Run** from the repo root `bun run test && bun run typecheck && bun run lint && bun run format:check && bun run build`. Expected: all pass, lint with 0 warnings.
- [ ] **Step 3: Browser check.** Run `bun run dev` and open `http://localhost:3000` at 1600×900:
  - the case shows at 320px, flush with the monitor's top and bottom;
  - eject → DOS screen;
  - `A:` → `Abort, Retry, Fail?`, then `F`;
  - insert, `A:`, `DIR` → the listing;
  - `PORTFOLIO` → the drive LED, then the boot, then the same page with its scroll position.

  Then resize to 1400×900 and to 1600×700: the case is gone and the monitor fills the width. Repeat the eject under emulated reduced motion.
- [ ] **Step 4: Commit** `docs: record spec 013 in the agent docs and memory`, then push `feat/floppy-case`.
