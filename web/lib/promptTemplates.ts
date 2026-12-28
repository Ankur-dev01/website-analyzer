export type PromptFramework = "React" | "Next.js" | "Vue" | "HTML" | "Tailwind" | "Flutter" | "Svelte";
export type PromptGoal = "Inspired" | "Premium" | "Luxury" | "Minimal" | "Corporate" | "Startup";

interface PromptInputs {
  siteUrl: string;
  framework: PromptFramework;
  goal: PromptGoal;
  llmContext: any;
}

export function buildPrompt({ siteUrl, framework, goal, llmContext }: PromptInputs): string {
  const c = llmContext ?? {};
  const colors = c.designLanguage?.colorRoles ?? {};
  const fonts = (c.typography?.families ?? []).slice(0, 3).map((f: any) => f.family).join(", ");
  const spacing = (c.spacing?.scale ?? []).slice(0, 8).join(", ");
  const components = [...new Set((c.components ?? []).map((x: any) => x.type))].join(", ");
  const motion = c.motionTimeline?.motionPhilosophy;
  const scores = c.designScores ?? {};

  const goalGuidance: Record<PromptGoal, string> = {
    Inspired: "Stay close to the source's structure and token values — this is a faithful, inspired-by rebuild.",
    Premium: "Push spacing, type scale, and motion timing slightly more generous/slow than the source to read as more premium.",
    Luxury: "Increase whitespace further, reduce color count to a near-monochrome palette plus one accent, use a serif or high-contrast display face for headlines.",
    Minimal: "Strip to essential components only, flatten shadows/gradients, keep motion to simple opacity/translate fades under 200ms.",
    Corporate: "Favor a conservative, high-contrast palette, grid-based layout, and restrained/no motion.",
    Startup: "Favor a bold single accent color, confident large type, and energetic (fast, springy) motion.",
  };

  return `# AI Rebuild Prompt — ${siteUrl}

You are building a ${framework} implementation of a website design system, inspired by ${siteUrl}.
Design goal: **${goal}**. ${goalGuidance[goal]}

Do not copy this site's copy, logo, or proprietary imagery — implement your own content within this system.

## Design Language
- Primary/accent color: ${colors.primary ?? colors.accent ?? "n/a"}
- Background: ${colors.background ?? "n/a"} · Surface: ${colors.surface ?? "n/a"} · Text: ${colors.text ?? "n/a"}
- Typography: ${fonts || "n/a"}
- Spacing scale: ${spacing || "n/a"}

## Components To Implement
${components || "navbar, hero, footer (minimum viable set)"}

## Motion
${motion ? `Pace: ${motion.pace}. Dominant properties: ${(motion.dominantProperties ?? []).join(", ") || "n/a"}. Average duration: ${motion.averageDurationMs ?? "n/a"}ms.` : "No motion data available — keep transitions subtle (150-300ms ease-out) by default."}

## Design Quality Targets (heuristic scores from the source site, for calibration only)
Modernity ${scores.modernity ?? "n/a"} · Premium ${scores.premium ?? "n/a"} · Creativity ${scores.creativity ?? "n/a"} · Consistency ${scores.consistency ?? "n/a"} · Accessibility ${scores.accessibility ?? "n/a"}

## Implementation Requirements
- Framework: ${framework}
- Use semantic HTML and meet WCAG AA contrast (4.5:1) for body text.
- Implement responsive behavior at mobile/tablet/desktop breakpoints.
- Match the motion philosophy above — don't add animation the source doesn't have, and don't skip animation it does have.

## Known Limitations Of This Brief
Color roles, spacing scale, and design scores above are derived from computed styles and heuristic
analysis of the live site, not from original design files — treat exact values as close approximations,
not ground truth.
`;
}
