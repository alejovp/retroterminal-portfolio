# retroterminal-portfolio

Retro CRT-styled personal portfolio: a React app with a canvas-drawn CRT grid background, a Postgres-backed CMS with password admin login and a terminal chatbot (SYSTEM_99) served by a small Bun + Hono API.

Bun workspaces monorepo:

- `apps/web`: Vite + React 19 + Tailwind v4 site
- `apps/api`: Bun + Hono API for chat, content and admin (Docker)
- `packages/shared`: zod schema, limits and error codes shared by both

## Run locally

**Prerequisites:** [Bun](https://bun.sh), a Postgres database (a free [Neon](https://neon.tech) project, or a local one, e.g. with Docker) and an [OpenRouter](https://openrouter.ai) API key for the chat

1. Install dependencies: `bun install`
2. Create the API env file: copy `apps/api/.env.example` to `apps/api/.env.local` and set `LLM_API_KEY` (OpenRouter key), `LLM_MODEL` (any OpenRouter model id, e.g. the free `nvidia/nemotron-3.5-lightning:free`; the API won't start without one), `DATABASE_URL` (any Postgres connection string: a Neon `dev` branch, or a local database such as `postgres://postgres:dev@localhost:5432/portfolio` from `docker run -d --name portfolio-db -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=portfolio -p 5432:5432 postgres:17-alpine`), `SITE_ORIGIN=http://localhost:3000` and `ADMIN_PASSWORD_HASH` (leave it empty to keep admin login disabled). `bun run admin:hash` prints the raw hash on stdout and, on stderr, a ready-to-paste `ADMIN_PASSWORD_HASH=\$argon2id\$...` line: use that escaped line in `.env.local`, because Bun expands `$` in env files (even inside quotes) and a raw hash would load corrupted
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
| Storybook | `bun run storybook` (http://localhost:6006) |
| Tests | `bun run test` (or `bun test` inside one workspace, e.g. `cd apps/api && bun test`) |

## Deploy

Production runs on Cloudflare Pages (web, `<domain>`), Render (API, `api.<domain>`) and Neon (Postgres, `main` branch). Pages and Render redeploy on every push to `main`.

### 1. Prepare

1. OpenRouter: create an API key with a monthly spending limit and pick a model.
2. Neon: a free project in AWS `eu-central-1` (next to Render's Frankfurt region) with a `dev` branch for local work; the `main` branch is production.
3. Admin password: at least 12 characters, hashed with `bun run admin:hash`. Render takes the raw `$argon2id$...` value from stdout; local env files take the escaped line from stderr. Never store the plain password.
4. Production content: if Neon `main` is empty, seed it once with `NODE_ENV=production bun run db:seed` (needs `apps/api/.env.production.local`), then replace the sample content through Admin. The API applies migrations at startup either way.
5. Optional: check the image builds with `docker build -f apps/api/Dockerfile -t portfolio-api .`.

### 2. Render (API)

1. **New > Blueprint**, connect the repo, branch `main`. `render.yaml` defines `portfolio-api`: a free Docker web service in Frankfurt (Render can't change the region later) with the `/api/health` check and the non-secret env values.
2. Render asks for the `sync: false` values once, while creating the Blueprint; later, edit them in the service's **Environment** tab: `LLM_API_KEY`, `LLM_MODEL`, `DATABASE_URL` (Neon `main`), `ADMIN_PASSWORD_HASH` (the raw hash; the dashboard doesn't expand `$`), `SITE_ORIGIN=https://<domain>` and `ALLOWED_ORIGINS=https://<domain>`. For the Home statistics, `GITHUB_TOKEN` is recommended: the repository is public, so GitHub answers without it, but unauthenticated calls are limited to 60 per hour per IP and Render shares its outbound IPs, so the CODE numbers can drop to `—` and `UNKNOWN`. Use a fine-grained token limited to that one repository with read-only access to Metadata, Contents and Actions; fine-grained tokens expire, so renew it before the expiry date. If the repository is ever made private again, the token becomes required (without it GitHub answers 404). Optional: `GITHUB_REPOSITORY` (`owner/name`, defaults to this project's repository).
3. **Environment > Secret Files**: add `portfolio.md` with the contents of `apps/api/knowledge/portfolio.md`; it is mounted at `/etc/secrets/portfolio.md`, which `CHAT_KNOWLEDGE_PATH` points to. Until it exists, startup fails with `CHAT_KNOWLEDGE_PATH does not point to a readable file`.
4. Check that `https://<service>.onrender.com/api/health` returns `{"ok":true}`. If startup fails, the **Logs** tab names the missing or invalid variable.
5. **Settings > Custom Domains**: add `api.<domain>` and note the CNAME target Render shows.

### 3. Cloudflare Pages (web)

1. **Workers & Pages > Create**, choose **Pages** (the Workers flow expects a `wrangler` config this repo doesn't have) and import the Git repo.
2. Production branch `main`, framework preset None, build command `bun run build`, build output directory `apps/web/dist`, root directory empty.
3. Environment variables: `VITE_API_URL=https://api.<domain>` (baked in at build time, so set it before the first build) and `BUN_VERSION` matching `packageManager` in `package.json`. Node comes from `.nvmrc`.
4. **Custom domains**: add `<domain>`. With the zone in the same Cloudflare account, Pages creates the DNS record and the certificate.

The build has no `404.html`, so Pages serves the app for every path and reloading a route such as `/projects` works.

`apps/web/public/_headers` lets browsers cache the hashed files in `/assets/` for a year and the fonts for a week without asking Pages again. Pages' default (`max-age=0, must-revalidate`) would revalidate them on every visit, and the status bar's `MEM:` readout counts a revalidated file as 0 bytes.

### 4. DNS (Cloudflare)

1. Add a `CNAME` record named `api` that points to Render's target, with proxy status **DNS only** (grey cloud), then click **Verify** in Render's Custom Domains.
2. Keep it DNS only after the certificate is issued: the rate limit needs Render to be the only proxy in front of the API.
3. `www` is optional: leave it out, or redirect it to `https://<domain>` with a Redirect Rule. Either way, `ALLOWED_ORIGINS` only needs `https://<domain>`.

### 5. Check it live

1. `https://api.<domain>/api/health` returns `{"ok":true}`, the site loads and reloading `/projects`, `/about` and `/chat` works.
2. The chat answers with the real key.
3. Admin: a wrong password shows `ACCESS_DENIED.`; log in, create, edit and delete a project, edit About, confirm Projects and About show the changes, log out.
4. The rate limit sees real client IPs: from two devices on different networks, send 11 messages each within a minute; only a device that goes over the limit gets `RATE_LIMIT_EXCEEDED`.

### Operating notes

- Admin password rotation: run `bun run admin:hash` with a new password, replace `ADMIN_PASSWORD_HASH` on Render (and in your local env files) and redeploy; all existing sessions end. Unsetting it disables admin login.
- The free Render service spins down when idle, so the first request after a pause is slow; the Home boot lines and the archive "waking" state cover that wait.
- The API rate limit keys on the last `X-Forwarded-For` entry, which assumes a proxy that appends it (Render does). Do not expose the container directly.
- `ALLOWED_ORIGINS` is a comma-separated list of exact origins: scheme + host + optional port, no trailing slash and no path (for example `https://example.com,http://localhost:3000`). `SITE_ORIGIN` must be one of them.
- Pages preview deploys (`<hash>.retroterminal-portfolio.pages.dev` and branch aliases) are built with the production `VITE_API_URL`, but their origins are not in `ALLOWED_ORIGINS`, so the browser blocks their API calls with a CORS error and they show the offline states. Use previews to check the UI only, and check content, chat and admin locally or on production.
- The OpenAI-compatible adapter sends `stream_options: { include_usage: true }`; a few older OpenAI-compatible servers may reject it.
- Reasoning models spend part of the output budget thinking before they answer. By default no output limit is sent, so the model always gets to answer; `LLM_MAX_TOKENS` (optional, up to `32000`) caps the budget if needed, e.g. on a paid model. `LLM_REASONING_EFFORT` (`none`, `minimal`, `low`, `medium` or `high`) sends OpenRouter's `reasoning: { effort }`; leave it empty for providers that don't support it. If the API logs `"empty":true`, the model used the whole budget without answering: lower the effort or raise or unset `LLM_MAX_TOKENS`.
