import path from "node:path";
import { PageAnalysis } from "../types.js";
import { writeJson } from "../utils/misc.js";

/** Writes every per-spec top-level JSON file into the output directory. */
export async function writeAllJsonReports(outputDir: string, siteUrl: string, pages: PageAnalysis[]): Promise<void> {
  const home = pages[0];

  await Promise.all([
    writeJson(path.join(outputDir, "fonts.json"), pages.map((p) => ({ page: p.page.slug, typography: p.typography }))),
    writeJson(path.join(outputDir, "colors.json"), pages.map((p) => ({ page: p.page.slug, colors: p.colors }))),
    writeJson(path.join(outputDir, "buttons.json"), pages.map((p) => ({ page: p.page.slug, buttons: p.buttons }))),
    writeJson(path.join(outputDir, "components.json"), pages.map((p) => ({ page: p.page.slug, components: p.components }))),
    writeJson(path.join(outputDir, "layout.json"), pages.map((p) => ({ page: p.page.slug, layout: p.layout }))),
    writeJson(path.join(outputDir, "spacing.json"), pages.map((p) => ({ page: p.page.slug, spacing: p.cssTokens.spacingScale, radii: p.cssTokens.radiusScale, shadows: p.cssTokens.shadowScale }))),
    writeJson(path.join(outputDir, "animations.json"), pages.map((p) => ({ page: p.page.slug, animations: p.animations }))),
    writeJson(path.join(outputDir, "responsive.json"), pages.map((p) => ({ page: p.page.slug, responsive: p.responsive }))),
    writeJson(path.join(outputDir, "libraries.json"), pages.map((p) => ({ page: p.page.slug, libraries: p.libraries }))),
    writeJson(path.join(outputDir, "assets.json"), pages.map((p) => ({ page: p.page.slug, assets: p.assets }))),
    writeJson(path.join(outputDir, "forms.json"), pages.map((p) => ({ page: p.page.slug, forms: p.forms }))),
    writeJson(path.join(outputDir, "accessibility.json"), pages.map((p) => ({ page: p.page.slug, accessibility: p.accessibility }))),
    writeJson(path.join(outputDir, "motion-timeline.json"), pages.map((p) => ({ page: p.page.slug, motionTimeline: p.motionTimeline }))),
    writeJson(path.join(outputDir, "visual-hierarchy.json"), pages.map((p) => ({ page: p.page.slug, visualHierarchy: p.visualHierarchy }))),
    writeJson(path.join(outputDir, "figma-tokens.json"), pages.map((p) => ({ page: p.page.slug, figmaTokens: p.figmaTokens }))),
    writeJson(path.join(outputDir, "vision-analysis.json"), pages.map((p) => ({ page: p.page.slug, visionAnalysis: p.visionAnalysis }))),
    writeJson(path.join(outputDir, "interaction-map.json"), pages.map((p) => ({ page: p.page.slug, interactions: p.interactionMap }))),
    writeJson(path.join(outputDir, "sections-explained.json"), pages.map((p) => ({ page: p.page.slug, sections: p.sectionExplanations }))),
    writeJson(path.join(outputDir, "component-guides.json"), pages.map((p) => ({ page: p.page.slug, guides: p.componentGuides }))),
    writeJson(path.join(outputDir, "design-scores.json"), pages.map((p) => ({ page: p.page.slug, scores: p.designScores }))),
    writeJson(path.join(outputDir, "metadata.json"), {
      siteUrl,
      generatedAt: new Date().toISOString(),
      pagesAnalyzed: pages.map((p) => p.page),
    }),
    writeJson(path.join(outputDir, "design-system.json"), {
      typography: home?.typography ?? null,
      colors: home?.colors ?? null,
      cssTokens: home?.cssTokens ?? null,
      layout: home?.layout ?? null,
    }),
    writeJson(path.join(outputDir, "website-report.json"), {
      siteUrl,
      pages: pages.map((p) => ({
        page: p.page,
        typography: p.typography,
        colors: p.colors,
        layout: p.layout,
        components: p.components,
        buttons: p.buttons,
        forms: p.forms,
        assets: p.assets,
        cssTokens: p.cssTokens,
        libraries: p.libraries,
        animations: p.animations,
        accessibility: p.accessibility,
        responsive: p.responsive,
        screenshots: p.screenshots,
        motionTimeline: p.motionTimeline,
        visualHierarchy: p.visualHierarchy,
        figmaTokens: p.figmaTokens,
        visionAnalysis: p.visionAnalysis,
        interactionMap: p.interactionMap,
        sectionExplanations: p.sectionExplanations,
        componentGuides: p.componentGuides,
        designScores: p.designScores,
      })),
    }),
  ]);
}
