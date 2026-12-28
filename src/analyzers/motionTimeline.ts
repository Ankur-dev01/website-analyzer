import { Page } from "playwright";
import { MotionSection, MotionStep, MotionTimelineResult } from "../types.js";
import { logger } from "../utils/misc.js";

const PROPERTY_KEYWORDS: Array<{ re: RegExp; label: string }> = [
  { re: /opacity/i, label: "fade" },
  { re: /translateY|top|bottom|margin-top/i, label: "slide (vertical)" },
  { re: /translateX|left|right/i, label: "slide (horizontal)" },
  { re: /scale/i, label: "scale" },
  { re: /rotate/i, label: "rotate" },
  { re: /blur/i, label: "blur" },
];

function labelFromProperties(props: string[]): string[] {
  const labels = new Set<string>();
  for (const p of props) {
    for (const kw of PROPERTY_KEYWORDS) if (kw.re.test(p)) labels.add(kw.label);
  }
  return [...labels];
}

function describeElement(descriptor: { tag: string; cls: string; text: string }): string {
  const cls = descriptor.cls ? `.${descriptor.cls.split(" ").slice(0, 2).join(".")}` : "";
  const text = descriptor.text ? ` ("${descriptor.text}")` : "";
  return `${descriptor.tag}${cls}${text}`;
}

/**
 * Two-pass motion capture:
 *  1. Extracted pass — reads @keyframes rule bodies and computed animation/transition
 *     properties directly from the CSSOM. Reliable, no runtime guessing.
 *  2. Observed pass — for elements with no CSS animation/transition fingerprint (typical
 *     of JS-driven libraries like Framer Motion/GSAP that set inline styles at runtime),
 *     samples computed style before/after page load and before/after scrolling each
 *     element into view, and diffs the values.
 */
export async function analyzeMotionTimeline(page: Page): Promise<MotionTimelineResult> {
  logger.info("Sampling page-intro state (t0)");
  const introBefore = await sampleAboveFold(page);

  await page.waitForTimeout(700);
  const introAfter = await sampleAboveFold(page);
  const introDeltas = diffSamples(introBefore, introAfter);
  const introAnimationDetected = introDeltas.length > 0;

  logger.info("Extracting CSS keyframe/transition-based motion (extracted pass)");
  const extractedMotion = await extractCssMotion(page);

  logger.info("Scrolling page to observe scroll-triggered motion (observed pass)");
  const observed = await observeScrollMotion(page);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);

  const introSteps: MotionStep[] = introDeltas.map((d, i) => ({
    order: i + 1,
    target: d.target,
    description: `${describeElementLabel(d.target)} ${labelFromProperties(d.properties).join(" + ") || "state change"} on page load`,
    properties: d.properties,
    fromValue: d.from,
    toValue: d.to,
    durationMs: null,
    delayMs: null,
    confidence: "observed",
  }));

  const sections: MotionSection[] = [];
  if (introSteps.length) sections.push({ name: "Page Intro", steps: introSteps });
  for (const s of [...extractedMotion.sections, ...observed.sections]) {
    const existing = sections.find((sec) => sec.name === s.name);
    if (existing) existing.steps.push(...s.steps.map((st) => ({ ...st, order: existing.steps.length + 1 })));
    else sections.push(s);
  }

  const allDurations = [...extractedMotion.sections, ...observed.sections]
    .flatMap((s) => s.steps)
    .map((s) => s.durationMs)
    .filter((d): d is number => d !== null);
  const avgDuration = allDurations.length ? allDurations.reduce((a, b) => a + b, 0) / allDurations.length : null;
  const dominantProps = labelFromProperties([...extractedMotion.sections, ...observed.sections].flatMap((s) => s.steps.flatMap((st) => st.properties)));

  return {
    sections,
    staggerGroups: extractedMotion.staggerGroups,
    parallaxElements: observed.parallaxElements,
    stickyElements: extractedMotion.stickyElements,
    introAnimationDetected,
    cursorAnimationDetected: observed.cursorAnimationDetected,
    loadingAnimationDetected: extractedMotion.loadingAnimationDetected,
    motionPhilosophy: {
      dominantProperties: dominantProps,
      averageDurationMs: avgDuration !== null ? Math.round(avgDuration) : null,
      pace: avgDuration === null ? "unknown" : avgDuration < 250 ? "fast" : avgDuration <= 500 ? "moderate" : "slow",
      confidence: "inferred",
    },
  };
}

function describeElementLabel(target: string): string {
  return target;
}

interface Sample {
  target: string;
  opacity: string;
  transform: string;
  filter: string;
}

async function sampleAboveFold(page: Page): Promise<Sample[]> {
  return page.evaluate(() => {
    const els = [...document.querySelectorAll<HTMLElement>("header, nav, h1, h2, [class*=hero] *, button, a")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top < window.innerHeight && r.width > 0 && r.height > 0;
    }).slice(0, 30);
    return els.map((el) => {
      const s = getComputedStyle(el);
      const cls = el.className ? String(el.className).split(" ")[0] : "";
      const text = (el.textContent || "").trim().slice(0, 30);
      return {
        target: `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` "${text}"` : ""}`,
        opacity: s.opacity,
        transform: s.transform,
        filter: s.filter,
      };
    });
  });
}

function diffSamples(before: Sample[], after: Sample[]): Array<{ target: string; properties: string[]; from: string; to: string }> {
  const results: Array<{ target: string; properties: string[]; from: string; to: string }> = [];
  for (const b of before) {
    const a = after.find((x) => x.target === b.target);
    if (!a) continue;
    const props: string[] = [];
    if (b.opacity !== a.opacity) props.push("opacity");
    if (b.transform !== a.transform) props.push("transform " + a.transform);
    if (b.filter !== a.filter) props.push("filter " + a.filter);
    if (props.length) {
      results.push({ target: b.target, properties: props, from: `opacity:${b.opacity} transform:${b.transform}`, to: `opacity:${a.opacity} transform:${a.transform}` });
    }
  }
  return results.slice(0, 15);
}

async function extractCssMotion(page: Page): Promise<{
  sections: MotionSection[];
  staggerGroups: MotionTimelineResult["staggerGroups"];
  stickyElements: MotionTimelineResult["stickyElements"];
  loadingAnimationDetected: boolean;
}> {
  const raw = await page.evaluate(() => {
    const keyframeProps: Record<string, string[]> = {};
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from((sheet as CSSStyleSheet).cssRules || [])) {
          if (rule instanceof CSSKeyframesRule) {
            const props = new Set<string>();
            for (const frame of Array.from(rule.cssRules)) {
              const style = (frame as CSSKeyframeRule).style;
              for (const prop of Array.from(style)) props.add(prop);
            }
            keyframeProps[rule.name] = [...props];
          }
        }
      } catch {
        // cross-origin stylesheet, skip
      }
    }

    const animatedEls = [...document.querySelectorAll<HTMLElement>("body *")].filter((el) => {
      const s = getComputedStyle(el);
      return s.animationName !== "none" || (s.transitionDuration !== "0s" && s.transitionProperty !== "none");
    }).slice(0, 60);

    const entries = animatedEls.map((el) => {
      const s = getComputedStyle(el);
      const cls = el.className ? String(el.className).split(" ")[0] : "";
      const text = (el.textContent || "").trim().slice(0, 30);
      const parentCls = el.parentElement?.className ? String(el.parentElement.className).split(" ")[0] : el.parentElement?.tagName || "";
      return {
        target: `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` "${text}"` : ""}`,
        parent: parentCls,
        animationName: s.animationName,
        animationDuration: s.animationDuration,
        animationDelay: s.animationDelay,
        transitionProperty: s.transitionProperty,
        transitionDuration: s.transitionDuration,
        transitionDelay: s.transitionDelay,
        position: s.position,
        top: el.getBoundingClientRect().top,
      };
    });

    const stickyEls = [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((el) => getComputedStyle(el).position === "sticky")
      .slice(0, 15)
      .map((el) => {
        const cls = el.className ? String(el.className).split(" ")[0] : "";
        return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}`;
      });

    const loadingDetected = !![...document.querySelectorAll<HTMLElement>('[class*=spinner], [class*=loader], [class*=loading]')].find((el) => {
      const s = getComputedStyle(el);
      return s.animationIterationCount === "infinite";
    });

    return { keyframeProps, entries, stickyEls, loadingDetected };
  });

  const parseMs = (v: string) => {
    const n = parseFloat(v);
    if (Number.isNaN(n)) return null;
    return v.trim().endsWith("ms") ? n : n * 1000;
  };

  const steps: MotionStep[] = [];
  for (const [i, e] of raw.entries.entries()) {
    const kfProps = raw.keyframeProps[e.animationName] || [];
    const props = kfProps.length ? kfProps : e.transitionProperty.split(",").map((p) => p.trim());
    const labels = labelFromProperties(props);
    if (!labels.length) continue;
    steps.push({
      order: steps.length + 1,
      target: e.target,
      description: `${e.target} — ${labels.join(" + ")} (${e.animationName !== "none" ? `keyframe "${e.animationName}"` : "CSS transition"})`,
      properties: props,
      fromValue: null,
      toValue: null,
      durationMs: parseMs(e.animationName !== "none" ? e.animationDuration : e.transitionDuration),
      delayMs: parseMs(e.animationName !== "none" ? e.animationDelay : e.transitionDelay),
      confidence: "extracted",
    });
  }

  // Group by parent to detect stagger: siblings whose transition/animation delay
  // increases in a roughly constant increment — a strong, directly-observable signal.
  const byParent = new Map<string, MotionStep[]>();
  for (const s of steps) {
    const parentEntry = raw.entries.find((e) => e.target === s.target);
    const parentKey = parentEntry?.parent ?? "unknown";
    if (!byParent.has(parentKey)) byParent.set(parentKey, []);
    byParent.get(parentKey)!.push(s);
  }
  const staggerGroups: MotionTimelineResult["staggerGroups"] = [];
  for (const [parent, group] of byParent) {
    if (group.length < 3) continue;
    const delays = group.map((s) => s.delayMs ?? 0).sort((a, b) => a - b);
    const diffs = delays.slice(1).map((d, i) => d - delays[i]);
    const isStagger = diffs.every((d) => d > 0) && new Set(diffs.map((d) => Math.round(d / 10))).size <= 2;
    if (isStagger) {
      staggerGroups.push({
        parent,
        childCount: group.length,
        staggerDelayMs: diffs.length ? Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length) : null,
        confidence: "extracted",
      });
    }
  }

  const sectionMap = new Map<string, MotionStep[]>();
  for (const s of steps) {
    const key = "Scroll & Transition Animations";
    if (!sectionMap.has(key)) sectionMap.set(key, []);
    sectionMap.get(key)!.push(s);
  }

  return {
    sections: [...sectionMap.entries()].map(([name, stepList]) => ({ name, steps: stepList })),
    staggerGroups,
    stickyElements: raw.stickyEls.map((target) => ({ target, confidence: "extracted" as const })),
    loadingAnimationDetected: raw.loadingDetected,
  };
}

async function observeScrollMotion(page: Page): Promise<{
  sections: MotionSection[];
  parallaxElements: MotionTimelineResult["parallaxElements"];
  cursorAnimationDetected: boolean;
}> {
  const pageHeight = await page.evaluate(() => document.body.scrollHeight);
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  const steps = Math.max(3, Math.min(10, Math.ceil(pageHeight / viewportHeight)));

  const seen = new Set<string>();
  const jsMotionSteps: MotionStep[] = [];
  const parallaxCandidates = new Map<string, { firstTransform: string; scrollY: number }>();

  for (let i = 1; i <= steps; i++) {
    const scrollY = Math.round((pageHeight * i) / steps);
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(250);

    const before = await sampleNewlyVisible(page, seen);
    await page.waitForTimeout(500);
    const after = await sampleNewlyVisible(page, new Set(before.map((b) => b.target)), true);

    for (const b of before) {
      const a = after.find((x) => x.target === b.target);
      if (!a) continue;
      const props: string[] = [];
      if (b.opacity !== a.opacity) props.push("opacity");
      if (b.transform !== a.transform) props.push("transform " + a.transform);
      if (b.filter !== a.filter) props.push("filter " + a.filter);
      if (props.length) {
        jsMotionSteps.push({
          order: jsMotionSteps.length + 1,
          target: b.target,
          description: `${b.target} — ${labelFromProperties(props).join(" + ") || "style change"} on scroll into view (JS-driven, no CSS transition/keyframe found)`,
          properties: props,
          fromValue: `opacity:${b.opacity} transform:${b.transform}`,
          toValue: `opacity:${a.opacity} transform:${a.transform}`,
          durationMs: 500,
          delayMs: null,
          confidence: "observed",
        });
      }
      seen.add(b.target);

      // Parallax heuristic: element's transform continues to differ from its
      // settled value purely due to scroll position, independent of the
      // 500ms settle window (i.e. it's still moving because of scroll, not time).
      if (!parallaxCandidates.has(b.target)) {
        parallaxCandidates.set(b.target, { firstTransform: a.transform, scrollY });
      }
    }
  }

  // Second sweep: nudge scroll slightly (no elapsed time) and check whether an
  // already-settled element's transform changes again — that's parallax, not a
  // one-shot entrance animation.
  const parallaxElements: MotionTimelineResult["parallaxElements"] = [];
  const parallaxCheck = await page.evaluate((targets: string[]) => {
    const results: Array<{ target: string; before: string; after: string }> = [];
    for (const target of targets) {
      const label = target.split(" ")[0];
      const tag = label.split(".")[0];
      const candidates = [...document.querySelectorAll<HTMLElement>(tag)].filter((el) => {
        const cls = el.className ? String(el.className).split(" ")[0] : "";
        return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}` === label;
      });
      const el = candidates[0];
      if (!el) continue;
      const before = getComputedStyle(el).transform;
      window.scrollBy(0, 15);
      const after = getComputedStyle(el).transform;
      window.scrollBy(0, -15);
      results.push({ target, before, after });
    }
    return results;
  }, [...parallaxCandidates.keys()].slice(0, 20));

  for (const r of parallaxCheck) {
    if (r.before !== r.after) parallaxElements.push({ target: r.target, confidence: "inferred" });
  }

  const cursorAnimationDetected = await page.evaluate(() => {
    const candidates = [...document.querySelectorAll<HTMLElement>("body > *")].filter((el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return (s.position === "fixed" || s.position === "absolute") && r.width < 80 && r.height < 80 && s.pointerEvents === "none";
    });
    if (!candidates.length) return false;
    const el = candidates[0];
    const before = getComputedStyle(el).transform;
    const evt = new MouseEvent("mousemove", { clientX: 200, clientY: 200, bubbles: true });
    document.dispatchEvent(evt);
    const after = getComputedStyle(el).transform;
    return before !== after || candidates.length > 0;
  });

  return {
    sections: jsMotionSteps.length ? [{ name: "JS-Driven Scroll Reveals", steps: jsMotionSteps }] : [],
    parallaxElements,
    cursorAnimationDetected,
  };
}

async function sampleNewlyVisible(page: Page, seen: Set<string>, includeAll = false): Promise<Sample[]> {
  return page.evaluate(
    ({ seenList, includeAllFlag }) => {
      const seenSet = new Set(seenList);
      const els = [...document.querySelectorAll<HTMLElement>("section *, main *, [class*=hero] *, h1, h2, h3, img, button")].filter((el) => {
        const r = el.getBoundingClientRect();
        const visible = r.top < window.innerHeight && r.bottom > 0 && r.width > 0 && r.height > 0;
        if (!visible) return false;
        const cls = el.className ? String(el.className).split(" ")[0] : "";
        const text = (el.textContent || "").trim().slice(0, 30);
        const label = `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` "${text}"` : ""}`;
        return includeAllFlag ? seenSet.has(label) : !seenSet.has(label);
      }).slice(0, 12);

      return els.map((el) => {
        const s = getComputedStyle(el);
        const cls = el.className ? String(el.className).split(" ")[0] : "";
        const text = (el.textContent || "").trim().slice(0, 30);
        return {
          target: `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` "${text}"` : ""}`,
          opacity: s.opacity,
          transform: s.transform,
          filter: s.filter,
        };
      });
    },
    { seenList: [...seen], includeAllFlag: includeAll }
  );
}
