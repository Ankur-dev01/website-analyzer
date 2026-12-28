import { Page } from "playwright";
import { VisualHierarchyResult } from "../types.js";

/**
 * Approximates how a human eye scans the page using observable signals only:
 * element area, font size/weight, vertical position, and contrast against its
 * background. This is a documented heuristic (Gutenberg/F-pattern-inspired
 * "visual weight" scoring), not an eye-tracking study — always inferred.
 */
export async function analyzeVisualHierarchy(page: Page): Promise<VisualHierarchyResult> {
  const raw = await page.evaluate(() => {
    const candidates = [...document.querySelectorAll<HTMLElement>("h1, h2, h3, img, button, a[class*=btn], [class*=hero] *, p")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 20 && r.height > 10 && r.top < document.body.scrollHeight;
    });

    const viewportWidth = document.documentElement.clientWidth;
    let leftArea = 0;
    let rightArea = 0;
    for (const el of candidates) {
      const r = el.getBoundingClientRect();
      const center = r.left + r.width / 2;
      if (center < viewportWidth / 2) leftArea += r.width * r.height;
      else rightArea += r.width * r.height;
    }
    const balanceRatio = leftArea === 0 && rightArea === 0 ? 1 : Math.min(leftArea, rightArea) / Math.max(leftArea, rightArea, 1);

    const scored = candidates.slice(0, 200).map((el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      const area = r.width * r.height;
      const fontSize = parseFloat(s.fontSize) || 0;
      const fontWeight = parseFloat(s.fontWeight) || 400;
      const cls = el.className ? String(el.className).split(" ")[0] : "";
      const text = (el.textContent || "").trim().slice(0, 40);
      const label = `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` "${text}"` : ""}`;
      // Visual weight: bigger area + bigger font + bolder weight + higher up the page = more prominent.
      const positionScore = Math.max(0, 1 - r.top / document.body.scrollHeight);
      const weight = area * 0.4 + fontSize * 20 * 0.3 + fontWeight * 0.5 + positionScore * 5000;
      return { label, top: r.top + window.scrollY, area, fontSize, fontWeight, weight };
    });

    const totalArea = document.body.scrollHeight * window.innerWidth;
    let coveredArea = 0;
    for (const el of candidates) {
      const r = el.getBoundingClientRect();
      coveredArea += r.width * r.height;
    }

    return { scored, whitespaceRatio: Math.max(0, Math.min(1, 1 - coveredArea / totalArea)), balanceRatio };
  });

  const ranked = [...raw.scored].sort((a, b) => b.weight - a.weight);
  const primary = ranked[0] ?? null;
  const secondary = ranked.find((r) => r.label !== primary?.label && Math.abs(r.top - (primary?.top ?? 0)) > 50) ?? ranked[1] ?? null;

  const readingOrder = [...raw.scored]
    .sort((a, b) => a.top - b.top)
    .filter((r, i, arr) => i === 0 || r.top - arr[i - 1].top > 40)
    .slice(0, 12)
    .map((r) => ({ target: r.label, label: r.label, yPosition: Math.round(r.top) }));

  const fontSizes = new Set(raw.scored.map((r) => Math.round(r.fontSize)));

  return {
    primaryFocalPoint: primary ? { target: primary.label, reason: "Largest combined score of on-screen area, font size/weight, and proximity to the top of the page." } : null,
    secondaryFocalPoint: secondary ? { target: secondary.label, reason: "Second-highest visual weight, positioned far enough from the primary focal point to act as a distinct anchor." } : null,
    readingOrder,
    typographyHierarchyLevels: fontSizes.size,
    whitespaceRatio: Math.round(raw.whitespaceRatio * 100) / 100,
    balance: raw.balanceRatio > 0.75 ? "symmetric" : "asymmetric",
    visualRhythm:
      readingOrder.length > 1
        ? `Vertical spacing between successive focal elements averages ${Math.round(
            readingOrder.slice(1).reduce((sum, r, i) => sum + (r.yPosition - readingOrder[i].yPosition), 0) / Math.max(1, readingOrder.length - 1)
          )}px, suggesting a ${readingOrder.length > 8 ? "dense, content-heavy" : "spacious, breathing"} rhythm.`
        : "Not enough distinct sections to establish a rhythm.",
    confidence: "inferred",
  };
}
