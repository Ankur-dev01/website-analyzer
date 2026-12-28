import { VisualHierarchyResult } from "../types.js";

export function renderVisualHierarchyMd(siteUrl: string, h: VisualHierarchyResult): string {
  const flow = h.readingOrder.map((r) => r.label).join("\n↓\n");

  return `# Visual Hierarchy — ${siteUrl}

## How The Eye Scans This Page (Inferred)

\`\`\`
${flow || "Not enough distinct elements were detected to build a reading-order flow."}
\`\`\`

**Why:** each element above was scored on rendered area, font size/weight, and vertical position (higher
on the page and larger/bolder scores higher). This mirrors the classic "size + contrast + position"
model of visual weight, not an eye-tracking study — treat it as a strong heuristic, not ground truth.

## Focal Points
- **Primary:** ${h.primaryFocalPoint?.target ?? "not detected"} — ${h.primaryFocalPoint?.reason ?? ""}
- **Secondary:** ${h.secondaryFocalPoint?.target ?? "not detected"} — ${h.secondaryFocalPoint?.reason ?? ""}

## Typography Hierarchy
${h.typographyHierarchyLevels} distinct type sizes were observed across the page, giving a
${h.typographyHierarchyLevels >= 6 ? "rich, multi-level" : "restrained, flat"} hierarchy.

## Whitespace & Balance
- Whitespace covers approximately **${Math.round(h.whitespaceRatio * 100)}%** of the page's rendered area.
- Left/right visual weight is **${h.balance}** (measured by comparing summed element area on each half of the viewport).
- Visual rhythm: ${h.visualRhythm}

## Reading Order Detail
${h.readingOrder.map((r, i) => `${i + 1}. ${r.label} (y≈${r.yPosition}px)`).join("\n") || "n/a"}
`;
}
