# MyEdit

Inline AI writing autocomplete. Monorepo (npm workspaces):

| Package | What it is |
|---|---|
| `apps/web` | Next.js 16 app — the API backend (`/api/inline-suggest`, `/api/rephrase`) plus the landing/demo editor. Holds the Groq key; deploy to Vercel. |
| `apps/extension` | WXT + React Manifest V3 browser extension. Ghost-text completions in LinkedIn composers. See `apps/extension/README.md`. |
| `packages/shared` | Wire contract (request/response types, header + path constants) shared by both. |

## Getting started

```bash
npm install              # once, at the repo root

cp apps/web/.env.example apps/web/.env.local   # then fill in GROQ_API_KEY

npm run dev:web          # http://localhost:3000
npm run dev:ext          # Chromium with the extension loaded (needs dev:web running)
```

### Root scripts

| Script | Action |
|---|---|
| `npm run dev:web` / `dev:ext` | Dev servers |
| `npm run build:web` / `build:ext` | Production builds |
| `npm run lint` | Lint every workspace |

## Backend environment (`apps/web/.env.local`)

See `apps/web/.env.example`. `GROQ_API_KEY` is required. Rate limiting uses
Upstash Redis when `UPSTASH_REDIS_REST_*` are set, and falls back to an
in-process limiter for local single-instance dev. `ALLOWED_EXTENSION_ORIGINS`
allow-lists `chrome-extension://<id>` origins; leave empty in dev to reflect any
origin.

## Deploy

Deploy `apps/web` to Vercel (root directory `apps/web`, or set it as the project
root). Set all env vars there, then point a production extension build at the
deployed URL via `apps/extension/.env`.
