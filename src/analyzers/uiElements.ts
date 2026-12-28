import { Page } from "playwright";
import { AssetsResult, ButtonResult, ComponentMatch, FormFieldResult } from "../types.js";
import { logger } from "../utils/misc.js";

const COMPONENT_DETECTORS: Array<{ type: string; selectors: string[] }> = [
  { type: "navbar", selectors: ["nav", "header nav", "[role=navigation]", "[class*=navbar]", "[class*=nav-]"] },
  { type: "hero", selectors: ["[class*=hero]", "header + section:first-of-type", "section:first-of-type"] },
  { type: "cards", selectors: ["[class*=card]", "[class*=grid] > *", "article"] },
  { type: "pricing", selectors: ["[class*=pricing]", "[class*=plan]"] },
  { type: "testimonials", selectors: ["[class*=testimonial]", "blockquote", "[class*=review]"] },
  { type: "cta", selectors: ["[class*=cta]", "[class*=call-to-action]"] },
  { type: "faq", selectors: ["[class*=faq]", "[class*=accordion]", "details"] },
  { type: "footer", selectors: ["footer"] },
  { type: "forms", selectors: ["form"] },
  { type: "tabs", selectors: ["[role=tablist]", "[class*=tabs]"] },
  { type: "drawer", selectors: ["[class*=drawer]", "[class*=sidebar][class*=mobile]", "[class*=offcanvas]"] },
  { type: "modal", selectors: ["[role=dialog]", "[aria-modal=true]", "[class*=modal]"] },
  { type: "carousel", selectors: ["[class*=swiper]", "[class*=carousel]", "[class*=slider]"] },
  { type: "gallery", selectors: ["[class*=gallery]", "[class*=masonry]"] },
  { type: "timeline", selectors: ["[class*=timeline]"] },
  { type: "cookieBanner", selectors: ["[class*=cookie]", "[id*=cookie]", "[class*=consent]"] },
];

export async function analyzeComponents(page: Page): Promise<ComponentMatch[]> {
  const matches: ComponentMatch[] = [];
  for (const detector of COMPONENT_DETECTORS) {
    let count = 0;
    const foundSelectors: string[] = [];
    for (const sel of detector.selectors) {
      try {
        const c = await page.locator(sel).count();
        if (c > 0) {
          count += c;
          foundSelectors.push(sel);
        }
      } catch {
        // invalid selector on this DOM, skip
      }
    }
    if (count > 0) {
      matches.push({ type: detector.type, count, selectors: foundSelectors, confidence: "inferred" });
    }
  }
  return matches;
}

export async function analyzeButtons(page: Page, maxButtons = 15): Promise<ButtonResult[]> {
  const handles = await page.locator("button, a[class*=btn], a[class*=button], [role=button], input[type=submit]").all();
  const results: ButtonResult[] = [];

  for (const handle of handles.slice(0, maxButtons)) {
    try {
      const isVisible = await handle.isVisible();
      if (!isVisible) continue;

      const base = await handle.evaluate((el) => {
        const s = getComputedStyle(el as HTMLElement);
        return {
          text: (el.textContent || "").trim().slice(0, 60),
          padding: s.padding,
          margin: s.margin,
          borderRadius: s.borderRadius,
          boxShadow: s.boxShadow,
          background: s.backgroundColor,
          border: s.border,
          color: s.color,
          fontSize: s.fontSize,
          fontWeight: s.fontWeight,
          cursor: s.cursor,
          transition: s.transition,
        };
      });

      let hover: Record<string, string> | null = null;
      try {
        await handle.hover({ timeout: 3000 });
        hover = await handle.evaluate((el) => {
          const s = getComputedStyle(el as HTMLElement);
          return { background: s.backgroundColor, color: s.color, boxShadow: s.boxShadow, transform: s.transform };
        });
      } catch {
        // element may not be hoverable (off-screen, overlapped)
      }

      let focus: Record<string, string> | null = null;
      try {
        await handle.focus({ timeout: 3000 });
        focus = await handle.evaluate((el) => {
          const s = getComputedStyle(el as HTMLElement);
          return { outline: s.outline, boxShadow: s.boxShadow, border: s.border };
        });
      } catch {
        // not focusable
      }

      results.push({
        ...base,
        selector: await handle.evaluate((el) => (el as HTMLElement).tagName.toLowerCase() + (el.className ? "." + String(el.className).split(" ").join(".") : "")),
        hover,
        focus,
        active: null,
      });
    } catch (err) {
      logger.warn(`Button extraction skipped one element: ${(err as Error).message}`);
    }
  }
  return results;
}

export async function analyzeForms(page: Page): Promise<FormFieldResult[]> {
  return page.evaluate(() => {
    const fields = [...document.querySelectorAll("input, select, textarea")] as HTMLElement[];
    return fields.map((el) => {
      const input = el as HTMLInputElement;
      const id = input.id;
      const label = id ? document.querySelector(`label[for="${id}"]`)?.textContent?.trim() ?? null : (el.closest("label")?.textContent?.trim() ?? null);
      return {
        type: input.type || el.tagName.toLowerCase(),
        name: input.name || id || "",
        label,
        placeholder: input.placeholder || null,
        required: input.required || el.getAttribute("aria-required") === "true",
        hasVisibleValidation: el.getAttribute("aria-invalid") !== null || !!el.closest("[class*=error]"),
      };
    });
  });
}

export async function analyzeAssets(page: Page): Promise<AssetsResult> {
  return page.evaluate(() => {
    const images = [...document.querySelectorAll("img")].map((img) => ({
      src: (img as HTMLImageElement).currentSrc || img.getAttribute("src") || "",
      alt: img.getAttribute("alt") || "",
      width: (img as HTMLImageElement).naturalWidth,
      height: (img as HTMLImageElement).naturalHeight,
      lazy: img.getAttribute("loading") === "lazy",
    }));
    const svgInlineCount = document.querySelectorAll("svg").length;
    const videos = [...document.querySelectorAll("video")].map((v) => ({
      src: (v as HTMLVideoElement).currentSrc || v.getAttribute("src") || "",
      poster: v.getAttribute("poster"),
    }));
    let backgroundImages = 0;
    document.querySelectorAll<HTMLElement>("body *").forEach((el) => {
      const bg = getComputedStyle(el).backgroundImage;
      if (bg && bg !== "none" && bg.includes("url(")) backgroundImages++;
    });
    const iconFonts = [...new Set([...document.querySelectorAll('[class*="icon-"], [class*="fa-"], [class*="material-icons"]')].map((el) => el.className.toString()))].slice(0, 20);

    return { images, svgInlineCount, videos, backgroundImages, iconFonts };
  });
}
