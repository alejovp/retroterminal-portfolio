# Spec 001 — Portfolio chatbot

- Status: draft, awaiting review
- Date: 2026-11-06
- Branch: `feat/portfolio-chatbot`

## Goal

Visitors chat with SYSTEM_99 in the `EXEC.AI` section and get answers about the site owner:
background, skills and projects. Answers come from content the owner controls, and no secret
or private source text is shipped to the browser.

## Problem today

- `services/gemini.ts` calls Gemini from the browser with `@google/genai`, and
  `vite.config.ts` inlines `GEMINI_API_KEY` into the client bundle, so any visitor can read and
  reuse the key. This breaks constitution principle 5.
- The system instruction lives in client code and knows nothing concrete about the owner.

## Approach

Use **Firebase AI Logic** with a **server prompt template** and **Firebase App Check**, all in
the existing Firebase project and the already-installed `firebase` package:

- The browser calls Gemini through Firebase AI Logic (Gemini Developer API backend). No Gemini
  API key exists in the code; requests are authorized by the public Firebase config plus App
  Check.
- The persona, grounding rules, owner knowledge, model and generation settings live in a server
  prompt template stored in Firebase. The browser only sends the template ID and the chat
  messages.
- App Check with reCAPTCHA Enterprise proves requests come from the real site.

No backend code, no new runtime dependencies.

## Scope

In scope:

1. Shared Firebase initialization with App Check.
2. A server prompt template for the chat, plus its local source files.
3. `services/chat.ts` using the template; `TerminalChat` switched to it.
4. Removal of `@google/genai`, `services/gemini.ts`, the Gemini `define` entries and the
   `GEMINI_API_KEY` usage.
5. Env-file configuration for the new public values.
6. Tests for the chat service.

Out of scope: tools/function calling (for example a resume tool, planned as a later spec),
reading Firestore projects into the prompt, streaming, Firestore security rules, enforcing App
Check for Firestore.

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Provider | Firebase AI Logic, Gemini Developer API backend | Works on the free Spark plan; no key in the client |
| Prompt storage | Server prompt template with the full knowledge text inline | System instructions never reach the client bundle |
| Model | `gemini-3-flash-preview` if it is available on the free tier, otherwise the current Flash model listed for templates | Keeps today's model where possible; set in the template, not in code |
| Abuse protection | App Check with reCAPTCHA Enterprise, limited-use tokens | Required for AI Logic since 2026-11-02; replay protection |
| Conversation state | Managed by the SDK chat session, one session per page load | Same behavior as today |
| Template-only mode | Enabled after the release is verified | Blocks un-templated Gemini requests through the project |

Everything in the template may be quoted to visitors; only the source text must not be
published as a file.

Known limitation: server prompt templates are in Preview (no SLA, may change incompatibly).

## Firebase setup (console, done by the owner)

1. Enable Firebase AI Logic with the Gemini Developer API on the existing project.
2. Register a reCAPTCHA Enterprise key for the site's domains and add it to App Check for the
   web app. Do not add `localhost` to the reCAPTCHA domains.
3. Enforce App Check for Firebase AI Logic.
4. Create the template with ID `portfolio-chat-v1` from `prompts/portfolio-chat.prompt`.
5. Register a debug token for local development.
6. After the release works, enable template-only mode.

The plan turns these into a checklist; code cannot do them.

## Prompt template

Local files:

```
prompts/
  portfolio-chat.example.prompt   committed: frontmatter, persona, rules, placeholder knowledge
  portfolio-chat.prompt           gitignored: the real template pasted into the console
```

Template content, in order:

1. Frontmatter: `model` (see Decisions), `config` with `temperature: 0.4` and
   `maxOutputTokens: 400`.
2. `{{role "system"}}` followed by:
   - Persona: SYSTEM_99, the existing retro terminal voice, replies under 100 words, markdown
     allowed.
   - Grounding rules: answer questions about the owner only from the knowledge below; if the
     answer is not there, say so instead of guessing; politely steer off-topic requests back to
     the portfolio.
   - `## About the owner`: bio, experience, skills and projects, written by the owner.
3. `{{history}}` so the SDK can inject the conversation turns.

The root `.gitignore` adds `prompts/portfolio-chat.prompt`.

## Frontend

### `services/firebase.ts` (new)

- Moves the Firebase config and `initializeApp` out of `services/cms.ts` and exports the app.
- Initializes App Check with `ReCaptchaEnterpriseProvider(VITE_RECAPTCHA_SITE_KEY)` and token
  auto-refresh.
- In development builds only (`import.meta.env.DEV`), sets
  `self.FIREBASE_APPCHECK_DEBUG_TOKEN` to `VITE_APPCHECK_DEBUG_TOKEN` when set, otherwise
  `true`, before initializing App Check. Production builds contain no debug token.
- `services/cms.ts` imports the app from here; its behavior and fallbacks are unchanged.

### `services/chat.ts` (replaces `services/gemini.ts`)

- Exports `sendChatMessage(text: string): Promise<string>`.
- Lazily creates `getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens:
  true })`, `getTemplateGenerativeModel(ai)` and one chat session via
  `startChat({ templateId: VITE_CHAT_TEMPLATE_ID })`.
- Returns the reply text, or one of these strings for the UI:
  - `ERR: RATE_LIMIT_EXCEEDED. TRY AGAIN SHORTLY.` when Firebase reports a quota or rate-limit
    error.
  - `ERR: CONNECTION_LOST. PLEASE RETRY.` for every other failure, an empty reply, or a missing
    `VITE_CHAT_TEMPLATE_ID`.
- The session factory is injectable so tests run without Firebase.

### Other changes

- `components/TerminalChat.tsx` imports `sendChatMessage` instead of `sendMessageToGemini`.
  No other component changes.
- Remove `services/gemini.ts`, the `@google/genai` dependency and both `define` entries in
  `vite.config.ts`.
- Root `.env.example` (committed) documents:

  | Name | Example | Notes |
  | --- | --- | --- |
  | `VITE_CHAT_TEMPLATE_ID` | `portfolio-chat-v1` | Public |
  | `VITE_RECAPTCHA_SITE_KEY` | `6Lc...` | Public by design |
  | `VITE_APPCHECK_DEBUG_TOKEN` | (empty) | Development only, never committed |

  Real values go in `.env.local` (already gitignored). The owner deletes `GEMINI_API_KEY` from
  `.env.local` and revokes that key in Google AI Studio.

## Constitution impact

- Principle 1 (simple stack): no new packages. This spec is the approval for the new services
  Firebase AI Logic, App Check and reCAPTCHA Enterprise; the constitution's stack line is
  amended to include them.
- Principle 3 (logic apart from UI): Firebase and AI calls stay in `services/`.
- Principle 5 (user data): satisfied. No secret in the bundle; visitor messages go only to
  Gemini through Firebase.

## Testing

All with `bun test`, no network, no keys.

- `services/chat.test.ts` with a fake session factory:
  - returns the reply text and reuses one session across calls;
  - maps quota/rate-limit errors and other errors to the two UI strings;
  - returns the connection error for an empty reply or a missing template ID.
- `tests/` page-level check: `package.json` has no `@google/genai`, `vite.config.ts` has no
  `GEMINI_API_KEY`, and `services/firebase.ts` only sets `FIREBASE_APPCHECK_DEBUG_TOKEN` inside
  an `import.meta.env.DEV` branch.

Manual end-to-end check with the debug token: `bun run dev`, then ask about a project, a skill
and something not in the knowledge.

## Acceptance criteria

1. The production build contains no Gemini API key, no `@google/genai` code, no debug token and
   no knowledge text.
2. The real template source is not in git.
3. A question answered in the template's knowledge gets a grounded answer; a question not
   covered gets an "I don't know" style answer.
4. Requests without a valid App Check token are rejected by Firebase.
5. Projects, About and Admin keep working with the shared Firebase app.
6. `bun test`, `bunx tsc --noEmit` and `bun run build` pass.
7. `AGENTS.md`, `MEMORY.md` and the constitution reflect the new setup.
