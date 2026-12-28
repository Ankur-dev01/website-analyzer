import { MotionTimelineResult } from "../types.js";

export function renderMotionSummaryMd(siteUrl: string, motion: MotionTimelineResult): string {
  const paceDescription: Record<string, string> = {
    slow: "subtle, premium, and unhurried",
    moderate: "balanced — noticeable but not showy",
    fast: "energetic and snappy",
    unknown: "not clearly established from the samples captured",
  };

  const sectionBlocks = motion.sections
    .map((s) => {
      const steps = s.steps
        .map(
          (step) =>
            `Step ${step.order}\n${step.description}${step.durationMs !== null ? `\nDuration: ${step.durationMs}ms` : ""}${step.delayMs ? `\nDelay: ${step.delayMs}ms` : ""}\nConfidence: ${step.confidence}`
        )
        .join("\n↓\n\n");
      return `### ${s.name}\n\n${steps || "No steps captured."}`;
    })
    .join("\n\n");

  return `# Motion Summary — ${siteUrl}

## Animation Philosophy
The motion language is **${paceDescription[motion.motionPhilosophy.pace]}**. Dominant properties: **${motion.motionPhilosophy.dominantProperties.join(", ") || "none detected"}**.
${motion.motionPhilosophy.averageDurationMs ? `Interaction/entrance animations average **${motion.motionPhilosophy.averageDurationMs}ms**.` : ""}
${motion.staggerGroups.length ? `Stagger sequencing is used in ${motion.staggerGroups.length} group(s) — a deliberate, choreographed reveal pattern rather than everything appearing at once.` : "No stagger sequencing was detected — elements appear to animate independently rather than as a choreographed group."}
${motion.parallaxElements.length ? `Parallax movement was observed on ${motion.parallaxElements.length} element(s) (Inferred from scroll-position-correlated transform changes).` : "No parallax scrolling was detected."}
${motion.stickyElements.length ? `Sticky positioning is used on ${motion.stickyElements.length} element(s), keeping key content pinned during scroll.` : "No sticky-positioned elements were detected."}
${motion.introAnimationDetected ? "A page-intro animation plays before any user interaction (Observed — style differs between page-load and 700ms later)." : "No page-intro animation was detected."}
${motion.cursorAnimationDetected ? "A custom cursor element was detected (Observed via a fixed/absolute, pointer-events:none element that responds to mousemove)." : "No custom cursor was detected."}
${motion.loadingAnimationDetected ? "A loading/spinner animation with infinite iteration was detected." : "No loading animation was detected."}

## Timeline

${sectionBlocks || "No animated sections were captured."}

## Reading Notes
- **Extracted** steps come directly from CSSOM \`@keyframes\`/transition rules — high confidence.
- **Observed** steps come from sampling computed style before/after a scroll or load event — the toolkit
  measured a real change but the underlying implementation (library, exact easing curve) may not be
  fully known.
- Nothing in this report is **Inferred** at the step level; only the overall "philosophy" language above
  synthesizes those steps into a subjective read.
`;
}
