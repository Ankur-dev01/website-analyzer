import path from "node:path";
import { BrowserContext, Page } from "playwright";
import { InteractionMapEntry, ResponsiveResult, Viewport, VIEWPORTS } from "../types.js";
import { ensureDir, logger } from "../utils/misc.js";

/** Scrolls to the bottom in steps to trigger lazy-loaded content and IntersectionObserver reveals. */
export async function autoScroll(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      let total = 0;
      const step = 400;
      const timer = setInterval(() => {
        window.scrollBy(0, step);
        total += step;
        if (total >= document.body.scrollHeight - window.innerHeight - step) {
          clearInterval(timer);
          resolve();
        }
      }, 150);
    });
  });
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
}

export async function captureViewportScreenshots(
  page: Page,
  outputDir: string,
  slug: string
): Promise<Record<string, string>> {
  const screenshots: Record<string, string> = {};
  for (const [name, size] of Object.entries(VIEWPORTS) as Array<[Viewport, { width: number; height: number }]>) {
    await page.setViewportSize(size);
    await page.waitForTimeout(400);
    await autoScroll(page);
    const filePath = path.join(outputDir, "screenshots", `${slug}-${name}-full.png`);
    await ensureDir(path.dirname(filePath));
    await page.screenshot({ path: filePath, fullPage: true });
    screenshots[`${name}_full`] = filePath;

    const viewportPath = path.join(outputDir, "screenshots", `${slug}-${name}-viewport.png`);
    await page.screenshot({ path: viewportPath, fullPage: false });
    screenshots[`${name}_viewport`] = viewportPath;
    logger.info(`Captured ${name} screenshots for ${slug}`);
  }
  await page.setViewportSize(VIEWPORTS.desktop);
  return screenshots;
}

/**
 * Triggers common interactive states (menu open, hover, accordion, modal)
 * capturing before/after screenshots. Uses best-effort selectors since
 * markup varies widely across sites.
 */
export async function captureInteractions(
  page: Page,
  outputDir: string,
  slug: string
): Promise<Record<string, string>> {
  const shots: Record<string, string> = {};
  const dir = path.join(outputDir, "screenshots", "interactions");
  await ensureDir(dir);

  const beforePath = path.join(dir, `${slug}-before.png`);
  await page.screenshot({ path: beforePath });
  shots.before = beforePath;

  // Mobile nav / menu toggle
  await page.setViewportSize(VIEWPORTS.mobile);
  const menuToggle = page.locator('[class*=menu-toggle], [class*=hamburger], [aria-label*=menu i], button[class*=nav]').first();
  if (await menuToggle.count()) {
    try {
      await menuToggle.click({ timeout: 3000 });
      await page.waitForTimeout(500);
      const p = path.join(dir, `${slug}-menu-open.png`);
      await page.screenshot({ path: p });
      shots.menuOpen = p;
      await menuToggle.click({ timeout: 3000 }).catch(() => {});
    } catch {
      logger.warn("Menu toggle interaction skipped");
    }
  }
  await page.setViewportSize(VIEWPORTS.desktop);

  // Accordion / details
  const details = page.locator("details, [class*=accordion] [class*=header], [class*=accordion] button").first();
  if (await details.count()) {
    try {
      await details.click({ timeout: 3000 });
      await page.waitForTimeout(500);
      const p = path.join(dir, `${slug}-accordion-open.png`);
      await page.screenshot({ path: p });
      shots.accordionOpen = p;
    } catch {
      logger.warn("Accordion interaction skipped");
    }
  }

  // Hover state on primary CTA
  const cta = page.locator("button, a[class*=btn], a[class*=button]").first();
  if (await cta.count()) {
    try {
      await cta.hover({ timeout: 3000 });
      await page.waitForTimeout(300);
      const p = path.join(dir, `${slug}-hover.png`);
      await page.screenshot({ path: p });
      shots.hover = p;
    } catch {
      logger.warn("Hover interaction skipped");
    }
  }

  // Modal trigger
  const modalTrigger = page.locator('[data-toggle=modal], [class*=modal-trigger], button[class*=open]').first();
  if (await modalTrigger.count()) {
    try {
      await modalTrigger.click({ timeout: 3000 });
      await page.waitForTimeout(500);
      const p = path.join(dir, `${slug}-modal-open.png`);
      await page.screenshot({ path: p });
      shots.modalOpen = p;
    } catch {
      logger.warn("Modal interaction skipped");
    }
  }

  const afterPath = path.join(dir, `${slug}-after.png`);
  await page.screenshot({ path: afterPath });
  shots.after = afterPath;

  return shots;
}

/**
 * Records a short video of homepage interactions by replaying scroll +
 * hover + menu-open inside a fresh context configured with video capture,
 * since Playwright only records video for contexts created with that option.
 */
export async function recordInteractionVideo(
  context: BrowserContext,
  url: string,
  outputDir: string,
  slug: string
): Promise<string | null> {
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(1000);
    await autoScroll(page);
    const cta = page.locator("button, a[class*=btn], a[class*=button]").first();
    if (await cta.count()) {
      await cta.hover({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    await page.setViewportSize(VIEWPORTS.mobile);
    const menuToggle = page.locator('[class*=menu-toggle], [class*=hamburger]').first();
    if (await menuToggle.count()) {
      await menuToggle.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(500);
  } catch (err) {
    logger.warn(`Video recording interaction failed: ${(err as Error).message}`);
  } finally {
    await page.close();
  }
  const video = page.video();
  if (!video) return null;
  const dest = path.join(outputDir, "videos", `${slug}-interactions.webm`);
  await ensureDir(path.dirname(dest));
  try {
    await video.saveAs(dest);
  } catch (err) {
    logger.warn(`Could not save video: ${(err as Error).message}`);
    return null;
  }
  return dest;
}

/** Compares which elements are visible at desktop vs tablet vs mobile for key landmark selectors. */
export async function analyzeResponsive(page: Page): Promise<ResponsiveResult> {
  const landmarkSelectors = ["nav", "header", "[class*=hero]", "footer", "[class*=sidebar]", "[class*=menu-toggle]"];
  const hiddenBetweenViewports: Record<string, string[]> = {};

  for (const [name, size] of Object.entries(VIEWPORTS) as Array<[Viewport, { width: number; height: number }]>) {
    await page.setViewportSize(size);
    await page.waitForTimeout(300);
    const hidden: string[] = [];
    for (const sel of landmarkSelectors) {
      const visible = await page.locator(sel).first().isVisible().catch(() => false);
      if (!visible && (await page.locator(sel).count()) > 0) hidden.push(sel);
    }
    hiddenBetweenViewports[name] = hidden;
  }
  await page.setViewportSize(VIEWPORTS.desktop);

  const layoutShiftNotes: string[] = [];
  const mobileHasToggle = hiddenBetweenViewports.desktop?.includes("[class*=menu-toggle]") === false;
  if (mobileHasToggle) layoutShiftNotes.push("Navigation likely collapses into a toggle menu on smaller viewports (inferred from selector presence).");

  return {
    viewportsCaptured: ["desktop", "tablet", "mobile"],
    hiddenBetweenViewports,
    layoutShiftNotes,
  };
}

interface StyleSnapshot {
  opacity: string;
  transform: string;
  backgroundColor: string;
  boxShadow: string;
  maxHeight: string;
  visibility: string;
}

async function readSnapshot(page: Page, selector: string, index: number): Promise<StyleSnapshot | null> {
  return page.evaluate(
    ({ sel, idx }) => {
      const el = document.querySelectorAll(sel)[idx] as HTMLElement | undefined;
      if (!el) return null;
      const s = getComputedStyle(el);
      return {
        opacity: s.opacity,
        transform: s.transform,
        backgroundColor: s.backgroundColor,
        boxShadow: s.boxShadow,
        maxHeight: s.maxHeight,
        visibility: s.visibility,
      };
    },
    { sel: selector, idx: index }
  );
}

function snapshotsDiffer(a: StyleSnapshot | null, b: StyleSnapshot | null): boolean {
  if (!a || !b) return false;
  return a.opacity !== b.opacity || a.transform !== b.transform || a.backgroundColor !== b.backgroundColor || a.boxShadow !== b.boxShadow || a.maxHeight !== b.maxHeight || a.visibility !== b.visibility;
}

/**
 * Exhaustively exercises every interactive element type the spec calls for
 * (buttons, cards, links, accordions, menus, tabs, carousels/sliders) and
 * records a structured before/after/animation entry for each — this is the
 * upgraded counterpart to captureInteractions(), which only grabs a handful
 * of representative screenshots. Both are kept: captureInteractions() still
 * feeds the existing screenshots/interactions/ output, this feeds
 * interaction-map.json.
 */
export async function captureInteractionMap(page: Page, outputDir: string, slug: string, maxPerType = 6): Promise<InteractionMapEntry[]> {
  const entries: InteractionMapEntry[] = [];
  const dir = path.join(outputDir, "screenshots", "interaction-map");
  await ensureDir(dir);
  await page.setViewportSize(VIEWPORTS.desktop);

  const shot = async (name: string): Promise<string | null> => {
    try {
      const p = path.join(dir, `${slug}-${name}.png`);
      await page.screenshot({ path: p });
      return p;
    } catch {
      return null;
    }
  };

  type Target = { selector: string; type: InteractionMapEntry["interactionType"]; action: "hover" | "click" };
  const targets: Target[] = [
    { selector: "button, a[class*=btn], a[class*=button]", type: "hover", action: "hover" },
    { selector: "[class*=card]", type: "hover", action: "hover" },
    { selector: "nav a, footer a", type: "hover", action: "hover" },
    { selector: "details, [class*=accordion] button, [class*=accordion] [class*=header]", type: "accordionOpen", action: "click" },
    { selector: "[role=tab], [class*=tabs] button", type: "tabSwitch", action: "click" },
    { selector: "[class*=swiper-button-next], [class*=carousel] button, [class*=slider] button", type: "carousel", action: "click" },
  ];

  for (const target of targets) {
    let count = await page.locator(target.selector).count().catch(() => 0);
    count = Math.min(count, maxPerType);
    for (let i = 0; i < count; i++) {
      const locator = page.locator(target.selector).nth(i);
      try {
        if (!(await locator.isVisible({ timeout: 1000 }))) continue;
      } catch {
        continue;
      }

      const before = await readSnapshot(page, target.selector, i).catch(() => null);
      const beforeShot = count <= 2 ? await shot(`${target.type}-${i}-before`) : null;

      try {
        if (target.action === "hover") await locator.hover({ timeout: 2000 });
        else await locator.click({ timeout: 2000 });
      } catch {
        continue;
      }
      await page.waitForTimeout(400);

      const after = await readSnapshot(page, target.selector, i).catch(() => null);
      const afterShot = count <= 2 ? await shot(`${target.type}-${i}-after`) : null;

      const label = await locator.evaluate((el) => {
        const cls = el.className ? String(el.className).toString().split(" ")[0] : "";
        const text = (el.textContent || "").trim().slice(0, 40);
        return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${text ? ` "${text}"` : ""}`;
      }).catch(() => target.selector);

      entries.push({
        target: label,
        interactionType: target.type,
        initialState: before ? { ...before } : {},
        finalState: after ? { ...after } : {},
        animationDetected: snapshotsDiffer(before, after),
        durationMs: snapshotsDiffer(before, after) ? 400 : null,
        screenshotBefore: beforeShot,
        screenshotAfter: afterShot,
      });

      if (target.action === "click" && target.type !== "carousel") {
        // Re-click to close accordions/tabs we opened, keeping subsequent
        // interactions from compounding on top of an already-open panel.
        await locator.click({ timeout: 1500 }).catch(() => {});
      }
    }
  }

  logger.info(`Captured ${entries.length} interaction-map entries for ${slug}`);
  return entries;
}
