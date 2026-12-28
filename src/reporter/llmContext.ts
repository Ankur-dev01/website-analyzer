import { PageAnalysis } from "../types.js";

/** Organizes extraction results semantically (not raw CSS dumps) for consumption by an LLM. */
export function buildLlmContext(siteUrl: string, pages: PageAnalysis[]) {
  const home = pages[0];

  return {
    website: {
      url: siteUrl,
      pagesAnalyzed: pages.map((p) => ({ url: p.page.url, title: p.page.title, depth: p.page.depth })),
    },
    designLanguage: {
      summary: "Derived from computed styles across crawled pages; see DESIGN_AUDIT.md for prose form.",
      colorRoles: home?.colors.roles ?? null,
      colorRolesConfidence: home?.colors.rolesConfidence ?? "inferred",
    },
    typography: {
      families: home?.typography.fontFamilies.map((f) => ({ family: f.family, isGoogleFont: f.isGoogleFont, occurrences: f.occurrences })) ?? [],
      headingScale: home?.typography.headingHierarchy ?? [],
      paragraph: home?.typography.paragraph ?? null,
      variableFonts: home?.typography.variableFontsDetected ?? false,
    },
    colors: {
      ranked: home?.colors.ranked.slice(0, 15) ?? [],
      gradients: home?.colors.gradients ?? [],
    },
    layout: {
      gridContainers: home?.layout.gridContainers ?? 0,
      flexContainers: home?.layout.flexContainers ?? 0,
      containerMaxWidths: home?.layout.containerMaxWidths ?? [],
      stickyElements: home?.layout.stickyElements ?? 0,
      zIndexLayers: home?.layout.zIndexLayers ?? [],
    },
    spacing: {
      rhythm: home?.layout.spacingRhythm ?? [],
      scale: home?.cssTokens.spacingScale ?? [],
      radiusScale: home?.cssTokens.radiusScale ?? [],
      shadowScale: home?.cssTokens.shadowScale ?? [],
      customProperties: home?.cssTokens.customProperties ?? {},
    },
    components: pages.flatMap((p) => p.components.map((c) => ({ page: p.page.slug, type: c.type, count: c.count, confidence: c.confidence }))),
    buttons: home?.buttons.map((b) => ({
      text: b.text,
      background: b.background,
      color: b.color,
      borderRadius: b.borderRadius,
      boxShadow: b.boxShadow,
      hover: b.hover,
      focus: b.focus,
      transition: b.transition,
    })) ?? [],
    animations: {
      keyframes: home?.animations.cssKeyframeNames ?? [],
      transitions: home?.animations.transitionsObserved ?? [],
      scrollTriggeredHints: home?.animations.scrollTriggeredHints ?? [],
      confidence: home?.animations.confidence ?? "inferred",
    },
    interactionPatterns: {
      hoverStatesCaptured: (home?.buttons ?? []).filter((b) => b.hover).length,
      focusStatesCaptured: (home?.buttons ?? []).filter((b) => b.focus).length,
      note: "Hover/focus values are extracted via real Playwright hover()/focus() calls, not guessed.",
    },
    responsiveDesign: pages.map((p) => ({ page: p.page.slug, ...p.responsive })),
    implementationHints: {
      frameworksDetected: [...new Set(pages.flatMap((p) => p.libraries.frameworks))],
      cssFrameworksDetected: [...new Set(pages.flatMap((p) => p.libraries.cssFrameworks))],
      animationLibrariesDetected: [...new Set(pages.flatMap((p) => p.libraries.animationLibraries))],
      otherToolingDetected: [...new Set(pages.flatMap((p) => p.libraries.other))],
    },
    motionTimeline: home?.motionTimeline ?? null,
    visualHierarchy: home?.visualHierarchy ?? null,
    figmaTokens: home?.figmaTokens ?? null,
    visionAnalysis: home?.visionAnalysis ?? null,
    interactionMap: home?.interactionMap ?? [],
    sectionExplanations: home?.sectionExplanations ?? [],
    componentGuides: (home?.componentGuides ?? []).map((g) => ({ type: g.type, semanticDescription: g.semanticDescription, layoutLogic: g.layoutLogic, designTokensUsed: g.designTokensUsed })),
    designScores: home?.designScores ?? null,
    knownLimitations: [
      "Color role assignment (primary/secondary/accent/etc.) is inferred from usage frequency, not source design tokens.",
      "Animation timing/easing reflects computed CSS values at capture time; JS-driven animation logic not on window is not inspectable.",
      "Scroll-triggered behavior is inferred from markers (data-aos, class names, IntersectionObserver availability), not confirmed by execution tracing.",
      "Motion timeline steps are labeled 'extracted' (read from CSSOM keyframes/transitions) or 'observed' (measured by sampling computed style over a controlled scroll/load); nothing is presented as extracted unless it came directly from a browser API.",
      "Visual hierarchy, design scores, and 'premium/creativity' style judgments are heuristic composites of measurable signals, not a substitute for real user research.",
      "Vision AI analysis only runs if ANTHROPIC_API_KEY is configured; otherwise vision-analysis.json/.md explicitly record that it was skipped rather than fabricating an answer.",
      "This is a design-system extraction, not a source code recovery — no proprietary source is included.",
    ],
  };
}
