import path from "node:path";
import { PageAnalysis } from "../types.js";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function relPath(outputDir: string, filePath: string): string {
  return path.relative(outputDir, filePath).split(path.sep).join("/");
}

export function buildHtmlDashboard(siteUrl: string, pages: PageAnalysis[], outputDir: string): string {
  const home = pages[0];
  const totalComponents = pages.reduce((sum, p) => sum + p.components.reduce((s, c) => s + c.count, 0), 0);
  const totalButtons = pages.reduce((sum, p) => sum + p.buttons.length, 0);
  const totalImages = pages.reduce((sum, p) => sum + p.assets.images.length, 0);

  const paletteSwatches = (home?.colors.ranked ?? [])
    .slice(0, 12)
    .map((c) => `<div class="swatch"><div class="swatch-color" style="background:${esc(c.hex)}"></div><div class="swatch-label">${esc(c.hex)} · ${c.occurrences}×</div></div>`)
    .join("");

  const typographyPreview = (home?.typography.headingHierarchy ?? [])
    .slice(0, 6)
    .map((h) => `<div class="type-row"><span class="type-tag">${esc(h.tag)}</span><span style="font-size:${esc(h.fontSize)};font-weight:${esc(h.fontWeight)}">${esc(h.sampleText) || "Sample heading text"}</span><span class="type-meta">${esc(h.fontSize)} / ${esc(h.fontWeight)} / ${esc(h.lineHeight)}</span></div>`)
    .join("");

  const componentRows = pages
    .flatMap((p) => p.components.map((c) => ({ page: p.page.slug, ...c })))
    .map((c) => `<tr><td>${esc(c.page)}</td><td>${esc(c.type)}</td><td>${c.count}</td><td>${esc(c.confidence)}</td></tr>`)
    .join("");

  const animationRows = pages
    .map((p) => `<tr><td>${esc(p.page.slug)}</td><td>${p.animations.cssKeyframeNames.length}</td><td>${p.animations.transitionsObserved.length}</td><td>${esc(p.libraries.animationLibraries.join(", ") || "none detected")}</td></tr>`)
    .join("");

  const screenshotSections = pages
    .map((p) => {
      const s = p.screenshots;
      const shots = ["desktop_full", "tablet_full", "mobile_full"]
        .filter((k) => s[k])
        .map((k) => `<figure><img src="${esc(relPath(outputDir, s[k]))}" loading="lazy" alt="${esc(k)} screenshot of ${esc(p.page.slug)}"/><figcaption>${esc(k.replace("_", " "))}</figcaption></figure>`)
        .join("");
      return `<div class="page-block"><h3>${esc(p.page.title)} <span class="muted">${esc(p.page.url)}</span></h3><div class="shot-row">${shots}</div></div>`;
    })
    .join("");

  const tokenPreview = Object.entries(home?.cssTokens.customProperties ?? {})
    .slice(0, 20)
    .map(([k, v]) => `<tr><td><code>${esc(k)}</code></td><td><code>${esc(v)}</code></td></tr>`)
    .join("");

  const scores = home?.designScores;
  const scoreBars = scores
    ? (["modernity", "premium", "creativity", "consistency", "accessibility", "overallDesign", "overallUx"] as const)
        .map((k) => `<div class="score-row"><span class="score-label">${esc(k)}</span><div class="score-track"><div class="score-fill" style="width:${scores[k]}%"></div></div><span class="score-value">${scores[k]}</span></div>`)
        .join("")
    : "<span class='muted'>No scores computed</span>";

  const motionRows = pages
    .map((p) => `<tr><td>${esc(p.page.slug)}</td><td>${p.motionTimeline.sections.reduce((s, sec) => s + sec.steps.length, 0)}</td><td>${p.motionTimeline.motionPhilosophy.pace}</td><td>${p.motionTimeline.staggerGroups.length}</td><td>${p.motionTimeline.parallaxElements.length}</td></tr>`)
    .join("");

  const hierarchyBlock = home?.visualHierarchy
    ? `<p><strong>Primary focal point:</strong> ${esc(home.visualHierarchy.primaryFocalPoint?.target ?? "n/a")}</p>
       <p><strong>Secondary focal point:</strong> ${esc(home.visualHierarchy.secondaryFocalPoint?.target ?? "n/a")}</p>
       <p><strong>Whitespace ratio:</strong> ${Math.round(home.visualHierarchy.whitespaceRatio * 100)}% · <strong>Balance:</strong> ${esc(home.visualHierarchy.balance)}</p>
       <ol>${home.visualHierarchy.readingOrder.map((r) => `<li>${esc(r.label)}</li>`).join("")}</ol>`
    : "<span class='muted'>Not computed</span>";

  const visionBlock = home?.visionAnalysis?.available
    ? `<p>${(home.visionAnalysis.styleTags ?? []).map((t) => `<span class="tag">${esc(t)}</span>`).join(" ")}</p>
       <p>${esc(home.visionAnalysis.rawSummary ?? "")}</p>
       <p class="muted">Premium score: ${home.visionAnalysis.premiumScore ?? "n/a"}/100 · Similar to: ${(home.visionAnalysis.similarBrands ?? []).join(", ") || "n/a"}</p>`
    : `<p class="muted">Skipped — ${esc(home?.visionAnalysis?.reason ?? "ANTHROPIC_API_KEY not configured")}</p>`;

  const interactionCount = pages.reduce((sum, p) => sum + p.interactionMap.length, 0);

  const reportLinks = [
    "DESIGN_AUDIT.md", "AI_DESIGN_SUMMARY.md", "AI_REBUILD_PROMPT.md", "motion-summary.md",
    "VISUAL_HIERARCHY.md", "sections-explained.md", "component-guides.md", "vision-analysis.md",
    "llm_context.json", "motion-timeline.json", "visual-hierarchy.json", "figma-tokens.json",
    "interaction-map.json", "design-scores.json",
  ].map((f) => `<a href="${esc(f)}">${esc(f)}</a>`).join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Design System Report — ${esc(siteUrl)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<style>
  :root{color-scheme:light dark;--bg:#0b0d10;--panel:#14171b;--text:#e8eaed;--muted:#9aa2ac;--accent:#7c9cff;--border:#242830;}
  @media (prefers-color-scheme:light){:root{--bg:#f6f7f9;--panel:#ffffff;--text:#14171b;--muted:#5b6470;--accent:#3b5bdb;--border:#e3e6ea;}}
  *{box-sizing:border-box;}
  body{margin:0;background:var(--bg);color:var(--text);font-family:-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.5;}
  header{padding:2rem 1.5rem;border-bottom:1px solid var(--border);}
  h1{margin:0 0 .25rem;font-size:1.5rem;}
  .muted{color:var(--muted);font-size:.85em;}
  main{max-width:1100px;margin:0 auto;padding:1.5rem;}
  section{margin-bottom:2.5rem;}
  h2{font-size:1.1rem;border-bottom:1px solid var(--border);padding-bottom:.5rem;}
  .stat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:1rem;}
  .stat{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:1rem;}
  .stat .num{font-size:1.6rem;font-weight:700;}
  .swatches{display:flex;flex-wrap:wrap;gap:.75rem;}
  .swatch-color{width:64px;height:64px;border-radius:8px;border:1px solid var(--border);}
  .swatch-label{font-size:.7rem;color:var(--muted);margin-top:.25rem;}
  .type-row{display:flex;align-items:baseline;gap:1rem;padding:.6rem 0;border-bottom:1px solid var(--border);}
  .type-tag{font-family:monospace;color:var(--accent);width:2.5rem;}
  .type-meta{margin-left:auto;color:var(--muted);font-size:.75rem;}
  table{width:100%;border-collapse:collapse;font-size:.85rem;}
  th,td{text-align:left;padding:.5rem;border-bottom:1px solid var(--border);}
  .shot-row{display:flex;gap:1rem;overflow-x:auto;padding-bottom:.5rem;}
  figure{margin:0;flex:0 0 auto;width:240px;}
  figure img{width:100%;border:1px solid var(--border);border-radius:8px;display:block;max-height:320px;object-fit:cover;object-position:top;}
  figcaption{font-size:.75rem;color:var(--muted);margin-top:.25rem;}
  .page-block{margin-bottom:2rem;}
  code{background:var(--panel);padding:.1rem .3rem;border-radius:4px;}
  .score-row{display:flex;align-items:center;gap:.75rem;padding:.35rem 0;}
  .score-label{width:120px;font-size:.8rem;text-transform:capitalize;}
  .score-track{flex:1;height:8px;background:var(--panel);border:1px solid var(--border);border-radius:4px;overflow:hidden;}
  .score-fill{height:100%;background:var(--accent);}
  .score-value{width:2.5rem;text-align:right;font-size:.8rem;color:var(--muted);}
  .tag{display:inline-block;background:var(--panel);border:1px solid var(--border);border-radius:999px;padding:.15rem .6rem;font-size:.75rem;margin:.15rem;}
  .reports-list{display:flex;flex-wrap:wrap;gap:.5rem;}
  .reports-list a{background:var(--panel);border:1px solid var(--border);border-radius:6px;padding:.4rem .7rem;font-size:.8rem;color:var(--accent);text-decoration:none;}
  .reports-list a:hover{border-color:var(--accent);}
</style>
</head>
<body>
<header>
  <h1>Design Intelligence Report</h1>
  <div class="muted">${esc(siteUrl)} · ${pages.length} page(s) analyzed</div>
</header>
<main>
  <section>
    <h2>Statistics</h2>
    <div class="stat-grid">
      <div class="stat"><div class="num">${pages.length}</div>Pages crawled</div>
      <div class="stat"><div class="num">${totalComponents}</div>Component matches</div>
      <div class="stat"><div class="num">${totalButtons}</div>Buttons analyzed</div>
      <div class="stat"><div class="num">${totalImages}</div>Images found</div>
      <div class="stat"><div class="num">${home?.colors.ranked.length ?? 0}</div>Distinct colors</div>
      <div class="stat"><div class="num">${home?.typography.fontFamilies.length ?? 0}</div>Font families</div>
      <div class="stat"><div class="num">${interactionCount}</div>Interactions captured</div>
      <div class="stat"><div class="num">${home?.motionTimeline.sections.reduce((s, sec) => s + sec.steps.length, 0) ?? 0}</div>Motion steps</div>
    </div>
  </section>

  <section>
    <h2>AI Design Scores</h2>
    ${scoreBars}
  </section>

  <section>
    <h2>Color Palette</h2>
    <div class="swatches">${paletteSwatches || "<span class='muted'>No colors captured</span>"}</div>
  </section>

  <section>
    <h2>Typography Preview</h2>
    ${typographyPreview || "<span class='muted'>No headings captured</span>"}
  </section>

  <section>
    <h2>Design Token Preview</h2>
    <table><thead><tr><th>Token</th><th>Value</th></tr></thead><tbody>${tokenPreview || "<tr><td colspan=2>No CSS custom properties detected</td></tr>"}</tbody></table>
  </section>

  <section>
    <h2>Component Inventory</h2>
    <table><thead><tr><th>Page</th><th>Type</th><th>Count</th><th>Confidence</th></tr></thead><tbody>${componentRows || "<tr><td colspan=4>None matched</td></tr>"}</tbody></table>
  </section>

  <section>
    <h2>Animation Summary</h2>
    <table><thead><tr><th>Page</th><th>Keyframes</th><th>Transitions sampled</th><th>Libraries detected</th></tr></thead><tbody>${animationRows}</tbody></table>
  </section>

  <section>
    <h2>Screenshots &amp; Responsive Comparison</h2>
    ${screenshotSections}
  </section>

  <section>
    <h2>Motion Timeline Summary</h2>
    <table><thead><tr><th>Page</th><th>Motion steps</th><th>Pace</th><th>Stagger groups</th><th>Parallax elements</th></tr></thead><tbody>${motionRows}</tbody></table>
    <p class="muted">Full sequence in motion-timeline.json and motion-summary.md.</p>
  </section>

  <section>
    <h2>Visual Hierarchy</h2>
    ${hierarchyBlock}
    <p class="muted">Full detail in visual-hierarchy.json and VISUAL_HIERARCHY.md.</p>
  </section>

  <section>
    <h2>Vision AI Analysis</h2>
    ${visionBlock}
  </section>

  <section>
    <h2>All Reports</h2>
    <div class="reports-list">${reportLinks}</div>
  </section>
</main>
</body>
</html>`;
}
