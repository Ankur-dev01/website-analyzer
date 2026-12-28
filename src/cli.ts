import path from "node:path";
import { chromium } from "playwright";
import { parseConfig } from "./config.js";
import { crawlSite } from "./crawler/crawler.js";
import { analyzeColors, analyzeCssTokens, analyzeLayout, analyzeTypography, extractRaw } from "./analyzers/domExtract.js";
import { analyzeAssets, analyzeButtons, analyzeComponents, analyzeForms } from "./analyzers/uiElements.js";
import { analyzeAccessibility, analyzeAnimations, analyzeLibraries } from "./analyzers/techAndMotion.js";
import { analyzeMotionTimeline } from "./analyzers/motionTimeline.js";
import { analyzeVisualHierarchy } from "./analyzers/visualHierarchy.js";
import { buildFigmaTokens } from "./analyzers/figmaTokens.js";
import { analyzeVisionAI } from "./analyzers/visionAI.js";
import {
  analyzeResponsive,
  autoScroll,
  captureInteractionMap,
  captureInteractions,
  captureViewportScreenshots,
  recordInteractionVideo,
} from "./recorder/recorder.js";
import { writeAllJsonReports } from "./reporter/jsonWriter.js";
import { generateAiRebuildPrompt, generateDesignAudit } from "./reporter/textReports.js";
import { buildLlmContext } from "./reporter/llmContext.js";
import { buildHtmlDashboard } from "./reporter/htmlDashboard.js";
import { buildSectionExplanations, renderSectionsExplainedMd } from "./reporter/sectionExplainer.js";
import { buildComponentGuides, renderComponentGuidesMd } from "./reporter/componentGuides.js";
import { calculateDesignScores, renderAiDesignSummaryMd } from "./reporter/aiDesignSummary.js";
import { renderMotionSummaryMd } from "./reporter/motionSummary.js";
import { renderVisualHierarchyMd } from "./reporter/visualHierarchyMd.js";
import { renderVisionAnalysisMd } from "./reporter/visionMd.js";
import { PageAnalysis, VIEWPORTS } from "./types.js";
import { ensureDir, logger, withRetry, writeJson, writeText } from "./utils/misc.js";

async function analyzePage(
  page: import("playwright").Page,
  url: string,
  outputDir: string,
  slug: string,
  recordVideo: boolean,
  visionEnabled: boolean,
  context: import("playwright").BrowserContext
): Promise<Omit<PageAnalysis, "page">> {
  // --- Browser -> DOM -> CSS ---
  await page.setViewportSize(VIEWPORTS.desktop);
  await page.goto(url, { waitUntil: "load", timeout: 45000 });
  await page.waitForTimeout(1500);
  await autoScroll(page);

  logger.info(`Analyzing typography/colors/layout/tokens for ${slug}`);
  const raw = await extractRaw(page);
  const typography = analyzeTypography(raw);
  const colors = analyzeColors(raw);
  const layout = analyzeLayout(raw);
  const cssTokens = analyzeCssTokens(raw);

  logger.info(`Detecting components/buttons/forms/assets for ${slug}`);
  const components = await analyzeComponents(page);
  const buttons = await analyzeButtons(page);
  const forms = await analyzeForms(page);
  const assets = await analyzeAssets(page);

  logger.info(`Detecting libraries/animations/accessibility for ${slug}`);
  const libraries = await analyzeLibraries(page);
  const animations = await analyzeAnimations(page);
  const accessibility = await analyzeAccessibility(page);

  // --- Screenshots ---
  logger.info(`Capturing screenshots for ${slug}`);
  const screenshots = await captureViewportScreenshots(page, outputDir, slug);
  const interactionShots = await captureInteractions(page, outputDir, slug);
  Object.assign(screenshots, interactionShots);

  // --- Interaction Recording ---
  logger.info(`Recording full interaction map for ${slug}`);
  const interactionMap = await captureInteractionMap(page, outputDir, slug);

  logger.info(`Analyzing responsive behavior for ${slug}`);
  const responsive = await analyzeResponsive(page);

  if (recordVideo) {
    logger.info(`Recording interaction video for ${slug}`);
    const videoPath = await recordInteractionVideo(context, url, outputDir, slug);
    if (videoPath) screenshots.interactionVideo = videoPath;
  }

  // --- Motion Analysis ---
  logger.info(`Analyzing motion timeline for ${slug}`);
  const motionTimeline = await analyzeMotionTimeline(page);

  // --- Vision Analysis (optional) ---
  logger.info(visionEnabled ? `Running Vision AI analysis for ${slug}` : `Skipping Vision AI analysis for ${slug} (no API key configured)`);
  const visionAnalysis = await analyzeVisionAI(screenshots.desktop_full, visionEnabled);

  // --- Design Intelligence ---
  logger.info(`Building visual hierarchy + design tokens + component guides for ${slug}`);
  const visualHierarchy = await analyzeVisualHierarchy(page);
  const figmaTokens = buildFigmaTokens(cssTokens, layout, typography);
  const sectionExplanations = buildSectionExplanations(components, colors, typography, layout, buttons);
  const componentGuides = buildComponentGuides(components, colors, cssTokens, typography, buttons);

  // --- AI Summary ---
  const designScores = calculateDesignScores(typography, colors, animations, accessibility, libraries, motionTimeline, visionAnalysis);

  return {
    typography,
    colors,
    layout,
    cssTokens,
    components,
    buttons,
    forms,
    assets,
    libraries,
    animations,
    accessibility,
    responsive,
    screenshots,
    motionTimeline,
    visualHierarchy,
    figmaTokens,
    visionAnalysis,
    interactionMap,
    sectionExplanations,
    componentGuides,
    designScores,
  };
}

async function main() {
  const config = parseConfig(process.argv.slice(2));
  await ensureDir(config.outputDir);

  logger.step(`Launching browser (headless=${config.headless})`);
  const browser = await chromium.launch({ headless: config.headless });
  const context = await browser.newContext({
    viewport: VIEWPORTS.desktop,
    recordVideo: config.recordVideo ? { dir: path.join(config.outputDir, "videos", "_raw"), size: { width: 1280, height: 720 } } : undefined,
  });
  const page = await context.newPage();

  try {
    logger.step(`Crawling ${config.url}`);
    const crawledPages = await withRetry(() => crawlSite(page, config.url, config.maxPages, config.maxDepth), config.retries, "crawl");
    logger.info(`Discovered ${crawledPages.length} page(s)`);

    const analyses: PageAnalysis[] = [];
    for (const crawled of crawledPages) {
      logger.step(`Analyzing ${crawled.url}`);
      try {
        const result = await withRetry(
          () => analyzePage(page, crawled.url, config.outputDir, crawled.slug, config.recordVideo, config.visionEnabled, context),
          config.retries,
          `analyze ${crawled.slug}`
        );
        analyses.push({ page: crawled, ...result });
      } catch (err) {
        logger.error(`Giving up on ${crawled.url}: ${(err as Error).message}`);
      }
    }

    if (analyses.length === 0) {
      throw new Error("No pages were successfully analyzed.");
    }

    // Root convenience artifacts referenced by the spec (homepage-level snapshot)
    const home = analyses[0];
    logger.step("Writing root-level artifacts");
    if (home.screenshots.desktop_full) {
      const fs = await import("node:fs/promises");
      await fs.copyFile(home.screenshots.desktop_full, path.join(config.outputDir, "homepage.png"));
      await fs.copyFile(home.screenshots.desktop_full, path.join(config.outputDir, "desktop.png"));
    }
    if (home.screenshots.tablet_full) {
      const fs = await import("node:fs/promises");
      await fs.copyFile(home.screenshots.tablet_full, path.join(config.outputDir, "tablet.png"));
    }
    if (home.screenshots.mobile_full) {
      const fs = await import("node:fs/promises");
      await fs.copyFile(home.screenshots.mobile_full, path.join(config.outputDir, "mobile.png"));
    }
    await writeText(path.join(config.outputDir, "page.html"), await page.content());

    logger.step("Writing structured JSON reports");
    await writeAllJsonReports(config.outputDir, config.url, analyses);
    await writeJson(path.join(config.outputDir, "llm_context.json"), buildLlmContext(config.url, analyses));

    logger.step("Writing markdown design-intelligence reports");
    await writeText(path.join(config.outputDir, "AI_REBUILD_PROMPT.md"), generateAiRebuildPrompt(config.url, analyses));
    await writeText(path.join(config.outputDir, "DESIGN_AUDIT.md"), generateDesignAudit(config.url, analyses));
    await writeText(path.join(config.outputDir, "motion-summary.md"), renderMotionSummaryMd(config.url, home.motionTimeline));
    await writeText(path.join(config.outputDir, "VISUAL_HIERARCHY.md"), renderVisualHierarchyMd(config.url, home.visualHierarchy));
    await writeText(path.join(config.outputDir, "sections-explained.md"), renderSectionsExplainedMd(config.url, home.sectionExplanations));
    await writeText(path.join(config.outputDir, "component-guides.md"), renderComponentGuidesMd(config.url, home.componentGuides));
    await writeText(path.join(config.outputDir, "vision-analysis.md"), renderVisionAnalysisMd(config.url, home.visionAnalysis));
    await writeText(
      path.join(config.outputDir, "AI_DESIGN_SUMMARY.md"),
      renderAiDesignSummaryMd(config.url, home.designScores, home.typography, home.colors, home.components, home.libraries, home.motionTimeline, home.visualHierarchy, home.responsive, home.visionAnalysis)
    );

    logger.step("Building HTML dashboard");
    await writeText(path.join(config.outputDir, "report.html"), buildHtmlDashboard(config.url, analyses, config.outputDir));

    logger.step("Done");
    logger.info(`Analyzed ${analyses.length} page(s). Output written to: ${path.resolve(config.outputDir)}`);
    logger.info(`Open ${path.resolve(config.outputDir, "report.html")} to view the dashboard.`);
    if (!config.visionEnabled) {
      logger.info("Vision AI analysis was skipped (set ANTHROPIC_API_KEY to enable it). See vision-analysis.md.");
    }
  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch((err) => {
  logger.error((err as Error).stack || (err as Error).message);
  process.exit(1);
});
