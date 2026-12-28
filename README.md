# Website Analysis & Design Intelligence Platform

> **Looking for the web app?** This repo now ships two things: the **analyzer engine** (this CLI,
> documented below) and **AI Design Intelligence Studio**, a full web UI on top of it — see
> [Web App: AI Design Intelligence Studio](#web-app-ai-design-intelligence-studio) further down, or jump
> straight to [`web/README.md`](web/README.md). The engine works standalone exactly as before; the web
> app is additive and does not change any of its behavior.

Crawls a website with Playwright and produces two layers of output:

1. **Design system extraction** — typography, color, layout, spacing, components, buttons, forms,
   assets, animation/library fingerprints, accessibility, and responsive behavior, as structured JSON.
2. **Design intelligence** — a layer on top that reasons about *why* the site looks and feels the way
   it does: a motion timeline, visual-hierarchy/reading-order analysis, Figma-style design tokens,
   an optional AI vision pass, a full interaction map, per-section business/UX explanations, per-component
   rebuild guides (HTML/React/Vue/Tailwind), and an AI Design Summary with heuristic scores.

This is **not** a site-cloning tool. It never attempts to recover original source code — every value
comes from computed styles, the CSSOM, DOM structure, or (for the optional vision pass) a qualitative
model read of a screenshot. Every field in the output is labeled with how it was derived:

- **Extracted** — read verbatim from a browser API (computed style, CSSOM rule, DOM attribute).
- **Observed** — measured indirectly by the toolkit itself (e.g. sampling computed style before/after a
  scroll or page-load event and diffing the result).
- **Inferred** — a heuristic judgment call with no direct API backing (e.g. "this feels premium",
  "this is the primary focal point"). Never presented as fact.

## Requirements

- Node.js 18+
- Windows/macOS/Linux (developed and tested on Windows/PowerShell + Git Bash)
- Optional: an `ANTHROPIC_API_KEY` environment variable to enable the Vision AI analyzer. Without it,
  vision analysis is skipped gracefully and clearly marked as skipped in the output — it is never faked.

## Setup

```bash
npm install
npx playwright install chromium   # one-time browser binary download
```

## Usage

```bash
npm start -- <url> [--max-pages=15] [--max-depth=2] [--out=output] [--no-video] [--no-vision] [--headed] [--timeout=45000] [--retries=3]
```

Example (the site this toolkit was built and validated against):

```bash
npm start -- https://umanodesign.studio/

# with Vision AI enabled:
ANTHROPIC_API_KEY=sk-ant-... npm start -- https://umanodesign.studio/
```

`npm start` runs `tsc` then executes the compiled output from `dist/`. Playwright's `page.evaluate()`
serializes function source and re-parses it inside the browser context, which breaks under `tsx`'s
esbuild runtime (it injects `__name()` helper calls that don't exist in that re-parsed scope) — so this
project compiles with `tsc` and runs plain Node rather than using a TS-in-place runtime.

## Pipeline

```
Browser → DOM → CSS → Screenshots → Interaction Recording → Motion Analysis
   → Vision Analysis (optional) → Design Intelligence → AI Summary
   → Structured JSON → Markdown Reports → Interactive HTML Dashboard
```

## Architecture

```
src/
  cli.ts                     orchestrates the full pipeline above for every discovered page
  config.ts                  CLI argument parsing (incl. --no-vision, ANTHROPIC_API_KEY detection)
  crawler/crawler.ts         same-origin link + sitemap.xml discovery, BFS with depth/page caps
  analyzers/
    domExtract.ts            single-pass DOM walk -> typography, colors, layout, CSS custom properties
    uiElements.ts            components, buttons (incl. live hover/focus), forms, assets
    techAndMotion.ts         framework/library fingerprinting, CSS animation/transition capture, accessibility
    motionTimeline.ts        NEW — ordered motion timeline: extracted (@keyframes/transition CSSOM) +
                              observed (scroll/load runtime sampling) fade/slide/scale/rotate/blur/
                              stagger/parallax/sticky/intro/cursor/loading detection
    visualHierarchy.ts       NEW — focal points, reading order, whitespace ratio, balance/symmetry
    figmaTokens.ts           NEW — spacing/radius/shadow/elevation/font scales snapped to design-scale steps
    visionAI.ts              NEW — optional Claude vision call (style/premium/emotion/comparable brands);
                              skips gracefully without ANTHROPIC_API_KEY
  recorder/recorder.ts       viewport screenshots, lazy-load auto-scroll, interaction capture, video
                              recording, responsive diffing, PLUS captureInteractionMap() (NEW) —
                              exhaustive hover/click/accordion/tab/carousel sweep -> interaction-map.json
  reporter/
    jsonWriter.ts            writes every per-spec *.json output file (extended with the new analyzers)
    textReports.ts           DESIGN_AUDIT.md and AI_REBUILD_PROMPT.md generation
    llmContext.ts            llm_context.json (semantic, not raw CSS dump; extended with design-intelligence data)
    htmlDashboard.ts         report.html (extended with scores/motion/hierarchy/vision/report-index sections)
    sectionExplainer.ts      NEW — sections-explained.md (purpose/business goal/expected behavior per section)
    componentGuides.ts       NEW — component-guides.md (semantic description, hierarchy, tokens, HTML/React/Vue/Tailwind samples)
    aiDesignSummary.ts       NEW — AI_DESIGN_SUMMARY.md + heuristic design/UX scores
    motionSummary.ts         NEW — motion-summary.md (animation philosophy in prose)
    visualHierarchyMd.ts     NEW — VISUAL_HIERARCHY.md
    visionMd.ts              NEW — vision-analysis.md
  utils/misc.ts               logging, retry, fs helpers, color math (rgb->hex, contrast ratio)
```

Nothing above was removed or replaced — every analyzer/report from the original design-system
extraction toolkit still runs and still writes its original output file. The design-intelligence
features are additive modules wired into the same pipeline.

## Output (written to `output/` by default)

### Design system extraction (original)

| File | Contents |
|---|---|
| `homepage.png`, `desktop.png`, `tablet.png`, `mobile.png` | Root-level convenience copies of the homepage's full-page screenshots |
| `page.html` | Rendered HTML of the last-visited page |
| `screenshots/` | Per-page, per-viewport full-page + above-the-fold screenshots, plus `interactions/` and `interaction-map/` |
| `videos/` | Recorded interaction video per page, plus Playwright's raw per-context recordings under `videos/_raw/` |
| `fonts.json`, `colors.json`, `buttons.json`, `components.json`, `layout.json`, `spacing.json`, `animations.json`, `responsive.json`, `libraries.json`, `assets.json`, `forms.json`, `accessibility.json` | Per-page structured extraction |
| `metadata.json` | Crawl metadata: site URL, timestamp, pages analyzed |
| `design-system.json` | Homepage-level design token snapshot |
| `website-report.json` | Full per-page aggregate of every analyzer's output (original + new) |
| `llm_context.json` | Data reorganized semantically for LLM consumption, incl. `knownLimitations` |
| `DESIGN_AUDIT.md` | Human-readable design audit |
| `AI_REBUILD_PROMPT.md` | Style/system brief for rebuilding a similarly-designed site |
| `report.html` | Self-contained interactive HTML dashboard |

### Design intelligence (new)

| File | Contents |
|---|---|
| `motion-timeline.json` / `motion-summary.md` | Ordered animation sequence per section (fade/slide/scale/rotate/blur/stagger/parallax/sticky/intro/cursor/loading), each step tagged extracted/observed, plus a prose "animation philosophy" |
| `visual-hierarchy.json` / `VISUAL_HIERARCHY.md` | Primary/secondary focal points, reading order, whitespace ratio, left/right balance |
| `figma-tokens.json` | Spacing/radius/shadow/elevation/font scales snapped to conventional design-scale steps, container widths, breakpoints |
| `vision-analysis.json` / `vision-analysis.md` | Style tags, premium score, emotions, comparable brands, visible design trends — from an optional Claude vision call; explicitly marked skipped if no API key |
| `interaction-map.json` | Every hover/click/accordion/tab/carousel interaction exercised, with before/after computed-style snapshots and whether an animation was detected |
| `sections-explained.json` / `sections-explained.md` | Per-section purpose, business goal, layout/typography/color/spacing notes, expected user behavior, estimated conversion purpose |
| `component-guides.json` / `component-guides.md` | Per-component-type semantic description, hierarchy, layout logic, design tokens used, and original HTML/React/Vue/Tailwind implementation samples (not copies of the source site) |
| `design-scores.json` | Modernity/premium/creativity/consistency/accessibility/overall-design/overall-UX scores (heuristic composite, always `"confidence": "inferred"`) |
| `AI_DESIGN_SUMMARY.md` | Narrative senior-designer-style summary tying all of the above together |

## What was verified against https://umanodesign.studio/

The site is a single-page React app (bundled via Rolldown/Vite, using Lenis for smooth scroll and a
custom intro-animation/cursor module), so the crawler correctly discovers exactly one page — the
in-page anchors (`#pricing`, `#faq`, etc.) all resolve back to the same URL after hash-normalization,
which is correct behavior rather than a crawl bug.

Confirmed against real output:
- **Colors**: role assignment (`primary`/`accent` = `#ff692e`, `background` = `#f2f3f5`, `surface` =
  `#ffffff`, `text`/`border` = `#181d27`) matches the rendered page.
- **Typography**: correctly identifies `Inter` (body) and a custom display face (`AM Le Cygne` /
  Playfair Display fallback) with real weight/size distributions.
- **Libraries**: correctly detects React, Lenis, and the Rolldown/Vite bundler by scanning
  `<link rel="modulepreload">` chunk URLs, not just executed `<script src>` tags.
- **Motion timeline**: correctly extracted 17 CSS-driven transition/keyframe steps and 14 JS-driven
  scroll-reveal steps from real page content (e.g. the "How it works / Client stories / Pricing" nav
  fade-in), with a computed animation philosophy of "primarily fade, moderate pace, ~440ms average".
- **Visual hierarchy**: primary focal point correctly identified as the hero phone-mockup image;
  reading order correctly sequences the real headline ("Pause hiring, Start designing."), subhead,
  hero visual, and social-proof copy top-to-bottom.
- **Interaction map**: 9 real hover/click interactions captured with before/after computed-style diffs.
- **Design scores**: accessibility scored 87/100 after fixing two real bugs (see below); all other
  scores are heuristic composites and are labeled as such throughout.
- **Vision AI**: verified to skip gracefully and explain why (no `ANTHROPIC_API_KEY`) rather than
  fabricating a style analysis.

### Bugs found and fixed while validating against the live site

- **Color ranking was frequency-based, not area-based.** A handful of large orange section backgrounds
  were outranked by hundreds of small dark-text elements, so the palette initially reported black/white
  as "primary" on a visually orange site. Fixed by weighting background-color hits by rendered element
  area, and by picking the accent role by color saturation rather than raw frequency.
- **Cross-role contamination in color counts.** Because one shared tally counted a color's use as text,
  background, *and* border together, a color that was rarely used as text but heavily weighted as a
  background could dominate the wrong role's ranking. Fixed by tracking per-role counts separately.
- **False "white-on-white" contrast failures.** The accessibility contrast checker assumed any element
  with a transparent background sat on white, which is wrong for light text sitting on a dark/colored
  ancestor. Fixed by walking up the DOM to the nearest actual non-transparent background instead of
  guessing — this alone dropped bogus low-contrast pairs from 8 to the 1 real one on this site.
- **`alt=""` (a valid decorative-image marker) was flagged as "missing alt text".** Only a genuinely
  absent `alt` attribute is an accessibility issue; an empty string is the correct way to mark an image
  as decorative. Fixed the check and the design-score weighting dropped the accessibility score's false
  penalty from ~78 points to 0 for this site (39 images were all legitimately decorative).

## Known limitations

### Design system extraction
- **Color role assignment is inferred**, though now area- and saturation-aware (see fixes above).
- **Animation/scroll-trigger *library* logic is inferred**; the CSS `@keyframes`/transition data itself
  is extracted directly from the CSSOM, high confidence.
- **Framework/library detection is fingerprint-based**, not exhaustive — checks `window` globals, DOM
  markers, and resource URL keywords (script src + modulepreload/preload href).
- **Component detection uses heuristic CSS selectors** (class-name substring matches). Works well on
  conventionally-named markup; can over/under-count on unusual or obfuscated class naming.
- **Contrast/accessibility checks are a lightweight WCAG approximation**, not a full axe-core audit.
- **The crawler follows same-origin `<a href>` links plus `sitemap.xml`.** Client-side-only route
  changes that don't use real `<a href>` navigation would not be discovered as separate pages.

### Design intelligence
- **Motion timeline "observed" steps are runtime-sampled, not a full frame-by-frame recording.** The
  toolkit samples computed style at a handful of points around page-load and each scroll step; a very
  fast (<100ms) or very complex multi-keyframe JS animation could be under-characterized. CSS
  `@keyframes`/transition-based motion (the "extracted" steps) does not have this limitation.
- **Parallax and cursor-animation detection are heuristic** (transform delta on a small scroll nudge;
  fixed/absolute pointer-events:none element reacting to a synthetic mousemove) and can produce false
  negatives on unconventional implementations.
- **Visual hierarchy is a documented heuristic model** (area + font size/weight + vertical position),
  not an eye-tracking study. It's a strong, explainable proxy — not ground truth.
- **Figma token scales are inferred/normalized**, not read from an actual Figma file or design-token
  source — raw computed-style values are snapped to the nearest conventional 4px/8px step.
- **Vision AI analysis is entirely optional and clearly marked when skipped.** When enabled, its output
  is a qualitative model read of one screenshot, not a deterministic extraction — always attribute it
  to the model, never present it as fact.
- **Design/UX scores (modernity, premium, creativity, consistency, accessibility, overall) are heuristic
  composites** of measurable signals (font/color count, a11y issue count, animation presence, etc.).
  They are a structured starting point for a design review, not a substitute for one.
- **Component rebuild code samples are original implementations that capture the same design
  principles** (colors, spacing, radius, type) — they do not copy this site's markup, copy, or assets,
  per the project's explicit non-cloning requirement.

---

# Web App: AI Design Intelligence Studio

A full Next.js application that turns the CLI engine above into a visual, explorable product — a
"Linear/Vercel/Framer/Raycast-feeling" dashboard where you never have to open a JSON file by hand.
Lives in [`web/`](web/) as its own Node project; the engine above is unchanged and still works
standalone via `npm start -- <url>` from the repo root.

## Quick start

```bash
# 1. Build the analyzer engine (the web app spawns it as a subprocess)
npm install
npm run build

# 2. Install and run the web app
cd web
npm install
npm run dev
# → http://localhost:3000
```

This repository ships without any analyzed sites, because the results contain screenshots and page
copies of other people's websites. Run an analysis from the web app to create your first project in
`projects/`, which is gitignored.

## How it fits together

```
repo root/
  src/, dist/            the analyzer engine (CLI) — untouched, still runs standalone
  projects/               NEW shared storage: one folder per analyzed site
    <slug>/
      project.json         name, url, tags, favorite/archived, timestamps
      output/               exactly what the CLI already produced (all *.json/*.md/screenshots/videos)
      prompts/               saved Prompt Generator outputs (created on first use)
    .settings.json         local app settings (theme, crawler defaults, API keys) — gitignore this
  web/                    the Next.js app (this section)
    app/                    pages + API routes (App Router)
    components/              UI primitives (button/card/dialog/tabs/... in the shadcn/ui style) and
                              report-specific visualizations (score radar, color swatches, markdown
                              viewer, motion timeline, etc.)
    lib/                     filesystem data layer (lib/projects.ts), the analyzer-run spawner
                              (lib/analyzeRuns.ts), prompt templates, settings store
```

**Running a new analysis** POSTs to `/api/analyze`, which spawns `node dist/cli.js <url> --out=projects/<slug>/output ...`
as a child process, streams its stdout/stderr to the browser over Server-Sent Events, and registers a
`project.json` once it exits successfully. The progress page shows live logs, the current pipeline
phase, and an estimated time remaining.

## What's in the app

- **Home** — hero + "Analyze Website", live stats, searchable grid of past analyses.
- **Analysis progress** — phase checklist, live log tail, screenshot-preview-ready layout.
- **Project dashboard** — a 20-item sidebar (Overview, Screenshots, Typography, Colors, Spacing,
  Layout, Components, Buttons, Forms, Assets, Motion Timeline, Visual Hierarchy, Responsive,
  Accessibility, Libraries, Design Tokens, AI Design Summary, Prompt Generator, AI Chat, Downloads).
  Every page renders real visuals — color swatches with copy-to-clipboard, live-rendered font
  previews, a radar chart of design scores, an overlay reading-order map on the actual screenshot, an
  ordered motion timeline with duration/delay/confidence badges — never a raw JSON dump.
- **Report Viewer** — every markdown report (AI Design Summary, Design Audit, Section Explanations,
  Component Guides, Motion Summary, Visual Hierarchy, Vision Analysis, AI Rebuild Prompt) rendered with
  a table of contents, heading search, syntax-highlighted code blocks, copy, `.md` export, and a
  browser-print-to-PDF export.
- **Prompt Generator** — pick a framework (React/Next.js/Vue/HTML/Tailwind/Flutter/Svelte) and a design
  goal (Inspired/Premium/Luxury/Minimal/Corporate/Startup); it assembles a ready-to-paste LLM prompt
  from the project's `llm_context.json` and saves a copy under `projects/<slug>/prompts/`.
- **Downloads** — every generated file individually, grouped by type, plus a one-click "Download
  Complete Project" ZIP (streamed on the fly, not pre-built).
- **AI Chat** — a chat panel scoped to one project, grounded in `llm_context.json`,
  `AI_DESIGN_SUMMARY.md`, `DESIGN_AUDIT.md`, `motion-timeline.json`, `figma-tokens.json`,
  `visual-hierarchy.json`, and `component-guides.md`. Requires an Anthropic API key (Settings → API
  Keys, or `ANTHROPIC_API_KEY` in the environment); shows a clear "add a key" empty state otherwise —
  never a fabricated answer.
- **Compare** — pick any two analyzed projects for a side-by-side design-score radar/bar comparison,
  palette comparison, and a shared-vs-unique component "design DNA" breakdown.
- **Command palette (⌘K / Ctrl+K)** — jump to any project or common destination from anywhere.
- **Settings** — theme (dark/light/system), API keys (stored locally in `projects/.settings.json`,
  never sent anywhere except the provider you're calling), and default crawl depth/page count for new
  analyses.
- **Project management** — favorite, duplicate, delete, and tag directly from any project's topbar; all
  backed by real filesystem operations (verified: PATCH/duplicate/delete all round-tripped correctly
  against the migrated project during testing).

## Honest scope notes (v1)

Built to be genuinely useful daily, not a mockup — but a few areas are intentionally simpler than the
full spec description, and it's better to say so than to leave you to discover it:

- **Single-process, local-first.** Analysis runs and their live logs are tracked in-memory in the
  Next.js server process. This is a local tool for one person exploring their own analyses, not a
  multi-tenant deployment — restarting the dev/prod server loses in-flight run state (finished projects
  on disk are unaffected).
- **AI Chat is non-streaming.** It's a single request/response call to Claude, not token-by-token
  streaming. Simpler and more robust; a future pass could add streaming if the wait time becomes an issue.
- **Only Anthropic (Claude) is wired up.** OpenAI and Gemini key fields exist in Settings for future use
  but aren't called by any feature yet — don't be surprised if adding one does nothing today.
- **"Export PDF" uses the browser's native print-to-PDF** (`window.print()` with print-specific CSS
  that hides the sidebar/topbar), not a server-side PDF renderer. It works well and needs no extra
  dependency, but the output is only as good as the browser's print engine.
- **Global search (⌘K) searches projects and a few fixed navigation targets**, not yet a full-text index
  across every color/font/animation/component value in every project. Each project's own pages (e.g.
  Colors, Components) are the reliable way to search within that project's data today.
- **The "Visual Hierarchy" screenshot overlay** positions markers using each element's vertical
  position relative to page height — it's a good approximation on typical single-column layouts, but
  can drift on unusual multi-column or heavily-overlapping layouts, same as the underlying analyzer's
  heuristic (see the engine's own Known Limitations above).
- **Component screenshots reuse the homepage's full-viewport screenshot** rather than cropping to just
  that component's bounding box — the analyzer engine doesn't currently record per-component crop
  coordinates, so the web app shows the whole page with the relevant section explained alongside it
  rather than fabricating a crop.
- **API keys are stored in plaintext** in `projects/.settings.json` for simplicity, matching this
  tool's "local personal use" scope. Don't commit that file or run this on a shared/multi-user machine
  without being aware of that.

## Tested against

The migrated `umanodesign-studio` project was used to verify every page end-to-end: real color roles,
real font stacks, a real 31-step motion timeline, a real reading-order overlay on the actual screenshot,
working prompt generation (verified via direct API call), working ZIP export (verified as a valid,
complete archive), and working favorite/duplicate/delete project actions (verified via direct API
round-trips). One rendering bug (headings falling back to the browser's default serif font because of
an undefined CSS variable) was found and fixed during this pass.
