# Spec 014 — Working PWR and RESET buttons on the PC case

- Status: implemented 2026-11-19
- Date: 2026-11-19
- Branch: `feat/pc-power`
- Depends on: spec 013 (the PC case, `Chassis` machine state, `DosPrompt`), spec 008 (`BootScreen`)

## Goal

The `PWR` and `RESET` buttons on the PC case work. `PWR` turns the computer off and on; `RESET`
reboots it. The monitor keeps its own `PWR` key, independent of the computer, like a real set.

## Why

An easter egg for curious visitors, in the same spirit as ejecting the floppy. It only has to look
and feel real; it does not clear anything for the visitor.

## Goals, non-goals, anti-goals

- Goals: the case buttons are real buttons; the computer has its own power, separate from the
  monitor's; a reboot plays the BIOS boot screen and lands where a real PC would (portfolio with
  the disk in, DOS with it out); the green power lamp follows the computer's power.
- Non-goals: sound; working `PHONES`/`MIC` jacks; a POST beep or memory count-up; the buttons on
  narrow windows (the case is hidden there).
- Anti-goals: losing the chat conversation, loaded content or scroll position on a reboot (spec
  013's "never lose the page" still holds); a visitor stuck on a dead screen with no visible way
  back; inline styles.

## Approaches

| Approach | Outcome |
| --- | --- |
| A. A `computer: 'on' \| 'off'` axis and two events in the existing `machine-state.ts` reducer; a reboot replays `BootScreen` and keeps the page mounted | Chosen by the owner |
| B. Like A, but a reboot remounts the page (chat and Home animations reset) | Rejected: too harsh for an easter egg |
| C. `RESET` reloads the browser page | Rejected: loses the disk/DOS state, refetches everything, can't express "off" |

## Design

### State (`Chassis/machine-state.ts`)

`MachineState` gains `computer: 'on' | 'off'` (starts `on`). `power` stays the monitor screen's
power. New events: `casePowerPressed` and `resetPressed`, both with `reducedMotion`.

| State | Event | Result |
| --- | --- | --- |
| computer `on` | `casePowerPressed` | computer `off` (screen power untouched) |
| computer `off`, screen `on` | `casePowerPressed` | computer `on`, program from the disk, screen `booting`, boot kind `warm`; reduced motion: screen stays `on` |
| computer `off`, screen `off` | `casePowerPressed` | computer `on`, program from the disk (nothing to see until the monitor is on) |
| computer `on`, screen `on` | `resetPressed` | program from the disk, screen `booting`, boot kind `warm`; reduced motion: screen stays `on` |
| computer `on`, screen `off` | `resetPressed` | program from the disk |
| computer `off`, or screen `booting` / `powering-on` / `powering-off` | `resetPressed` | ignored |
| any | `caseHidden` | also computer `on` (no stuck dead screen once the case is gone) |

"Program from the disk": `portfolio` when the disk is in, `dos` when it is out (booting from C:).
Screen power events (monitor `PWR`, animations, boot finished) are unchanged. `casePowerPressed`
is accepted while the screen is animating; it only changes the computer axis and the program, and
if that leaves the screen `booting` with the computer `off`, the screen goes to `on` (no boot
screen for a dead computer).

Drive A: the floppy can still be ejected and inserted while the computer is off (it is
mechanical), but that only changes `diskInserted`: no LED, no switch to `dos`. `Chassis` flashes
the drive LED only when the computer is on. `portfolioBooted` is ignored while the computer is off.

`Chassis` cancels the pending `PORTFOLIO` boot timer on case `PWR` and `RESET`.

### Screen (`MonitorScreen`)

New prop `computer`. While the computer is `off` and the screen is `on`, the content, DOS and boot
screen are hidden (content stays mounted, `inert`, as it is today) and a small `NO SIGNAL` box sits
in the middle of the dark screen, like a CRT's on-screen message; the grid is not drawn. The
monitor's own power animations work as before over this state.

`BootScreen` gets a `diskInserted` prop: its last `BOOTING PORTFOLIO_` line shows only with the
disk in. With the disk out the boot ends on the BIOS lines and `DosPrompt` mounts fresh at a clean
`C:\>` prompt (owner review 2026-11-19: a boot from the hard disk shows no disk error). The state's
`dosStart` (`disk-error` | `prompt`) records how DOS was reached: an eject sets `disk-error`, a boot
with the disk out sets `prompt`, and `DosPrompt` gets `startsWithDiskError` from it.

### Case (`PcFrontPanel`, `PcChassis`)

`PWR` and `RESET` become real `<button type="button">`s (`aria-label` "Computer power" with
`aria-pressed` for the computer being on, and "Reset"), with a pressed look (the face sinks while
`:active`, like the monitor key). The lamp, jacks and labels stay `aria-hidden`. The green lamp is
lit only while the computer is on (`data-power` on the panel, styled in CSS). The hard disk light
stays tied to the screen `booting`. While the computer is off, drive A's light (even with the disk
in) and the hard disk light are dark too (owner review 2026-11-19): `data-computer` on the case,
styled in `pc-chassis.css`. The floppy drive light is a small rectangle (9×4 px, 1 px corners)
instead of a round lamp, like period 5.25" drives (owner review 2026-11-19).

### Reduced motion

No boot screen: power-on and reset go straight to the program, as `PORTFOLIO` does today.

## Left to the builder

- The `NO SIGNAL` box's exact look (amber, VT323, thin border, dim), within the existing tokens.
- Press styling for the case buttons, reusing the case's existing face and shadow tokens.
- Stories for the new panel states.
