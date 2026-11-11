# retroterminal-portfolio

Retro CRT-styled personal portfolio: a React app with a Three.js background, a Postgres-backed CMS with password admin login and a terminal chatbot (SYSTEM_99) served by a small Bun + Hono API.

Bun workspaces monorepo:

- `apps/web`: Vite + React 19 + Tailwind v4 site
- `apps/api`: Bun + Hono chat API (Docker)
- `packages/shared`: zod schema, limits and error codes shared by both

## Run locally

**Prerequisites:** [Bun](https://bun.sh)

1. Install dependencies: `bun install`
2. Create the API env file: copy `apps/api/.env.example` to `apps/api/.env.local` and set `LLM_API_KEY` (OpenRouter key), `LLM_MODEL`, `DATABASE_URL` (a Neon `dev` branch connection string), `SITE_ORIGIN=http://localhost:3000` and `ADMIN_PASSWORD_HASH` (leave it empty to keep admin login disabled). `bun run admin:hash` prints the raw hash on stdout and, on stderr, a ready-to-paste `ADMIN_PASSWORD_HASH=\$argon2id\$...` line: use that escaped line in `.env.local`, because Bun expands `$` in env files (even inside quotes) and a raw hash would load corrupted
3. Create the web env file: copy `apps/web/.env.example` to `apps/web/.env.local` (leave `VITE_API_URL` empty locally; Vite proxies `/api`)
4. Create the private chatbot knowledge file: copy `apps/api/knowledge/portfolio.example.md` to `apps/api/knowledge/portfolio.md` and fill it in (gitignored)
5. Load the sample content once: `bun run db:seed`
6. Start everything: `bun run dev` (web on http://localhost:3000, API on http://localhost:8080)

The API reads `apps/api/.env.local` only at startup: restart `bun run dev` after changing it. If a request fails with a 500, its log line carries `"error":"db"` when the database rejected or dropped the connection (check `DATABASE_URL`, e.g. after resetting the Neon password) or `"error":"internal"` for anything else.

### Production env files (optional, local only)

Two gitignored files let you run commands with production values from your machine. Render and Cloudflare Pages never read them; set production values in their dashboards.

- `apps/api/.env.production.local`: every key from `apps/api/.env.example` with production values (Neon `main` connection string, `SITE_ORIGIN=https://<domain>`, `ALLOWED_ORIGINS=https://<domain>`, the escaped `ADMIN_PASSWORD_HASH` line). Bun loads it only when `NODE_ENV=production` and it overrides `.env.local`, so define every key to keep dev values out. Example: `NODE_ENV=production bun run db:seed`. Use it for one-off scripts only, never with `bun run dev`.
- `apps/web/.env.production.local`: `VITE_API_URL=https://api.<domain>`. Vite loads it on `vite build` only, so a local `bun run build` targets the production API; `bun run dev` is unaffected.

## Commands

| Task | Command |
| --- | --- |
| Dev servers | `bun run dev` |
| Build the web app | `bun run build` |
| Typecheck | `bun run typecheck` |
| Lint | `bun run lint` |
| Format code | `bun run format` |
| Check formatting | `bun run format:check` |
| Generate a Drizzle migration | `bun run db:generate` |
| Load sample content (once per database) | `bun run db:seed` |
| Hash an admin password (prompts without echo; raw hash on stdout, escaped `.env.local` line on stderr) | `bun run admin:hash` |
| Tests | `bun test` (or `bun test apps/api`) |

## Deploy

- **Cloudflare Pages (web):** build from the repo root, build command `bun run build`, output `apps/web/dist`, env `VITE_API_URL=https://api.<domain>`.
- **Render (API):** create the service from `render.yaml`, set the secret env values (including `DATABASE_URL` and `ADMIN_PASSWORD_HASH`) and the site's `SITE_ORIGIN` (not a secret) in the dashboard and add `portfolio.md` as a Secret File (`CHAT_KNOWLEDGE_PATH=/etc/secrets/portfolio.md`).
- **DNS:** `<domain>` to Cloudflare Pages, `api.<domain>` to Render. The `api.<domain>` record must be DNS-only (Cloudflare grey cloud, not proxied) so Render's proxy is the only hop.

The API rate limit keys on the last `X-Forwarded-For` entry, which assumes a proxy that appends it (Render does). Do not expose the container directly.

`ALLOWED_ORIGINS` is a comma-separated list of exact origins: scheme + host + optional port, no trailing slash and no path (for example `https://example.com,http://localhost:3000`).

The OpenAI-compatible adapter sends `stream_options: { include_usage: true }`; a few older OpenAI-compatible servers may reject it.

Reasoning models spend part of the output budget thinking before they answer. `LLM_MAX_TOKENS` (default `1500`) sets that budget, and `LLM_REASONING_EFFORT` (`none`, `minimal`, `low`, `medium` or `high`) sends OpenRouter's `reasoning: { effort }`; leave it empty for providers that don't support it. If the API logs `"empty":true`, the model used the whole budget without answering: lower the effort or raise `LLM_MAX_TOKENS`.

### Owner checklist

1. Create an OpenRouter API key with a monthly spending limit.
2. Revoke the old Gemini key in Google AI Studio and delete the old value from the root `.env.local`.
3. Buy the domain.
4. Build the image to check it before deploying: `docker build -f apps/api/Dockerfile -t portfolio-api .`.
5. Create the Render service from `render.yaml` (region `frankfurt`, which Render can't change after creation), set the env values and add `portfolio.md` as a Secret File.
6. Create the Cloudflare Pages project and set `VITE_API_URL`.
7. Point DNS for the domain and the `api.` subdomain.
8. Check the chat manually with the real key.
9. Check the rate limiter sees real client IPs: from two devices on different networks, send 11 messages each within a minute; only a device that goes over the limit gets `RATE_LIMIT_EXCEEDED`.

### Owner checklist: content API and password admin

1. Create a Neon project (free plan) and a `dev` branch; put the `dev` connection string in `apps/api/.env.local` and the main branch's in Render's `DATABASE_URL`.
2. Run the seed once against each empty database: `bun run db:seed` for `dev`, `NODE_ENV=production bun run db:seed` for `main` (reads `apps/api/.env.production.local`). Skip it for a database that already has content.
3. Set `SITE_ORIGIN` on Render to the site's origin (it must also be in `ALLOWED_ORIGINS`).
4. Choose an admin password of at least 12 characters, run `bun run admin:hash`, and set the raw `$argon2id$...` value from stdout as `ADMIN_PASSWORD_HASH` on Render (secret; the dashboard does not expand `$`). Locally use the escaped line from stderr instead. Never store the plain password anywhere.
5. Recovery or rotation: run `bun run admin:hash` with a new password, replace `ADMIN_PASSWORD_HASH` and redeploy; all existing sessions end. Unsetting it disables admin login.
6. Delete the Firebase project when the new admin works.
7. Manual check: log in with the password, try a wrong one (`ACCESS_DENIED.`), log out, log in, create, edit and delete a project, edit About and confirm Projects and About show the changes.
