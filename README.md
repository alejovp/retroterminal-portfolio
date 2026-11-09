# retroterminal-portfolio

Retro CRT-styled personal portfolio: a React app with a Three.js background, a Firebase-backed CMS and a terminal chatbot (SYSTEM_99) served by a small Bun + Hono API.

Bun workspaces monorepo:

- `apps/web`: Vite + React 19 + Tailwind v4 site
- `apps/api`: Bun + Hono chat API (Docker)
- `packages/shared`: zod schema, limits and error codes shared by both

## Run locally

**Prerequisites:** [Bun](https://bun.sh)

1. Install dependencies: `bun install`
2. Create the API env file: copy `apps/api/.env.example` to `apps/api/.env.local` and set `LLM_API_KEY` (OpenRouter key) and `LLM_MODEL`
3. Create the web env file: copy `apps/web/.env.example` to `apps/web/.env.local` (leave `VITE_API_URL` empty locally; Vite proxies `/api`)
4. Create the private chatbot knowledge file: copy `apps/api/knowledge/portfolio.example.md` to `apps/api/knowledge/portfolio.md` and fill it in (gitignored)
5. Start everything: `bun run dev` (web on http://localhost:3000, API on http://localhost:8080)

## Commands

| Task | Command |
| --- | --- |
| Dev servers | `bun run dev` |
| Build the web app | `bun run build` |
| Typecheck | `bun run typecheck` |
| Tests | `bun test` (or `bun test apps/api`) |

## Deploy

- **Cloudflare Pages (web):** build from the repo root, build command `bun run build`, output `apps/web/dist`, env `VITE_API_URL=https://api.<domain>`.
- **Render (API):** create the service from `render.yaml`, set the secret env values in the dashboard and add `portfolio.md` as a Secret File (`CHAT_KNOWLEDGE_PATH=/etc/secrets/portfolio.md`).
- **DNS:** `<domain>` to Cloudflare Pages, `api.<domain>` to Render. The `api.<domain>` record must be DNS-only (Cloudflare grey cloud, not proxied) so Render's proxy is the only hop.

The API rate limit keys on the last `X-Forwarded-For` entry, which assumes a proxy that appends it (Render does). Do not expose the container directly.

`ALLOWED_ORIGINS` is a comma-separated list of exact origins: scheme + host + optional port, no trailing slash and no path (for example `https://example.com,http://localhost:3000`).

The OpenAI-compatible adapter sends `stream_options: { include_usage: true }`; a few older OpenAI-compatible servers may reject it.

Reasoning models spend part of the output budget thinking before they answer. `LLM_MAX_TOKENS` (default `1500`) sets that budget, and `LLM_REASONING_EFFORT` (`none`, `minimal`, `low`, `medium` or `high`) sends OpenRouter's `reasoning: { effort }`; leave it empty for providers that don't support it. If the API logs `"empty":true`, the model used the whole budget without answering: lower the effort or raise `LLM_MAX_TOKENS`.

### Owner checklist

1. Create an OpenRouter API key with a monthly spending limit.
2. Revoke the old Gemini key in Google AI Studio and delete the old value from the root `.env.local`.
3. Buy the domain.
4. Build the image once to check it: `docker build -f apps/api/Dockerfile -t portfolio-api .` (it has not been built yet).
5. Create the Render service from `render.yaml`, set the env values and add `portfolio.md` as a Secret File.
6. Create the Cloudflare Pages project and set `VITE_API_URL`.
7. Point DNS for the domain and the `api.` subdomain.
8. Check the chat manually with the real key.
9. Check the rate limiter sees real client IPs: from two devices on different networks, send 11 messages each within a minute; only a device that goes over the limit gets `RATE_LIMIT_EXCEEDED`.
