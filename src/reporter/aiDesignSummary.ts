import {
  AccessibilityResult,
  AiDesignScores,
  AnimationsResult,
  ColorsResult,
  ComponentMatch,
  LibrariesResult,
  MotionTimelineResult,
  ResponsiveResult,
  TypographyResult,
  VisionAnalysisResult,
  VisualHierarchyResult,
} from "../types.js";

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * Every score here is a heuristic composite of directly-observed signals
 * (font/color count, a11y issue count, animation presence, etc). They are
 * NOT a substitute for real user research or a professional design critique
 * — they're offered as a structured, defensible starting point and are
 * always labeled "inferred".
 */
export function calculateDesignScores(
  typography: TypographyResult,
  colors: ColorsResult,
  animations: AnimationsResult,
  accessibility: AccessibilityResult,
  libraries: LibrariesResult,
  motion: MotionTimelineResult,
  vision: VisionAnalysisResult
): AiDesignScores {
  const a11yPenalty = accessibility.headingOrderIssues.length * 8 + accessibility.imagesMissingAlt * 2 + accessibility.inputsMissingLabel * 5 + (accessibility.focusOutlineSuppressed ? 10 : 0) + accessibility.lowContrastPairs.length * 3;
  const accessibilityScore = clamp(100 - a11yPenalty);

  const fontCount = typography.fontFamilies.filter((f) => f.occurrences > 3).length;
  const colorCount = colors.ranked.length;
  const consistencyScore = clamp(100 - Math.max(0, fontCount - 2) * 12 - Math.max(0, colorCount - 15) * 2);

  const modernSignals = [libraries.frameworks.length > 0, libraries.animationLibraries.length > 0, typography.variableFontsDetected, animations.cssKeyframeNames.length > 0, motion.stickyElements.length > 0].filter(Boolean).length;
  const modernityScore = clamp(40 + modernSignals * 12);

  const premiumScore = vision.available && typeof vision.premiumScore === "number"
    ? clamp(vision.premiumScore)
    : clamp(50 + (motion.motionPhilosophy.pace === "slow" ? 15 : motion.motionPhilosophy.pace === "moderate" ? 8 : 0) + (colorCount < 12 ? 10 : 0) + (fontCount <= 2 ? 10 : -5));

  const creativitySignals = [animations.cssKeyframeNames.length > 1, motion.parallaxElements.length > 0, motion.staggerGroups.length > 0, fontCount >= 2, colors.gradients.length > 0].filter(Boolean).length;
  const creativityScore = clamp(35 + creativitySignals * 13);

  const overallDesign = clamp((modernityScore + premiumScore + creativityScore + consistencyScore) / 4);
  const overallUx = clamp((accessibilityScore + consistencyScore + (motion.motionPhilosophy.pace !== "fast" ? 80 : 60)) / 3);

  return {
    modernity: modernityScore,
    premium: premiumScore,
    creativity: creativityScore,
    consistency: consistencyScore,
    accessibility: accessibilityScore,
    overallDesign,
    overallUx,
    confidence: "inferred",
  };
}

export function renderAiDesignSummaryMd(
  siteUrl: string,
  scores: AiDesignScores,
  typography: TypographyResult,
  colors: ColorsResult,
  components: ComponentMatch[],
  libraries: LibrariesResult,
  motion: MotionTimelineResult,
  visualHierarchy: VisualHierarchyResult,
  responsive: ResponsiveResult,
  vision: VisionAnalysisResult
): string {
  const fontLead = typography.fontFamilies[0]?.family?.split(",")[0]?.replace(/["']/g, "") ?? "an unidentified typeface";
  const accent = colors.roles.accent ?? colors.roles.primary ?? "a single accent color";
  const componentList = components.map((c) => c.type).join(", ") || "no confidently-detected components";

  return `# AI Design Summary — ${siteUrl}

*Written the way a senior product designer would walk a teammate through this site — in plain language,
grounded in what was actually measured. Anything not directly observable from the browser is marked
Inferred.*

## Overall Personality
${vision.available && vision.rawSummary ? vision.rawSummary : `A ${motion.motionPhilosophy.pace === "slow" ? "calm, unhurried" : motion.motionPhilosophy.pace === "fast" ? "energetic, high-tempo" : "measured"} site built around ${fontLead} and a ${accent} accent, with ${componentList} as its main structural building blocks. (Inferred — no Vision AI pass was available; see vision-analysis.md.)`}

## Brand Feeling
${vision.available ? `Style tags: ${(vision.styleTags ?? []).join(", ") || "none returned"}. Evoked emotions: ${(vision.emotions ?? []).join(", ") || "none returned"}.` : "Not assessed — Vision AI analysis was skipped (no API key configured). Brand feeling here is inferred only from color/typography/motion data, not a holistic visual read."}

## Visual Identity
Dominant accent **${accent}** against a **${colors.roles.background ?? "neutral"}** background, with **${colors.roles.surface ?? "n/a"}** used for elevated surfaces. ${colors.ranked.length} distinct colors were observed in total — ${colors.ranked.length <= 12 ? "a tight, disciplined palette" : "a broad palette, which can dilute brand recognition if unintentional"}.

## Typography Language
Primary typeface: **${fontLead}**. ${typography.fontFamilies.length > 1 ? `Paired with ${typography.fontFamilies.length - 1} additional famil${typography.fontFamilies.length - 1 === 1 ? "y" : "ies"} for contrast/display use.` : "A single typeface is used throughout, favoring consistency over typographic contrast."} ${visualHierarchy.typographyHierarchyLevels} distinct type sizes were observed, giving a ${visualHierarchy.typographyHierarchyLevels >= 6 ? "rich" : "restrained"} hierarchy.

## Color Psychology (Inferred)
${accent} reads as the brand's emotional signature — used sparingly against a neutral base, it draws the eye directly to calls-to-action rather than competing with content.

## Motion Language
${motion.motionPhilosophy.dominantProperties.length ? `Primarily ${motion.motionPhilosophy.dominantProperties.join(" + ")}` : "No dominant animation pattern was detected"}, at a ${motion.motionPhilosophy.pace} pace${motion.motionPhilosophy.averageDurationMs ? ` (~${motion.motionPhilosophy.averageDurationMs}ms average)` : ""}. ${motion.staggerGroups.length ? `Stagger sequencing detected in ${motion.staggerGroups.length} group(s), a hallmark of intentional, polished motion design.` : "No stagger sequencing detected."} See motion-timeline.json and motion-summary.md for the full sequence.

## Spacing Philosophy
Whitespace covers roughly ${Math.round(visualHierarchy.whitespaceRatio * 100)}% of the page's rendered area, suggesting a ${visualHierarchy.whitespaceRatio > 0.55 ? "spacious, premium-leaning" : "dense, information-forward"} layout philosophy.

## Component Philosophy
Detected structural components: ${componentList}. See sections-explained.md for a per-section breakdown and component-guides.md for rebuild guidance.

## Responsive Strategy
Captured at desktop/tablet/mobile; see responsive.json for exactly which landmarks change visibility per breakpoint. ${responsive.layoutShiftNotes.join(" ") || "No major layout-shift signals were flagged."}

## Interaction Philosophy
See interaction-map.json for a full inventory of hover/click/accordion/tab/carousel interactions captured live, each with before/after computed-style diffs.

## Accessibility Maturity
Heuristic accessibility score: **${scores.accessibility}/100**. Full detail in accessibility.json.

## Estimated Frontend Complexity (Inferred)
${libraries.frameworks.length || libraries.animationLibraries.length ? `Medium-to-high — detected ${[...libraries.frameworks, ...libraries.animationLibraries].join(", ")}, implying a componentized, JS-driven build.` : "Low-to-medium — no JS framework fingerprint detected."}

## Estimated Design Maturity / Engineering Effort (Inferred)
A site with this level of ${motion.sections.length > 1 ? "motion choreography" : "structural consistency"} and a ${colors.ranked.length <= 12 ? "disciplined" : "loose"} token system likely represents ${scores.overallDesign > 70 ? "multiple design iterations by an experienced team" : "a solid first-pass implementation with room to mature"}.

## Strengths
${scores.consistency > 70 ? "- Consistent color/type usage across the page.\n" : ""}${scores.accessibility > 80 ? "- Strong accessibility fundamentals.\n" : ""}${motion.motionPhilosophy.pace !== "unknown" ? "- Deliberate, legible motion language.\n" : ""}${!scores.consistency && !scores.accessibility ? "- n/a\n" : ""}

## Weaknesses
${scores.accessibility < 70 ? "- Accessibility gaps found — see accessibility.json and DESIGN_AUDIT.md.\n" : ""}${scores.consistency < 60 ? "- Palette/type usage is broader than a typical token-driven system — worth auditing for unintentional drift.\n" : ""}${scores.accessibility >= 70 && scores.consistency >= 60 ? "- No major weaknesses surfaced by the automated checks performed.\n" : ""}

## Most Unique Aspects
${motion.parallaxElements.length ? "- Parallax scroll effects.\n" : ""}${motion.cursorAnimationDetected ? "- Custom cursor interaction.\n" : ""}${libraries.animationLibraries.length ? `- Use of ${libraries.animationLibraries.join(", ")}.\n` : "- No standout third-party motion tooling detected.\n"}

## Closest Design Inspirations (Inferred)
${vision.available && vision.similarBrands?.length ? vision.similarBrands.join(", ") : "Not assessed — requires Vision AI (see vision-analysis.md)."}

## Estimated Target Audience / Business Positioning (Inferred)
${componentList.includes("pricing") ? "Self-serve or small-team B2B buyers, given the presence of a pricing section." : "Likely a consideration-stage marketing site rather than a self-serve product (no pricing section detected)."}

## Scores (Inferred, heuristic composite — see aiDesignSummary.ts for methodology)
| Metric | Score /100 |
|---|---|
| Modernity | ${scores.modernity} |
| Premium | ${scores.premium} |
| Creativity | ${scores.creativity} |
| Consistency | ${scores.consistency} |
| Accessibility | ${scores.accessibility} |
| Overall Design | ${scores.overallDesign} |
| Overall UX | ${scores.overallUx} |
`;
}
