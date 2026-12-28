import { Page } from "playwright";
import { AccessibilityResult, AnimationsResult, LibrariesResult } from "../types.js";
import { contrastRatio, rgbToHex } from "../utils/misc.js";

export async function analyzeLibraries(page: Page): Promise<LibrariesResult> {
  return page.evaluate(() => {
    const w = window as any;
    const frameworks: string[] = [];
    const cssFrameworks: string[] = [];
    const animationLibraries: string[] = [];
    const other: string[] = [];

    // Bundlers often split vendor code into hashed chunk files referenced via
    // <script src> or <link rel=modulepreload>, so scan every resource URL
    // (not just executed <script> tags) for recognizable library names.
    const resourceUrls = [
      ...document.querySelectorAll("script[src]"),
      ...document.querySelectorAll('link[rel="modulepreload"], link[rel="preload"][as="script"]'),
    ].map((el) => (el as HTMLScriptElement).src || (el as HTMLLinkElement).href);
    const hasResource = (needle: string) => resourceUrls.some((u) => u.toLowerCase().includes(needle));

    if (w.React || document.querySelector("[data-reactroot], #__next") || hasResource("react")) frameworks.push("React");
    if (w.__NEXT_DATA__ || document.getElementById("__next")) frameworks.push("Next.js");
    if (w.Vue || document.querySelector("[data-v-app]")) frameworks.push("Vue");
    if (document.querySelector("[ng-version]")) frameworks.push("Angular");
    if (document.querySelector('meta[name="generator"][content*="Astro"]') || w.Astro) frameworks.push("Astro");
    if (document.querySelector("astro-island")) frameworks.push("Astro");
    if ([...document.querySelectorAll("script")].some((s) => s.src.includes("svelte") || s.textContent?.includes("svelte-")) || hasResource("svelte")) frameworks.push("Svelte");
    if (document.querySelector('meta[name="generator"][content*="WordPress"]')) other.push("WordPress");
    if (document.querySelector('meta[name="generator"][content*="Webflow"]') || w.Webflow) other.push("Webflow");
    if (document.querySelector('meta[name="generator"][content*="Framer"]') || document.querySelector("[data-framer-name]")) {
      other.push("Framer");
      animationLibraries.push("Framer Motion");
    }
    if (hasResource("vite") || hasResource("rolldown")) other.push(hasResource("rolldown") ? "Rolldown/Vite bundler" : "Vite bundler");

    const classBlob = document.body.className + " " + [...document.querySelectorAll("[class]")].slice(0, 200).map((e) => e.className).join(" ");
    if (/\btw-|tailwind/.test(classBlob) || [...document.styleSheets].some((s) => { try { return (s as CSSStyleSheet).href?.includes("tailwind"); } catch { return false; } }) || hasResource("tailwind")) {
      cssFrameworks.push("Tailwind CSS");
    }
    if (/\bcol-(xs|sm|md|lg)-|\bbtn-primary\b/.test(classBlob)) cssFrameworks.push("Bootstrap");

    if (w.gsap || w.TweenMax || hasResource("gsap")) animationLibraries.push("GSAP");
    if (w.anime || hasResource("anime")) animationLibraries.push("Anime.js");
    if (w.Swiper || document.querySelector(".swiper") || hasResource("swiper")) animationLibraries.push("Swiper");
    if (w.lottie || w.bodymovin || hasResource("lottie")) animationLibraries.push("Lottie");
    if (w.THREE || hasResource("three")) animationLibraries.push("Three.js");
    if (w.Lenis || hasResource("lenis")) animationLibraries.push("Lenis");
    if (document.querySelector('[data-scroll-container], [class*="locomotive-scroll"]') || hasResource("locomotive")) animationLibraries.push("Locomotive Scroll");
    if (document.querySelector(".aos-init, [data-aos]") || w.AOS || hasResource("aos")) animationLibraries.push("AOS");
    if (w.Motion || hasResource("motion-one") || hasResource("motion.dev")) animationLibraries.push("Motion One");
    if (hasResource("customcursor")) other.push("Custom cursor module (site-specific chunk)");
    if (hasResource("introanimation")) animationLibraries.push("Custom intro-animation module (site-specific chunk)");

    return {
      frameworks: [...new Set(frameworks)],
      cssFrameworks: [...new Set(cssFrameworks)],
      animationLibraries: [...new Set(animationLibraries)],
      other: [...new Set(other)],
    };
  });
}

export async function analyzeAnimations(page: Page): Promise<AnimationsResult> {
  const data = await page.evaluate(() => {
    const keyframeNames = new Set<string>();
    const transitions: Array<{ selector: string; property: string; duration: string; easing: string; delay: string }> = [];
    let transformsObserved = 0;

    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from((sheet as CSSStyleSheet).cssRules || [])) {
          if (rule instanceof CSSKeyframesRule) keyframeNames.add(rule.name);
        }
      } catch {
        // cross-origin stylesheet
      }
    }

    const sampled = [...document.querySelectorAll<HTMLElement>("body *")].slice(0, 400);
    const seen = new Set<string>();
    for (const el of sampled) {
      const s = getComputedStyle(el);
      if (s.transitionProperty && s.transitionProperty !== "all" && s.transitionDuration !== "0s") {
        const key = `${el.tagName}:${s.transitionProperty}`;
        if (!seen.has(key) && transitions.length < 25) {
          seen.add(key);
          transitions.push({
            selector: el.tagName.toLowerCase() + (el.className ? "." + String(el.className).split(" ")[0] : ""),
            property: s.transitionProperty,
            duration: s.transitionDuration,
            easing: s.transitionTimingFunction,
            delay: s.transitionDelay,
          });
        }
      }
      if (s.transform && s.transform !== "none") transformsObserved++;
    }

    const scrollHints: string[] = [];
    if (document.querySelector("[data-aos]")) scrollHints.push("data-aos attributes present (scroll-reveal pattern)");
    if ([...document.querySelectorAll("[class]")].some((e) => /reveal|fade-in|animate-on-scroll/i.test(e.className.toString()))) {
      scrollHints.push("class names suggest scroll-triggered reveal animations");
    }

    return {
      keyframeNames: [...keyframeNames],
      transitions,
      transformsObserved,
      scrollHints,
      intersectionObserverDetected: "IntersectionObserver" in window,
    };
  });

  return {
    cssKeyframeNames: data.keyframeNames,
    transitionsObserved: data.transitions,
    transformsObserved: data.transformsObserved,
    scrollTriggeredHints: data.scrollHints,
    intersectionObserverDetected: data.intersectionObserverDetected,
    confidence: "inferred",
  };
}

export async function analyzeAccessibility(page: Page): Promise<AccessibilityResult> {
  const raw = await page.evaluate(() => {
    const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => Number(h.tagName[1]));
    const issues: string[] = [];
    let prev = 0;
    for (const level of headings) {
      if (prev && level - prev > 1) issues.push(`Heading jumps from h${prev} to h${level}`);
      prev = level;
    }
    if (!headings.includes(1)) issues.push("No <h1> found on page");

    // alt="" is a deliberate, valid way to mark a decorative image — only a
    // genuinely absent attribute (null) is an accessibility issue.
    const imagesMissingAlt = [...document.querySelectorAll("img")].filter((i) => i.getAttribute("alt") === null).length;
    const inputsMissingLabel = [...document.querySelectorAll("input, select, textarea")].filter((el) => {
      const id = (el as HTMLInputElement).id;
      const hasLabel = id && document.querySelector(`label[for="${id}"]`);
      const hasAria = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");
      return !hasLabel && !hasAria && (el as HTMLInputElement).type !== "hidden";
    }).length;

    const landmarkSelectors = ["header", "nav", "main", "footer", "[role=banner]", "[role=navigation]", "[role=main]", "[role=contentinfo]"];
    const landmarks = landmarkSelectors.filter((sel) => document.querySelector(sel));

    const anyOutlineNone = [...document.querySelectorAll<HTMLElement>("a, button, input")].some((el) => getComputedStyle(el).outlineStyle === "none");

    // backgroundColor is only set on the element that actually declares it —
    // most text sits on a transparent background and inherits its ancestor's
    // color, so walk up until a non-transparent background is found instead
    // of guessing (guessing white produced bogus "white-on-white" failures
    // for light text that actually sits on a dark/colored ancestor).
    const resolveBackground = (el: HTMLElement): string => {
      let node: HTMLElement | null = el;
      while (node) {
        const bg = getComputedStyle(node).backgroundColor;
        if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return bg;
        node = node.parentElement;
      }
      return "rgb(255, 255, 255)";
    };

    const samplePairs: Array<{ fg: string; bg: string }> = [];
    const textEls = [...document.querySelectorAll<HTMLElement>("p, h1, h2, h3, a, button")].slice(0, 40);
    for (const el of textEls) {
      const s = getComputedStyle(el);
      samplePairs.push({ fg: s.color, bg: resolveBackground(el) });
    }

    return { issues, imagesMissingAlt, inputsMissingLabel, landmarks, anyOutlineNone, samplePairs };
  });

  const lowContrastPairs = raw.samplePairs
    .map((p) => {
      const fgHex = rgbToHex(p.fg);
      const bgHex = rgbToHex(p.bg);
      const ratio = contrastRatio(fgHex, bgHex);
      return ratio !== null ? { fg: fgHex, bg: bgHex, ratio: Math.round(ratio * 100) / 100 } : null;
    })
    .filter((p): p is { fg: string; bg: string; ratio: number } => p !== null && p.ratio < 4.5)
    .slice(0, 10);

  return {
    headingOrderIssues: raw.issues,
    imagesMissingAlt: raw.imagesMissingAlt,
    inputsMissingLabel: raw.inputsMissingLabel,
    landmarks: raw.landmarks,
    focusOutlineSuppressed: raw.anyOutlineNone,
    lowContrastPairs,
  };
}
