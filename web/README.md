# AI Design Intelligence Studio

The visual interface for the [Website Analysis & Design Intelligence Platform](../README.md) engine.
Turns crawled JSON/markdown reports into an explorable dashboard — color palettes you can copy,
typography you can preview live, a motion timeline you can read top to bottom, an AI Design Summary
rendered as a proper document, and a chat assistant grounded in the project's own data.

See the root [README.md](../README.md#web-app-ai-design-intelligence-studio) for the full feature list
and honest v1 scope notes. This file covers setup and local development specifics.

## Setup

```bash
# from the repo root — builds dist/cli.js, which this app spawns as a subprocess
npm install
npm run build

# then, from web/
npm install
npx playwright install chromium   # if not already installed for the root project
npm run dev
```

Open http://localhost:3000. No analyzed sites are included, so start by analyzing a
URL; results are saved locally in `../projects/` (gitignored).

## Environment / configuration

- `ANTHROPIC_API_KEY` — optional. Enables AI Chat and (in the underlying engine) Vision AI analysis.
  Can also be set per-install via Settings → API Keys, which writes to `../projects/.settings.json`
  (gitignored) instead of requiring an environment variable.
- No other environment variables are required. There's no database — everything is read from
  `../projects/*/output/*.{json,md,png,webm}` on disk.

## Scripts

- `npm run dev` — start the dev server (default port 3000; pass `-- -p <port>` to change it).
- `npm run build` / `npm run start` — production build and start.
- `npm run lint` — Next.js lint (build itself runs type-checking; lint errors don't block `next build`
  here since `eslint.ignoreDuringBuilds` is set — run `npm run lint` explicitly to see them).

## Project storage

Every analysis is a folder under `../projects/<slug>/`:

```
projects/<slug>/
  project.json     # { slug, name, url, tags, favorite, archived, pageCount, createdAt, updatedAt }
  output/          # exactly what dist/cli.js writes — unchanged format from the CLI engine
  prompts/         # saved Prompt Generator outputs (created on first use)
```

`slug` is derived from the analyzed URL's hostname and de-duplicated (`example-com`, `example-com-2`,
...) if it collides with an existing project. All project CRUD (rename, favorite, archive, tag,
duplicate, delete) operates directly on this folder structure — there's no separate index to get out of
sync.

## Architecture notes

- **App Router, mostly client components.** Report pages are client components fetching from a single
  consolidated `/api/projects/[slug]/data` endpoint (which reads `website-report.json`) via React
  Query, so switching between sidebar pages after the first load is instant with no extra requests.
- **Analysis runs are in-memory.** `lib/analyzeRuns.ts` keeps a `Map` of active runs and an
  `EventEmitter` per run for the SSE log stream. This is intentionally simple for a local, single-user
  tool — see the root README's "Honest scope notes" for what that trades away.
- **File serving goes through an API route**, not static file serving, so path traversal is blocked
  (`lib/projects.ts#resolveOutputFile` rejects any resolved path outside the project's `output/` dir)
  and so screenshots/videos/JSON/markdown can all be served with correct content-types from one place.
