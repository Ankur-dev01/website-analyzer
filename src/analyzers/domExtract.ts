import { Page } from "playwright";
import { ColorsResult, CssTokensResult, LayoutResult, TypographyResult } from "../types.js";
import { rgbToHex } from "../utils/misc.js";

/**
 * Runs a single in-page evaluation pass that walks every element once and
 * gathers raw typography/color/layout/token samples. Keeping this to one
 * DOM walk avoids repeated getComputedStyle() passes on large pages.
 */
interface RawSample {
  fontFamilies: Record<string, { count: number; sizes: string[]; weights: string[] }>;
  colorCounts: Record<string, { raw: string; count: number; usedAs: string[]; countsByRole: Record<string, number> }>;
  gradients: string[];
  opacities: number[];
  headingSamples: Array<{
    tag: string;
    fontSize: string;
    fontWeight: string;
    lineHeight: string;
    letterSpacing: string;
    textTransform: string;
    fontFamily: string;
    sampleText: string;
  }>;
  paragraphSample: { fontSize: string; lineHeight: string; letterSpacing: string; marginBottom: string; fontFamily: string } | null;
  googleFonts: string[];
  customFontFaces: string[];
  variableFontDetected: boolean;
  gridCount: number;
  flexCount: number;
  containerWidths: string[];
  stickyCount: number;
  fixedCount: number;
  zIndexes: number[];
  margins: Record<string, number>;
  paddings: Record<string, number>;
  alignment: Record<string, number>;
  customProperties: Record<string, string>;
  radii: Record<string, number>;
  shadows: Record<string, number>;
}

export async function extractRaw(page: Page): Promise<RawSample> {
  return page.evaluate(() => {
    const elements = [...document.querySelectorAll<HTMLElement>("body *")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });

    const fontFamilies: Record<string, { count: number; sizes: Set<string>; weights: Set<string> }> = {};
    const colorCounts: Record<string, { raw: string; count: number; usedAs: Set<string>; countsByRole: Record<string, number> }> = {};
    const gradients = new Set<string>();
    const opacities: number[] = [];
    const headingSamples: any[] = [];
    let paragraphSample: any = null;
    const gFonts = new Set<string>();
    let gridCount = 0;
    let flexCount = 0;
    const containerWidths = new Set<string>();
    let stickyCount = 0;
    let fixedCount = 0;
    const zIndexes = new Set<number>();
    const margins: Record<string, number> = {};
    const paddings: Record<string, number> = {};
    const alignment: Record<string, number> = {};
    const radii: Record<string, number> = {};
    const shadows: Record<string, number> = {};

    // Google Fonts detection via <link>
    document.querySelectorAll('link[href*="fonts.googleapis.com"]').forEach((l) => {
      const href = (l as HTMLLinkElement).href;
      const m = href.match(/family=([^&:]+)/);
      if (m) m[1].split("|").forEach((f) => gFonts.add(decodeURIComponent(f.replace(/\+/g, " "))));
    });

    const bump = (obj: Record<string, number>, key: string) => {
      if (!key || key === "0px" || key === "normal") return;
      obj[key] = (obj[key] || 0) + 1;
    };

    for (const el of elements) {
      const style = getComputedStyle(el);

      const ff = style.fontFamily;
      if (!fontFamilies[ff]) fontFamilies[ff] = { count: 0, sizes: new Set(), weights: new Set() };
      fontFamilies[ff].count++;
      fontFamilies[ff].sizes.add(style.fontSize);
      fontFamilies[ff].weights.add(style.fontWeight);

      if (style.fontVariationSettings && style.fontVariationSettings !== "normal") {
        (window as any).__variableFontDetected = true;
      }

      for (const [prop, label] of [
        [style.color, "text"],
        [style.backgroundColor, "background"],
        [style.borderTopColor, "border"],
      ] as const) {
        if (!prop || prop === "rgba(0, 0, 0, 0)" || prop === "transparent") continue;
        if (!colorCounts[prop]) colorCounts[prop] = { raw: prop, count: 0, usedAs: new Set(), countsByRole: {} };
        // Weight background-color hits by rendered area so a handful of large
        // section backgrounds outrank hundreds of small text-color elements —
        // a plain occurrence count would under-rank the visually dominant color.
        const weight = label === "background" ? Math.max(1, Math.round((el.clientWidth * el.clientHeight) / 5000)) : 1;
        colorCounts[prop].count += weight;
        colorCounts[prop].usedAs.add(label);
        colorCounts[prop].countsByRole[label] = (colorCounts[prop].countsByRole[label] || 0) + weight;
      }

      if (style.backgroundImage && style.backgroundImage.includes("gradient")) {
        gradients.add(style.backgroundImage);
      }
      const op = parseFloat(style.opacity);
      if (!isNaN(op) && op < 1) opacities.push(op);

      if (/^H[1-6]$/.test(el.tagName) && headingSamples.length < 60) {
        headingSamples.push({
          tag: el.tagName.toLowerCase(),
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          lineHeight: style.lineHeight,
          letterSpacing: style.letterSpacing,
          textTransform: style.textTransform,
          fontFamily: style.fontFamily,
          sampleText: (el.textContent || "").trim().slice(0, 80),
        });
      }

      if (el.tagName === "P" && !paragraphSample && (el.textContent || "").trim().length > 20) {
        paragraphSample = {
          fontSize: style.fontSize,
          lineHeight: style.lineHeight,
          letterSpacing: style.letterSpacing,
          marginBottom: style.marginBottom,
          fontFamily: style.fontFamily,
        };
      }

      if (style.display === "grid" || style.display === "inline-grid") gridCount++;
      if (style.display === "flex" || style.display === "inline-flex") flexCount++;
      if ((style.maxWidth && style.maxWidth !== "none") && el.clientWidth > 400) {
        containerWidths.add(style.maxWidth);
      }
      if (style.position === "sticky") stickyCount++;
      if (style.position === "fixed") fixedCount++;
      const z = parseInt(style.zIndex, 10);
      if (!isNaN(z) && z !== 0) zIndexes.add(z);

      bump(margins, style.marginTop);
      bump(margins, style.marginBottom);
      bump(paddings, style.paddingTop);
      bump(paddings, style.paddingLeft);
      bump(radii, style.borderRadius);
      if (style.boxShadow && style.boxShadow !== "none") bump(shadows, style.boxShadow);

      if (style.display === "flex") {
        const key = `justify:${style.justifyContent}|align:${style.alignItems}`;
        alignment[key] = (alignment[key] || 0) + 1;
      }
    }

    const customProperties: Record<string, string> = {};
    const rootStyle = getComputedStyle(document.documentElement);
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from((sheet as CSSStyleSheet).cssRules || [])) {
          if (rule instanceof CSSStyleRule && (rule.selectorText === ":root" || rule.selectorText === "html")) {
            for (const prop of Array.from(rule.style)) {
              if (prop.startsWith("--")) {
                customProperties[prop] = rootStyle.getPropertyValue(prop).trim();
              }
            }
          }
        }
      } catch {
        // cross-origin stylesheet, skip
      }
    }

    const customFontFaces: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from((sheet as CSSStyleSheet).cssRules || [])) {
          if (rule instanceof CSSFontFaceRule) {
            const family = rule.style.getPropertyValue("font-family").replace(/["']/g, "");
            if (family) customFontFaces.push(family);
          }
        }
      } catch {
        // cross-origin, skip
      }
    }

    return {
      fontFamilies: Object.fromEntries(
        Object.entries(fontFamilies).map(([k, v]) => [k, { count: v.count, sizes: [...v.sizes], weights: [...v.weights] }])
      ),
      colorCounts: Object.fromEntries(
        Object.entries(colorCounts).map(([k, v]) => [k, { raw: v.raw, count: v.count, usedAs: [...v.usedAs], countsByRole: v.countsByRole }])
      ),
      gradients: [...gradients],
      opacities,
      headingSamples,
      paragraphSample,
      googleFonts: [...gFonts],
      customFontFaces,
      variableFontDetected: !!(window as any).__variableFontDetected,
      gridCount,
      flexCount,
      containerWidths: [...containerWidths],
      stickyCount,
      fixedCount,
      zIndexes: [...zIndexes],
      margins,
      paddings,
      alignment,
      customProperties,
      radii,
      shadows,
    };
  }) as unknown as Promise<RawSample>;
}

export function analyzeTypography(raw: RawSample): TypographyResult {
  const fontFamilies = Object.entries(raw.fontFamilies as any)
    .map(([family, data]: [string, any]) => ({
      family,
      occurrences: data.count,
      sizes: data.sizes,
      weights: data.weights,
      isGoogleFont: raw.googleFonts.some((g) => family.toLowerCase().includes(g.toLowerCase())),
      isVariableFont: raw.variableFontDetected,
    }))
    .sort((a, b) => b.occurrences - a.occurrences);

  return {
    fontFamilies,
    headingHierarchy: raw.headingSamples,
    paragraph: raw.paragraphSample,
    googleFontsDetected: raw.googleFonts,
    customFontFacesDetected: [...new Set(raw.customFontFaces)],
    variableFontsDetected: raw.variableFontDetected,
  };
}

/** Rough HSL saturation for a #rrggbb hex, used to separate brand accents from neutral grays. */
function saturation(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length < 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return 0;
  const d = max - min;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}

export function analyzeColors(raw: RawSample): ColorsResult {
  const entries = Object.values(raw.colorCounts as any) as Array<{ raw: string; count: number; usedAs: string[]; countsByRole: Record<string, number> }>;
  const ranked = entries
    .map((e) => ({ hex: rgbToHex(e.raw), raw: e.raw, occurrences: e.count, usedAs: e.usedAs }))
    .sort((a, b) => b.occurrences - a.occurrences)
    .slice(0, 30);

  // Rank each role by its OWN weighted count, not the combined cross-role
  // total — otherwise a color that's rarely used as text but heavily weighted
  // as a background (or vice versa) would dominate the wrong role's ranking.
  const byOwnRole = (role: string) =>
    entries
      .filter((e) => (e.countsByRole[role] || 0) > 0)
      .sort((a, b) => (b.countsByRole[role] || 0) - (a.countsByRole[role] || 0))
      .map((e) => ({ hex: rgbToHex(e.raw), occurrences: e.countsByRole[role] }));

  const textColors = byOwnRole("text");
  const bgColors = byOwnRole("background");
  const borderColors = byOwnRole("border");

  // Brand/accent colors are usually saturated and comparatively rare vs. the
  // dominant neutral background, so pick the most-saturated color among the
  // top-ranked entries rather than just the next-most-frequent one.
  const bySaturation = [...ranked].sort((a, b) => saturation(b.hex) - saturation(a.hex));
  const accentCandidate = bySaturation.find((c) => saturation(c.hex) > 0.25) ?? null;

  return {
    ranked,
    roles: {
      primary: accentCandidate?.hex ?? bgColors[1]?.hex ?? bgColors[0]?.hex ?? null,
      secondary: bgColors[1]?.hex ?? null,
      accent: accentCandidate?.hex ?? null,
      background: bgColors[0]?.hex ?? null,
      surface: bgColors[1]?.hex ?? bgColors[0]?.hex ?? null,
      border: borderColors[0]?.hex ?? null,
      text: textColors[0]?.hex ?? null,
    },
    rolesConfidence: "inferred",
    gradients: raw.gradients,
    opacityValuesObserved: [...new Set(raw.opacities)].sort((a, b) => a - b),
  };
}

export function analyzeLayout(raw: RawSample): LayoutResult {
  const topN = (obj: Record<string, number>, n: number) =>
    Object.entries(obj)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k]) => k);

  return {
    gridContainers: raw.gridCount,
    flexContainers: raw.flexCount,
    containerMaxWidths: raw.containerWidths,
    breakpointsObserved: [],
    stickyElements: raw.stickyCount,
    fixedElements: raw.fixedCount,
    zIndexLayers: raw.zIndexes.sort((a, b) => a - b),
    spacingRhythm: topN({ ...raw.margins, ...raw.paddings }, 10),
    alignmentPatterns: raw.alignment,
  };
}

export function analyzeCssTokens(raw: RawSample): CssTokensResult {
  const topN = (obj: Record<string, number>, n: number) =>
    Object.entries(obj)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k]) => k);

  return {
    customProperties: raw.customProperties,
    spacingScale: topN({ ...raw.margins, ...raw.paddings }, 12),
    radiusScale: topN(raw.radii, 8),
    shadowScale: topN(raw.shadows, 8),
  };
}
