import { PageAnalysis } from "../types.js";

function topFonts(pages: PageAnalysis[]): string[] {
  const counts: Record<string, number> = {};
  for (const p of pages) {
    for (const f of p.typography.fontFamilies) {
      counts[f.family] = (counts[f.family] || 0) + f.occurrences;
    }
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f]) => f);
}

function aggregateComponents(pages: PageAnalysis[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of pages) for (const c of p.components) counts[c.type] = (counts[c.type] || 0) + c.count;
  return counts;
}

function aggregateLibraries(pages: PageAnalysis[]) {
  const frameworks = new Set<string>();
  const cssFrameworks = new Set<string>();
  const animationLibraries = new Set<string>();
  for (const p of pages) {
    p.libraries.frameworks.forEach((f) => frameworks.add(f));
    p.libraries.cssFrameworks.forEach((f) => cssFrameworks.add(f));
    p.libraries.animationLibraries.forEach((f) => animationLibraries.add(f));
  }
  return { frameworks: [...frameworks], cssFrameworks: [...cssFrameworks], animationLibraries: [...animationLibraries] };
}

export function generateDesignAudit(siteUrl: string, pages: PageAnalysis[]): string {
  const home = pages[0];
  const fonts = topFonts(pages);
  const components = aggregateComponents(pages);
  const libs = aggregateLibraries(pages);
  const primaryColor = home?.colors.roles.primary ?? "unknown";
  const bgColor = home?.colors.roles.background ?? "unknown";
  const a11yIssues = pages.flatMap((p) => p.accessibility.headingOrderIssues);
  const missingAlt = pages.reduce((sum, p) => sum + p.accessibility.imagesMissingAlt, 0);

  return `# Design Audit — ${siteUrl}

## Executive Summary
This audit covers ${pages.length} crawled page(s) of ${siteUrl}. It documents the observable visual language, component
patterns, motion behavior, and implementation signals extracted from rendered DOM/CSSOM data. Values marked
*Inferred* are heuristic best guesses where exact source data (e.g. minified/compiled CSS, animation libraries not
exposed on \`window\`) is not directly observable.

## Brand Personality (Inferred)
Based on color usage, typography scale, and spacing rhythm, the site presents a ${fonts[0] ? `"${fonts[0]}"-led` : ""} visual
identity. ${libs.animationLibraries.length ? `Motion is a first-class part of the experience (detected: ${libs.animationLibraries.join(", ")}).` : "No third-party animation library was detected; motion, if present, is likely CSS-driven."}

## Visual Identity
- Dominant background color: **${bgColor}**
- Dominant accent/primary color: **${primaryColor}**
- Ranked palette (top 8): ${(home?.colors.ranked ?? []).slice(0, 8).map((c) => c.hex).join(", ") || "n/a"}
- Gradients detected: ${home?.colors.gradients.length ?? 0}

## Typography Analysis
- Font families in use (ranked by usage): ${fonts.join(", ") || "n/a"}
- Google Fonts detected: ${home?.typography.googleFontsDetected.join(", ") || "none detected"}
- Variable fonts detected: ${home?.typography.variableFontsDetected ? "yes" : "no"}
- Heading hierarchy sample:
${(home?.typography.headingHierarchy ?? []).slice(0, 6).map((h) => `  - ${h.tag}: ${h.fontSize} / weight ${h.fontWeight} / line-height ${h.lineHeight} — "${h.sampleText}"`).join("\n") || "  n/a"}

## Color Psychology (Inferred)
Color role assignment (primary/secondary/accent/background/surface/border/text) is *Inferred* from usage frequency
and element context, not from named design tokens, since those aren't exposed to the rendered page unless CSS custom
properties are used semantically. Custom properties found: ${Object.keys(home?.cssTokens.customProperties ?? {}).length}.

## Spacing Philosophy
Most common spacing values observed (margins/paddings): ${(home?.layout.spacingRhythm ?? []).slice(0, 8).join(", ") || "n/a"}.
This suggests a spacing scale is in use rather than arbitrary values, typical of token-driven design systems.

## Layout Strategy
- Grid containers: ${home?.layout.gridContainers ?? 0}
- Flex containers: ${home?.layout.flexContainers ?? 0}
- Sticky elements: ${home?.layout.stickyElements ?? 0}
- Fixed elements: ${home?.layout.fixedElements ?? 0}
- Observed container max-widths: ${(home?.layout.containerMaxWidths ?? []).join(", ") || "n/a"}

## Motion Language
- CSS @keyframes detected: ${home?.animations.cssKeyframeNames.join(", ") || "none"}
- Transition samples: ${home?.animations.transitionsObserved.length ?? 0} unique property/selector combinations captured
- Scroll-triggered hints: ${home?.animations.scrollTriggeredHints.join("; ") || "none detected"} (*Inferred* — exact scroll-trigger logic lives in JS that can't be statically read)
- IntersectionObserver available in page: ${home?.animations.intersectionObserverDetected ? "yes" : "no"}

## Interaction Patterns
Interaction states (hover/focus) were captured live by dispatching real hover/focus events and re-reading computed
styles — these are *Extracted*, not guessed. Active/pressed state was not reliably capturable via computed styles and
is omitted rather than guessed.

## Component Inventory
${Object.entries(components).map(([type, count]) => `- ${type}: ${count} matched element(s) across crawled pages`).join("\n") || "- none confidently matched"}

## Responsive Strategy
Captured at desktop (1440×900), tablet (768×1024), and mobile (390×844). Landmark visibility differences are recorded
per page in \`responsive.json\`.

## Accessibility Observations
- Heading order issues found: ${a11yIssues.length ? a11yIssues.join("; ") : "none found"}
- Images missing alt text (site-wide): ${missingAlt}
- Landmarks present on homepage: ${home?.accessibility.landmarks.join(", ") || "none"}
- Focus outline suppressed anywhere: ${home?.accessibility.focusOutlineSuppressed ? "yes — check keyboard navigability" : "no"}
- Low-contrast text/background pairs sampled: ${home?.accessibility.lowContrastPairs.length ?? 0} (ratio < 4.5:1)

## UX Strengths (Inferred)
- ${libs.animationLibraries.length ? "Motion is used deliberately, suggesting attention to perceived polish." : "Simple, low-JS interaction model likely means fast load and low complexity."}
- Component reuse (cards/sections) suggests a consistent internal grid/spacing system.

## UX Weaknesses (Inferred)
${a11yIssues.length || missingAlt ? "- Accessibility gaps noted above should be addressed (heading order and/or alt text)." : "- No major accessibility gaps found in the automated checks performed."}
${home?.accessibility.focusOutlineSuppressed ? "- Suppressed focus outlines may hurt keyboard-only navigation." : ""}

## Estimated Implementation Complexity (Inferred)
${libs.frameworks.length || libs.animationLibraries.length ? "Medium-to-high — a JS framework and/or animation library is present, implying componentized, stateful UI." : "Low-to-medium — no JS framework fingerprint was detected; the site may be static HTML/CSS or a framework that doesn't leave detectable markers."}

## Likely Framework (Inferred)
${libs.frameworks.join(", ") || "Not conclusively detected — possibly a static site generator or a framework with no runtime DOM fingerprint."}

## Likely Animation Stack (Inferred)
${libs.animationLibraries.join(", ") || "Not conclusively detected — motion (if any) is likely implemented via plain CSS transitions/keyframes."}
`;
}

export function generateAiRebuildPrompt(siteUrl: string, pages: PageAnalysis[]): string {
  const home = pages[0];
  const fonts = topFonts(pages);
  const libs = aggregateLibraries(pages);
  const components = aggregateComponents(pages);

  return `# AI Rebuild Prompt

This document describes the **design language and implementation approach** observed on ${siteUrl}, for use as a
brief when rebuilding a similarly-styled site from scratch. It intentionally omits copy, imagery, and any
proprietary/branded content — implement your own content within this system.

## Design Language Summary
- Visual tone: minimal, ${libs.animationLibraries.length ? "motion-forward" : "content-forward"} layout with a
  ${(home?.layout.gridContainers ?? 0) > (home?.layout.flexContainers ?? 0) ? "grid-first" : "flexbox-first"} layout approach.
- Typography: pair a display face (${fonts[0] ?? "a geometric sans"}) for headings with a readable body face
  (${fonts[1] ?? fonts[0] ?? "system sans"}). Heading sizes step down roughly per the captured hierarchy in
  \`typography.json\`.
- Color system: a neutral background (${home?.colors.roles.background ?? "near-white or near-black"}) with a single
  accent (${home?.colors.roles.primary ?? "brand accent"}) used sparingly for CTAs and highlights.
- Spacing: use a consistent spacing scale (observed increments: ${(home?.layout.spacingRhythm ?? []).slice(0, 6).join(", ") || "8/16/24/32px-style rhythm"}).

## Layout Guidance
- Container width: constrain content to ${(home?.layout.containerMaxWidths ?? [])[0] ?? "~1200-1440px"} on desktop.
- Use ${home?.layout.stickyElements ? "a sticky header/nav" : "a static header"}.
- Responsive breakpoints should collapse navigation into a toggle/menu pattern below tablet width (see
  \`responsive.json\` for observed hidden/visible landmark behavior).

## Components To Implement
${Object.keys(components).map((c) => `- ${c}`).join("\n") || "- navbar, hero, footer (minimum viable set)"}

## Buttons & Interactive Elements
Reference \`buttons.json\` for concrete padding/radius/shadow/typography values captured live (including real hover
and focus computed styles, not guesses). Reuse the same interaction language across all CTAs: consistent border
radius, consistent hover transform/opacity/shadow shift, and a visible focus state for accessibility.

## Motion Guidance
${libs.animationLibraries.length
    ? `Implement motion using ${libs.animationLibraries.join(" and/or ")}, mirroring the transition durations/easings captured in \`animations.json\`.`
    : "Implement motion with plain CSS transitions/keyframes — durations in the 150–400ms range with an ease-out curve are a safe default matching what was observed."}
Scroll-triggered reveals ${home?.animations.scrollTriggeredHints.length ? "are present and should use an IntersectionObserver-driven fade/translate reveal." : "were not detected; keep entrance animation minimal."}

## Implementation Hints
- Likely source framework (inferred): ${libs.frameworks.join(", ") || "none detected — plain HTML/CSS/JS is a safe default"}
- CSS approach (inferred): ${libs.cssFrameworks.join(", ") || "utility-light, likely hand-authored CSS with custom properties"}

## Known Limitations Of This Brief
- Exact hex/token values may differ slightly from source design files since they are derived from *computed* styles,
  not original design tokens.
- JavaScript behavior not observable through the DOM (business logic, API calls, CMS structure) is out of scope.
- Do not reproduce this site's copy, logo, or imagery verbatim — treat this as a style/system brief only.
`;
}
