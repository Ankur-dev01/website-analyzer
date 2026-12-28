import { CssTokensResult, FigmaTokensResult, LayoutResult, TypographyResult } from "../types.js";

function parsePx(value: string): number | null {
  const m = value.match(/(-?[\d.]+)px/);
  return m ? Math.round(parseFloat(m[1])) : null;
}

/** Snaps a raw pixel value to the nearest standard 4px/8px design-scale step. */
function snapToScale(n: number): number {
  if (n <= 0) return 0;
  const step = n < 32 ? 4 : 8;
  return Math.round(n / step) * step;
}

/**
 * Derives a clean Figma-style token scale from raw computed-style samples.
 * Real design systems use a small set of discrete steps; this collapses the
 * noisy observed values onto the nearest conventional step and dedupes.
 */
export function buildFigmaTokens(cssTokens: CssTokensResult, layout: LayoutResult, typography: TypographyResult): FigmaTokensResult {
  const spacingValues = cssTokens.spacingScale.map(parsePx).filter((n): n is number => n !== null && n > 0).map(snapToScale);
  const radiusValues = cssTokens.radiusScale.map(parsePx).filter((n): n is number => n !== null && n >= 0);
  const fontValues = typography.headingHierarchy
    .map((h) => parsePx(h.fontSize))
    .concat(typography.fontFamilies.flatMap((f) => f.sizes.map(parsePx)))
    .filter((n): n is number => n !== null && n > 0);

  const spacingScale = [...new Set(spacingValues)].sort((a, b) => a - b).slice(0, 10);
  const radiusScale = [...new Set(radiusValues)].sort((a, b) => a - b).slice(0, 8);
  const fontScale = [...new Set(fontValues)].sort((a, b) => a - b).slice(0, 10);
  const elevationScale = cssTokens.shadowScale.map((_, i) => i + 1);

  return {
    spacingScale,
    radiusScale,
    shadowScale: cssTokens.shadowScale,
    elevationScale,
    fontScale,
    containerWidths: layout.containerMaxWidths,
    breakpoints: [390, 768, 1024, 1440],
    columns: layout.gridContainers > 0 ? 12 : null,
    confidence: "inferred",
  };
}
