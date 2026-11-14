# Spec 007 — Shared UI kit and Storybook

- Status: merged in PR #8 on 2026-11-13
- Date: 2026-11-13
- Branch: `feat/ui-kit`
- Depends on: spec 004 (component structure and component tests)

## Goal

Repeated markup (buttons, form fields, bordered panels, alerts, tags, centred status lines)
becomes a small set of reusable components in `components/shared/`, used by every other
component instead of hand-written Tailwind classes. Storybook documents the shared and
presentational components so they can be seen and tried in isolation.

## Problem today

- About 14 buttons and button-styled links are styled by hand, with 4 looks (solid, outline,
  dashed, text-only), 3 colours (amber, red, cyan) and no common size scale.
- The admin forms and the login repeat the label + input/textarea markup 9 times.
- Bordered amber panels, error/status lines, tag chips and centred terminal messages are
  copied between files.
- There is no place to see the components on their own.

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Location | New components in `components/shared/<Name>/<Name>.tsx`, same rules as spec 004 (named export, one per folder, RTL test next to it) | Same conventions as the rest of the app |
| Button variants | Two: `contained` (solid fill) and `outlined` (border only) | Owner's choice; covers every current button |
| Button colours | `amber` (default), `danger` (red) and `cyan` | Red is used for login, logout and delete; cyan for `[EDIT]` (owner asked to keep it) |
| Cursor | Enabled buttons and links use `cursor-pointer`; disabled ones `cursor-not-allowed` | Owner request; Tailwind v4 resets button cursors to default |
| Confirmation | A promised portal modal: `Modal` renders through `createPortal` into `document.body` and only the top-most (last opened) modal reacts to Escape; modals nest through `openModal`, not JSX; `openModal(Component, props)` (in `Modal/open-modal.tsx`) mounts the given component in its own root with the props plus `onResolve` and `onReject`, and returns a promise settled by them. No provider, hook or `open` prop; replaces `window.confirm` | Owner request: one promise API that renders any modal component, usable from anywhere, including from inside another modal |
| Modal lifecycle | `open-modal.tsx` tracks open modals; `closeAllModals()` resolves each with `undefined` ("no answer") and unmounts it at once, newest first, so `openModal` returns `Promise<Result \| undefined>`. `__root.tsx` calls it on `onResolved` when the path changed, and the test preload (inside `act`) after each test | A modal must not outlive the page that opened it, every promise settles, and callers need no extra error handling: `undefined` reads as a cancel |
| Modal focus | The top modal keeps Tab and Shift+Tab inside the elements that can take focus (skipping disabled, hidden and `tabindex="-1"` ones), or on the dialog when it has none, and gives focus back on close if that element is still on the page | Keyboard users stay in the dialog |
| 3D scene loading | `MonitorChassis` loads `ThreeScene` with `React.lazy` and `Suspense`, inside a shared `ErrorBoundary`, all with no fallback, so a failed chunk load only loses the background; a build test keeps Three.js out of the entry chunk | Entry chunk from ~1.2 MB to ~355 kB |
| Chat bubble | `ChatMessage` takes plain props (`align`, `color`, `sender`, `timestamp`, `message`); `TerminalChat` maps each role to them | Owner request: presentational component with no knowledge of chat roles |
| Button sizes | `sm`, `md`, `lg` (responsive, like today) | One scale instead of per-button paddings |
| Links as buttons | One `Button`: with `to` it renders a TanStack `Link` (typed routes), with `href` an `<a>`, with neither a `<button>`; the props are a union so `to`, `href` and button-only props can't be mixed | Owner's choice: one component for Home, NotFound and ProjectCard links |
| Disabled links | `Button` with `to` or `href` and `disabled` renders a dimmed, non-interactive `<span>` with `aria-disabled` | ProjectCard's ACCESS_SOURCE without a link |
| Class composition | Plain string building inside `Button`, no new class-merging library | No new runtime dependency |
| Extra classes | Components accept `className`, appended after their own classes, for layout only (margins, width) | Keeps look in the component, layout in the caller |
| Navigation | `Navigation` keeps its own tab styling | Menu items, not buttons |
| Visual changes | Small, accepted by the owner: one size scale; RETRY and ACCESS_SOURCE lose the dashed border; `[EDIT]` and `[DELETE]` become small outlined buttons (cyan and red) | Consistency |
| Storybook | Storybook 10 with `@storybook/react-vite`, config in `apps/web/.storybook/`, reusing the app's Vite config and importing `src/index.css` | Same Tailwind, alias and fonts as the app |
| Stories | `<Name>.stories.tsx` next to each component | Component, test and story move together |

## Shared components

| Component | Props | Replaces |
| --- | --- | --- |
| `Button` | `variant`, `color`, `size`, `fullWidth`, `disabled`, and either `to` (internal route), `href` (external URL) or native `<button>` props (`type` defaults to `button`) | Every `<button>` except Navigation, plus VIEW_PROJECTS, TALK_TO_AI, RETURN_TO_ROOT and ACCESS_SOURCE |
| `TextField` | `id`, `label`, `hint?`, `color?` (`amber`/`danger`), plus native `<input>` props | Admin inputs and the password input |
| `TextArea` | `id`, `label`, `hint?`, plus native `<textarea>` props | Bio, skills and description textareas |
| `Panel` | `color?` (`amber`/`danger`), `border?` (`single`/`double`, for the Home frame), `title?`, `className?`, `children` | Home box, About box, project edit form, login box |
| `Alert` | `tone` (`error`/`success`), `children` | `ErrorBox` (removed from `admin/`) and the ContentEditor status line |
| `Tag` | `children` | Project tag chips |
| `StatusMessage` | `pulse?`, `children`, optional `action` node | `NO_RECORDS_FOUND.`, ArchiveStatus lines, 404 line |
| `Modal` | `title`, `color?` (`amber`/`danger`), `onDismiss`, `children`; rendered in a portal on `document.body`, gives focus back on close, Escape only reaches the top (last opened) modal; nest modals through `openModal`, not JSX; `role="dialog"`, `aria-modal`, named by its title, focused on open, dismissed by Escape or a backdrop click | New |
| `openModal(Component, props)` | Renders `Component` with `props` plus `ModalControlProps` (`onResolve(result)`, `onReject(reason)`); the promise result type comes from the component's `onResolve`; unmounts once settled. Rendered content has no app context (router, query client), so it gets what it needs through props | `window.confirm` in ProjectsManager |
| `ConfirmModal` | `title`, `message`, `confirmLabel?`, `cancelLabel?`, `color?` plus `ModalControlProps<boolean>`; confirm resolves `true`, cancel, Escape and backdrop resolve `false`. Used as `await openModal(ConfirmModal, { title, message })` | The delete confirmation |

Button mapping:

| Variant | Buttons |
| --- | --- |
| `contained` | VIEW_PROJECTS, EXECUTE_UPDATE, SAVE_CHANGES, AUTHENTICATE (`danger`), active admin tab |
| `outlined` | TALK_TO_AI, CANCEL, SEND, RETURN_TO_ROOT, LOGOUT (`danger`), RETRY, ACCESS_SOURCE, + INITIALIZE_NEW_PROJECT, inactive admin tab, `[EDIT]` (`cyan`), `[DELETE]` (`danger`) |

## Admin fixes

- `ContentEditor` clears its status message from an effect whose cleanup cancels the timer.
- The admin tabs are a `tablist` of `tab`s with `aria-selected`.
- Deleting a project asks through `openModal(ConfirmModal, …)`.

## Stories

Shared components: `Button`, `Modal` (plus an `openModal` picker with a nested confirm), `ConfirmModal` (plus an `openModal` demo), `TextField`, `TextArea`, `Panel`, `Alert`, `Tag`,
`StatusMessage`, plus `ArchiveStatus`, `Navigation`, `NotFound`.
Presentational components: `ProjectCard`, `ChatMessage`.

- Button stories cover every variant × colour, every size, the disabled state and the `to` and `href` link forms.
- Components that render `Link` get a memory-router decorator.
- Pages, admin managers, `TerminalChat` and the WebGL scene get no stories (they need data or
  WebGL).
- The Storybook canvas uses the app background (`#1a1815`) and fonts.

## Scripts

- `apps/web`: `"storybook": "storybook dev -p 6006"`, `"build-storybook": "storybook build"`.
- Root: `bun run storybook` and `bun run build-storybook` forward to the web workspace.
- `storybook-static/` is gitignored; Storybook is not deployed.

## Testing

- Each new shared component has a React Testing Library test (renders, variant/colour classes,
  click and disabled behaviour, the element rendered for `to`, `href` and neither, label association for fields).
- Existing component tests keep passing; queries by role and label stay valid after the swap
  (button names and field labels are unchanged).
- `ErrorBox.test.tsx` becomes `Alert.test.tsx`.
- Stories are not run as tests (that would need Vitest, not in the stack).

## Dependencies

Web dev dependencies, pinned exactly. This spec is the principle 1 approval for them, and
principle 1 of the constitution lists them.

| Package | Version | Why |
| --- | --- | --- |
| `storybook` | 10.6.7 | Storybook CLI and runtime |
| `@storybook/react-vite` | 10.6.7 | React + Vite framework (supports Vite 6 and React 19) |

## Documentation

- `AGENTS.md`: Storybook commands; `apps/web/AGENTS.md`: shared components, the modal API, stories next to components.
- `MEMORY.md`: spec 007 status.
- `README.md`: Storybook command.
- `docs/constitution.md`: principle 1 lists the Storybook packages.

## Acceptance criteria

1. No component outside `components/shared/` writes its own button, field, panel, alert, tag or
   status-line classes; they use the shared components.
2. `ErrorBox` is gone; `Alert` replaces it.
3. Every component in the Stories list has a `.stories.tsx` file, and `bun run build-storybook`
   succeeds.
4. Every new shared component has a test; `bun run test`, `bun run typecheck`, `bun run lint`,
   `bun run format:check` and `bun run build` pass.
5. The site looks as before apart from the visual changes listed in Decisions.

## Out of scope

- Navigation, MonitorChassis and the 3D scene styling.
- Copy changes.
- Deploying Storybook.
- Stories for pages and data-driven containers.
