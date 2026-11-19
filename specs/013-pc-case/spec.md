# Spec 013 — PC case with the portfolio floppy disk

- Status: approved 2026-11-18
- Date: 2026-11-18
- Branch: `feat/floppy-case`
- Depends on: spec 008 (screen power states and `BootScreen` in `MonitorChassis`)
- Visual reference: [`mockup.html`](mockup.html), the approved mockup (open it in a browser;
  click drive A to eject and insert the disk). Its sizes are scaled down; the rules below win
  where they differ.

## Goal

On wide windows, a period PC case stands to the right of the monitor. Its drive A holds the
`PORTFOLIO` floppy disk. Visitors can eject the disk, which drops the screen to a DOS error and
prompt, and bring the portfolio back by inserting the disk and running it from drive A, the way
it was done on a real PC.

## Why

The site already plays at being an old computer (CRT monitor, PWR button, BIOS boot). The case
completes the machine on screens wide enough to hold it, and the eject-and-reboot ritual is a
small game for curious visitors that fits that story.

## Goals, non-goals, anti-goals

- Goals: a case that reads as the same set as the monitor; drives that look like real 5.25"
  half-height drives with a turning lever; DOS messages and commands that are period-correct;
  visitors never lose the page they were on or their chat.
- Non-goals: the case on narrow windows, tablets or phones; a full DOS emulator; working POWER or
  RESET buttons on the case; sound.
- Anti-goals: a visitor stuck on the DOS screen with no way back; the monitor shrinking on
  laptops; the page content unmounting (scroll position, chat or form state lost); inline styles.

## Approaches

| Approach | Outcome |
| --- | --- |
| A. Ejecting as one more screen state inside `MonitorChassis` | Rejected by the owner: the case is its own thing |
| B. A parent `Chassis` with `MonitorChassis` and `PcChassis` as siblings; the shared machine state lives in `Chassis` and goes down as props | Chosen by the owner |
| C. A `/dos` route that ejecting navigates to | Rejected: leaving the page unmounts it (scroll, state lost) and puts a URL on a machine state |

B needs no context: `Chassis` is the smallest component that renders both pieces, so the state
lives there (see "Split components by state" in `apps/web/AGENTS.md`).

## Layout

- `Chassis` replaces `MonitorChassis` in `routes/__root.tsx` and takes over the outer wrapper
  (`w-full h-dvh bg-[#050505]`, padding, `overflow-clip`). Inside it, a row: `MonitorChassis`
  (up to 1300px wide) and `PcChassis` (400px to 500px wide, full height, same top and bottom as
  the monitor, gap about 12px), centered together; any width left over is the black background.
  Both shrink in proportion when the window is narrower than 1300 + 500 px, and the case stays
  at least 400px.
- When the window gets shorter, the ventilation grille shrinks first; only the grille changes
  height. `PcChassis` shows only when the window is at least 1440px wide and 680px tall
  (`(min-width: 1440px) and (min-height: 680px)`; the whole case is `hidden` otherwise). Below
  that the page looks exactly as today. The case's fixed parts (controls, the cage at 500px wide, padding: about
  543px) plus a ventilation grille of at least 80px fit in 680px;
  on taller windows the grille grows to fill the extra height. The same query, read with
  `matchMedia` in `Chassis`, drives the "case hidden" rule under Machine state.
- DOM order: the monitor first, then the case, so Tab reaches the monitor's PWR button before
  drive A.

## PC case look (`PcChassis`)

Finish: two chassis themes, dark and light, shared by the monitor and the case and switched
by `ChassisThemeSwitch` (a DARK / LIGHT slide switch on a small plate in the top-right corner of
the ventilation grille, `role="switch"` named `Light chassis`). Like `SCROLL_FX`, the switch owns
its state: it starts dark (beige only once a visitor picks it), saves the choice in
`localStorage` (`chassis-theme`) and writes
`data-chassis-theme` on `<html>`, so only the switch re-renders and both chassis restyle from CSS.
Every colour is a CSS variable: the base rules hold the original dark finish (`#222` plastic,
black bezels, pockets and levers, a dark grille with the same vertical slats, a dark PWR key), and
`:root[data-chassis-theme="light"]` overrides them with early-90s beige plastic, slightly
yellowed. The shared palette (`--plastic`, `--plastic-light`, `--plastic-shade`,
`--plastic-edge`, `--plastic-deep`, `--plastic-ink`) and the shell's `--chassis-body`,
`--chassis-shadow`, `--chassis-bevel` and `--chassis-label-color` live in
`Chassis/chassis-shell.css`; the case's parts (`--pc-power-face`, `--pc-lever-face`,
`--pc-pocket-face`, `--pc-grille`, ...) in `pc-chassis.css`; the monitor's bezel details
(`--monitor-aperture-border`, `--monitor-faint-ink`, `--monitor-divider`, `--monitor-badge-rule`)
in `monitor-chassis.css`. The screen glass and the 4px border around it (`#151515`) stay dark in
both. Both PWR buttons are period square push keys sharing `--chassis-key-face` and
`--chassis-key-shadow` from `chassis-shell.css` (a dark key, or a beige key in a raised square
frame): the case's large one, and on the monitor a small one (14px, 20px from 768px up) between
its power light and the `PWR` label. While held, the monitor key sinks into its frame
(`--chassis-key-pressed-shadow`, slightly darker and smaller, easing over 80 ms when motion is
allowed). The `CurvedGrid` tilts towards the pointer only as far as the screen's edges: a pointer
over the case, such as on the theme switch, tilts it no further than one at the screen's edge.
On windows where the case is
hidden the switch is hidden too, and the monitor keeps the saved theme. The rest of this section
describes the light theme. Top to bottom:

1. Controls, laid out like a period front panel in one row: on the left, the green power
   light (lit) and a large square beige power push button set in its own raised square frame, with `PWR` under it, then, after a little
   extra space, the small RESET button (no TURBO button or light); at the right end,
   two round audio jacks labelled `PHONES` and `MIC`. Every button, light and jack is centred on
   the PWR button's height (`--pc-key-height`), so all labels sit on one line under them. RESET is
   a small beige button; the jacks are black holes in a darker beige ring. Decorative only: `aria-hidden`, not buttons. Every case label
   except the hard disk bay's (PWR, RESET, PHONES, MIC), and the
   monitor's PWR and `AVP-2026`, use the shared `.chassis-label` style from
   `Chassis/chassis-shell.css`: `#666`, bold sans, 10px (8px below 768px), 0.2em letter
   spacing, a faint light drop shadow.
2. Drive cage: a darker beige rectangular frame set slightly into the case (inset shadow, thin light
   bottom edge), holding three bays of the same width, stacked edge to edge with thin seams,
   flush with the cage:
   - Hard disk bay: 3.5:1, `HARD DISK` label, amber activity light, the case's only disk light (flickers while the screen is `booting`), a
     grille, `40 MB`.
   - Drive A and drive B: 5.25" half-height faces, 3.5:1. Grayish beige bezel with a beige
     finger pocket and lever, the slot staying a dark opening; red LED top
     left (dark when the drive is empty, lit while the disk is in, brightest while the drive is
     busy; both changes lag about 500 ms: after an eject it stays lit, after an insert it stays
     dark, then it switches); a wide recessed slot across the middle; a fixed,
     sunken finger pocket a little left of centre (`--pc-pocket-left: 30%`; about a quarter
     of the bezel wide, from about 11% to 92% of its height), joined on its right by a deeper,
     darker section of the same height and about 40% of its width (`--pc-pocket-inner-face`),
     with the slot running across both; one lever inside the pocket that
     pivots on its top-left end: open = lying flat across the top of the pocket, closed =
     turned 90° clockwise and lifted slightly (`--pc-lever-closed-lift`) so it hangs down the
     left side of the pocket across the slot, fully inside the pocket. A thin horizontal seam
     runs across the bezel below the slot; it is hidden behind the pocket and redrawn on each
     depth a little higher the deeper it is (`--pc-pocket-seam-top`, `--pc-pocket-deep-seam-top`),
     as seen from slightly above.
     Drive A is closed with the disk in, open with it out. Drive B is always open and empty.
3. Ventilation grille: vertical slats, like the period front doors; fills the height left between the cage and the bottom of the case
   (no badge; `AVP-2026` is only on the monitor) and is the only
   part that shrinks on shorter windows, never below 80px (the case hides before that, see
   Layout).

Disk: a dark gray jacket (it stands out against the black slot and the beige bezel). Ejected, it is
shaded darkest where it leaves the slot and lighter towards the viewer. While it is in, its
gray edge shows as a thin line centered in drive A's slot (the slot's `::after`); on insert the
line fades in at 150 ms, when the disk's springy slide has fully entered the slot, and on
eject it goes at once; it stops 2px short of each end of the slot (`--pc-disk-line-inset`). On
insert the lever waits for the same moment (`--pc-disk-seated-delay`) before turning down; on
eject it lifts at once. Ejected, it sticks out of the slot towards the viewer about a third
of its depth, drawn in perspective (a CSS 3D tilt hinged on the slot, seen from slightly above,
so the near end is wider and the label is foreshortened), over the top of drive B, with
a cream label with a red top stripe reading `PORTFOLIO` and the write-protect notch.

Motion (only under `prefers-reduced-motion: no-preference`): the lever turns in about 300 ms,
the disk slides in or out in about 400 ms, the drive LED is lit for about 500 ms after an eject
or insert. Under reduced motion the states switch instantly.

State is shown with data attributes (`data-disk="in" | "out"`, `data-busy`), styled in
`pc-chassis.css`. No `style` props, no `!important`. The widths and the body, radius, shadow,
noise and bevel shared with the monitor are CSS variables and classes in
`Chassis/chassis-shell.css`. Like period hardware, both chassis have a nearly flat front with
tight corners (`--chassis-radius: 14px` on the case; the monitor casing is tighter still,
`--monitor-radius: 10px`, its bezel opening a little rounder, `--monitor-recess-radius: 28px`,
12px on phones, and its glass roundest, like a CRT tube, `--monitor-screen-radius: 56px`, 20px
on phones, set back at the bottom of a wide sloped bezel, as on period all-in-one monitors:
`.monitor-screen-recess`, a 16px slope, 8px on phones, inside a 32px flat rim (48px of bezel in all, as before), shaded by one smooth vertical gradient
from the top slope in shadow (`--monitor-slope-top`) through mid-tone sides to the lit bottom
slope (`--monitor-slope-bottom`), so no seams show at the corners; the screen keeps its size;
the glass's top edge is shaded by the slope above it instead of lit, and the glass is shaped
like a CRT tube: an SVG `clipPath` (`crt-glass-path.ts`, `objectBoundingBox` units, so it scales
with the screen) gives it round corners and sides that bulge slightly, by 1.2% of the width, with
the top and bottom bulging half as much; the aperture, picture and glass effects are all clipped
to it, so the dark rim follows the curve and the scan band never shows over the slope; the badge, BRT and PWR sit centred in `.monitor-chin`, the strip below the bezel,
`--monitor-chin-height` minus the bezel depth)
and sides that curve away towards the back: an 18px
shade darkens the left and right edges (`.chassis-shell::after`, `--chassis-side-curve-width`,
`--chassis-side-shade`, beige in the light theme). Below 768px the monitor fills the phone
screen with square corners and no side shade. The monitor's `AVP-2026` sits 5px under its rule (`.monitor-badge`).

`PcChassis` is presentational: props `diskInserted`, `driveBusy`, `hardDiskBusy`,
`onDriveClick`, and whether the drive can be clicked now.

The case is the computer, so it stays on and lit while the monitor is switched off; drive A
works then too.

## Machine state (`Chassis`)

`Chassis` owns one reducer (pure, in its folder, with tests) that extends and replaces today's
`screen-power.ts`. The PWR button belongs to the monitor, so the monitor's power and what the
computer is running are kept apart, as on real hardware:

- Screen power: today's `booting | on | powering-off | off | powering-on`, unchanged.
- Program: `portfolio | dos`, what the computer is running. Starts `portfolio`.
- Disk: `in | out`. Starts `in` on every page load.
- Drive busy: whether drive A's LED is lit.

The screen shows the page content when power is `on` and the program is `portfolio`, and the
DOS screen when power is `on` and the program is `dos`. Switching the monitor off and on only
shows again what the computer was already running: it never reboots, so the disk can't skip the
DOS ritual that way.

Transitions (today's power transitions stay as they are):

| State | Event | Result |
| --- | --- | --- |
| power `on` or `off`, disk in | drive A clicked | disk out, program `dos`, drive busy |
| power `on` or `off`, disk out | drive A clicked | disk in, drive busy; program unchanged |
| power `booting`, `powering-on`, `powering-off` | drive A clicked | ignored (the drive is `disabled`) |
| program `dos`, disk in | `PORTFOLIO` run | after the drive read (below), power `booting`, program `portfolio` and boot kind `warm`: `BootScreen` only, without the power-on flash (the screen is already on; only page load is a `cold` boot with the flash); with reduced motion straight to power `on` |
| any, disk out | the case stops showing (window too narrow or short) | disk back in; program unchanged |

Drive busy: `Chassis` owns the timer. An eject lights the LED for about 500 ms (an insert does
not; the steady lit state comes on after a 500 ms CSS transition delay instead). Every
time the shell reads drive A (`A:`, `DIR` or `PORTFOLIO` on A:, a Retry, also when they fail with
the disk out) `DosPrompt` calls `onDriveRead`, which lights it for about 500 ms too. A `boot`
effect is reported with `onBoot`; `Chassis` lights the LED, waits about 500 ms, then boots only
if the program is still `dos`, the power is still `on` and the disk is still in (an eject, PWR or
the case hiding during the wait cancels it). Under reduced motion there is no wait and no LED
change.

While the program is `dos`, the page content stays mounted and is hidden exactly as while
`booting` (`visibility: hidden`, `inert`, `aria-hidden`), so the route, its scroll position and
the chat are still there after the reboot. The `CurvedGrid` keeps drawing behind the DOS screen.

`MonitorChassis` becomes controlled: it receives the screen power value, the program and
callbacks (PWR pressed, power animation finished, boot finished) from `Chassis`, and renders
`DosPrompt` in the screen while the power is `on` and the program `dos`, in the place
`BootScreen` takes while booting. It keeps its look, the power animations and its existing
tests' behaviour. `tests/page-load.test.ts` keeps checking the monitor markup in
`MonitorChassis.tsx` (its sizing class changes from `w-full` to a flex child such as
`flex-1 min-w-0`, still with no `max-w-`); the outer wrapper's checks follow it to `Chassis.tsx`.

## DOS screen (`DosPrompt`)

On entering `dos`, the screen is cleared and shows:

```
Non-System disk or disk error
Replace and strike any key when ready

C:\>_
```

and, at the bottom of the screen (20px from its edge, 12px on phones, always at least 2rem below
the prompt line, 1.25rem on phones), a dim hint line led by a pixel light bulb icon (amber, in place of a
`TIP:` label; screen readers hear "Tip:"): `INSERT THE DISK, TYPE "A:" AND PRESS ENTER TO
CHANGE DRIVE, THEN TYPE "PORTFOLIO" AND PRESS ENTER TO RUN IT` (both commands in double quotes) while the disk is out, and the same without
`INSERT THE DISK,` while it is in (for example after the case hid and the
disk went back in).

The prompt is a real text input styled as the terminal (VT323, amber); Enter runs the line.
The cursor is a blinking underscore, the size of a letter, drawn right after the last typed
character (only while the input has focus).
Each run echoes the prompt and the typed line, then the output, like a real console; old lines
scroll off the top (keep the last ~200). Commands are case-insensitive and trimmed.

Focus: the input is focused when the DOS screen appears, when the screen is clicked, and after
drive A is clicked while the program is `dos` (so a visitor can insert the disk and type at
once). All keys, including the one-key `Abort, Retry, Fail?` answer, are read on the input, not
on `window`. `BootScreen` mounts only after the drive-read wait, so the Enter that ran
`PORTFOLIO` never skips it.

Shell state (scrollback, current drive, a pending `Abort, Retry, Fail?`) lives in `DosPrompt`
and starts fresh each time the DOS screen mounts: after the monitor is switched off and on, the
screen shows the error message and `C:\>` again. Toggling the disk while `Abort, Retry, Fail?`
is waiting leaves the question up; `R` then uses the current disk. Ejecting while the current
drive is A: keeps A: as the current drive; the next command that reads it says `Not ready`.

Commands (the interpreter is a pure function in `services/dos-shell.ts`, with tests: it takes
the shell state, whether the disk is in and the typed line, and returns the output lines, the
next shell state and an optional effect `boot`):

| Line | Current drive C: | Current drive A:, disk in | Current drive A:, disk out |
| --- | --- | --- | --- |
| `A:` | disk in: prompt becomes `A:\>`; disk out: `Not ready reading drive A` and `Abort, Retry, Fail?` | stays `A:\>` | `Not ready reading drive A`, `Abort, Retry, Fail?` |
| `C:` | stays `C:\>` | prompt becomes `C:\>` | prompt becomes `C:\>` |
| `DIR` | listing of C: (below) | listing of A: (below) | `Not ready reading drive A`, `Abort, Retry, Fail?` |
| `PORTFOLIO` or `PORTFOLIO.EXE` | `Bad command or file name` | effect `boot` | `Not ready reading drive A`, `Abort, Retry, Fail?` |
| `CLS` | clears the screen | clears the screen | clears the screen |
| empty line | new prompt | new prompt | new prompt |
| anything else | `Bad command or file name` | `Bad command or file name` | `Bad command or file name` |

`Abort, Retry, Fail?` waits for one key, without Enter, echoed after the question:

- `R`: retry the same command (works if the disk was inserted meanwhile; otherwise asks again).
- `A` or `F`: back to the prompt; if the current drive was A:, it becomes C:.
- Other keys are ignored.

Listings (DOS 3.3 style; dates `11-18-26`):

```
 Volume in drive C has no label
 Directory of  C:\

COMMAND  COM    25307  11-18-26  12:00p
AUTOEXEC BAT       64  11-18-26  12:00p
CONFIG   SYS       32  11-18-26  12:00p
        3 File(s)  41000960 bytes free
```

```
 Volume in drive A is PORTFOLIO
 Directory of  A:\

PORTFOLIO EXE   64512  11-18-26  12:00p
        1 File(s)    297472 bytes free
```

Drive A's LED is lit for about 500 ms whenever the shell reads it (`A:`, `DIR` and `PORTFOLIO`
on A:, also when they fail with the disk out). The `boot` effect waits for that read before the
screen goes to `booting`.

## Accessibility

- Drive A is a `<button>` with an accessible name that says what it does: `Eject portfolio disk`
  or `Insert portfolio disk`. While the drive can't be clicked it is `disabled`.
- The rest of the case is `aria-hidden`.
- The DOS input has an accessible label (`DOS command`). The hint line stays visible.
- Reduced motion: no lever, disk, LED or screen animations; `PORTFOLIO` goes straight to `on`.

## Structure

The machine's parts live in `components/machine/`, one folder per component with its test, its
own stylesheet and, for presentational parts, a story. Each piece of state lives in the smallest
component that renders it.

- `Chassis/`: `Chassis.tsx` (owns the machine reducer, the pending-boot timer, the DOS focus
  signal and one drive-activity store; renders the monitor and the case), `machine-state.ts`
  (the reducer; extends and replaces `MonitorChassis/screen-power.ts`), `screen-power.ts`,
  `drive-activity.ts` (the drive light: `flash()` lights it for one 500 ms read, restarting on a
  new read; components subscribe with `useSyncExternalStore`, so a flash re-renders only drive
  A, never `Chassis`, the monitor or the page) and `chassis-shell.css` (shared widths, shell,
  key and theme variables).
- `MonitorChassis/`: the monitor shell, chin and badge; controlled by `Chassis`.
  - `MonitorScreen/`: the aperture, picture, `CurvedGrid`, page content, `BootScreen`,
    `DosPrompt` while `dos`, the power keyframes, the power-animation fallback timer and the
    glass (`monitor-screen.css`).
  - `MonitorPowerButton/`: the PWR key, light and label, and its press (`monitor-power-button.css`).
- `PcChassis/`: the case shell, theme variables (`pc-chassis.css`), drive cage and grille with
  `ChassisThemeSwitch`.
  - `PcFrontPanel/`: PWR, RESET and the jacks (static).
  - `HardDiskBay/`: the bay and its busy blink.
  - `FloppyDrive/`: one 5.25" drive face (`floppy-drive.css`), a named button when given
    `onClick`, otherwise a decorative face; draws the disk unless `empty`. Drive B uses it
    directly.
  - `PortfolioDrive/`: drive A; subscribes to the drive-activity store and names itself by the
    disk state.
- `ChassisThemeSwitch/`: the DARK / LIGHT switch (owns its state).
- `components/shared/DosPrompt/`: `DosPrompt.tsx` (the screen, input and key handling), its
  test, its CSS, and a story.
- `services/dos-shell.ts` + tests: the command interpreter and listings.
- `routes/__root.tsx`: renders `Chassis` instead of `MonitorChassis`.
- `tests/page-load.test.ts` reads `MonitorChassis.tsx`, `MonitorScreen.tsx` and
  `MonitorPowerButton.tsx` by path: update it if what it checks moves.
- Docs: `apps/web/AGENTS.md` (components and decisions), repo `MEMORY.md` roadmap line.
- No new dependencies.

## Tests

- Reducer: every transition in the table, including the case hiding with the disk out, and PWR
  off and on keeping the program (`dos` stays `dos`).
- `Chassis` drive-read wait: boots after it; an eject, PWR or the case hiding during it cancels.
- `dos-shell`: every row of the command table, `Abort, Retry, Fail?` keys, both listings,
  case-insensitivity.
- `PcChassis`: button name per disk state, `disabled` when not clickable, `onDriveClick`,
  data attributes.
- `DosPrompt`: the error text and hint, focus on mount, typing and Enter, the one-key answer.
- `Chassis`: eject shows the DOS screen and hides the content (still mounted); `A:` with the disk
  out; insert, `A:`, `PORTFOLIO` boots and the content comes back; PWR from `dos`.
- Existing `MonitorChassis` tests keep passing (adapted to the controlled props).

## Left to the builder

- Exact pixel sizes inside the case beyond the ones stated (bay padding, button sizes, label
  sizes), keeping the mockup's proportions.
- How the case-showing media query reaches the reducer (a `matchMedia` listener in `Chassis`).
- Names of the reducer's events and props, following the project's naming rules.
