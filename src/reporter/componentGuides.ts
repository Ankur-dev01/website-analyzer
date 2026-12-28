import { ButtonResult, ColorsResult, ComponentGuide, ComponentMatch, CssTokensResult, TypographyResult } from "../types.js";

interface Tokens {
  bg: string;
  surface: string;
  accent: string;
  text: string;
  radius: string;
  spacing: string;
  font: string;
}

function pickTokens(colors: ColorsResult, cssTokens: CssTokensResult, typography: TypographyResult): Tokens {
  return {
    bg: colors.roles.background ?? "#ffffff",
    surface: colors.roles.surface ?? "#f5f5f5",
    accent: colors.roles.accent ?? colors.roles.primary ?? "#3b5bdb",
    text: colors.roles.text ?? "#111111",
    radius: cssTokens.radiusScale[0] ?? "8px",
    spacing: cssTokens.spacingScale[1] ?? "16px",
    font: typography.fontFamilies[0]?.family?.split(",")[0]?.replace(/["']/g, "") ?? "system-ui",
  };
}

const HIERARCHY: Record<string, string[]> = {
  navbar: ["nav", "  logo", "  nav-links (ul > li > a)", "  primary CTA button"],
  hero: ["section.hero", "  eyebrow/label (optional)", "  h1 headline", "  supporting paragraph", "  CTA button group", "  hero visual/media"],
  cards: ["div.grid", "  card (repeated)", "    icon/image", "    title", "    description", "    optional link/CTA"],
  pricing: ["div.pricing-grid", "  plan card (repeated)", "    plan name", "    price", "    feature list (ul > li)", "    CTA button"],
  faq: ["div.faq-list", "  faq-item (repeated, <details> or button+panel)", "    question (trigger)", "    answer (collapsible panel)"],
  footer: ["footer", "  link columns (repeated)", "  legal row", "  social links"],
};

const DEFAULT_HIERARCHY = ["section", "  heading", "  content"];

function semanticDescription(type: string): string {
  const map: Record<string, string> = {
    navbar: "A persistent top-level navigation bar anchoring the brand mark, primary wayfinding links, and the top-of-funnel CTA.",
    hero: "The above-the-fold introduction section — the single highest-priority piece of real estate on the page.",
    cards: "A repeated-item grid used to present parallel, comparable options.",
    pricing: "A comparison table expressed as cards, one per pricing tier.",
    faq: "A collapsible question/answer list for objection handling.",
    footer: "The page's terminal navigation and legal/compliance block.",
  };
  return map[type] ?? `A "${type}" pattern detected via heuristic selector matching.`;
}

function layoutLogic(type: string, tokens: Tokens): string {
  const common = `Uses a max-width container with consistent ${tokens.spacing} horizontal padding, matching the page's spacing rhythm.`;
  if (type === "cards" || type === "pricing") return `CSS grid with responsive column count (1 col mobile → up to 3-4 cols desktop). ${common}`;
  if (type === "navbar") return `Flexbox row, space-between: logo left, links center/left, CTA right. Sticky/fixed on scroll in many implementations. ${common}`;
  if (type === "hero") return `Centered flex/grid column, generous vertical padding, large type scale for the headline. ${common}`;
  if (type === "footer") return `Flexbox or grid of link columns, wrapping to a single stacked column on mobile. ${common}`;
  return `Flexbox or grid section, standard block flow. ${common}`;
}

function implementationGuide(type: string, tokens: Tokens): string {
  return [
    `Container: max-width ~1200-1440px, background ${tokens.bg}.`,
    `Primary accent for CTAs/highlights: ${tokens.accent}.`,
    `Border radius on interactive elements: ${tokens.radius}.`,
    `Base spacing unit: ${tokens.spacing} (multiply for larger gaps).`,
    `Typeface: ${tokens.font} for headings; keep body copy on the same family unless a second family was detected for contrast.`,
    `Text color: ${tokens.text} at full opacity for primary copy, reduced opacity for secondary/meta copy.`,
    type === "hero" ? "Keep the CTA above the fold on mobile — don't let hero media push it below viewport." : null,
    type === "pricing" ? "Visually highlight exactly one recommended tier (border/scale/badge) to guide the decision." : null,
    type === "faq" ? "Use native <details>/<summary> or a proper aria-expanded button — don't rely on div+onclick alone for accessibility." : null,
  ]
    .filter(Boolean)
    .join("\n- ");
}

function sampleHtml(type: string, tokens: Tokens): string {
  if (type === "hero") {
    return `<section class="hero">
  <p class="eyebrow">Your eyebrow text</p>
  <h1>Your value proposition headline</h1>
  <p class="subhead">One supporting sentence explaining the offer.</p>
  <a class="cta" href="#get-started">Get started</a>
</section>
<style>
.hero { max-width: 1200px; margin: 0 auto; padding: 96px ${tokens.spacing}; text-align: center; font-family: ${tokens.font}, sans-serif; color: ${tokens.text}; }
.hero h1 { font-size: clamp(2.5rem, 5vw, 4rem); font-weight: 700; margin: ${tokens.spacing} 0; }
.cta { display: inline-block; background: ${tokens.accent}; color: #fff; padding: 14px 28px; border-radius: ${tokens.radius}; text-decoration: none; }
</style>`;
  }
  if (type === "pricing") {
    return `<div class="pricing-grid">
  <article class="plan">
    <h3>Starter</h3>
    <p class="price">$29/mo</p>
    <ul><li>Feature one</li><li>Feature two</li></ul>
    <a class="cta" href="#">Choose plan</a>
  </article>
</div>
<style>
.pricing-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: ${tokens.spacing}; }
.plan { background: ${tokens.surface}; border-radius: ${tokens.radius}; padding: ${tokens.spacing}; font-family: ${tokens.font}, sans-serif; }
.plan .cta { background: ${tokens.accent}; color: #fff; padding: 10px 20px; border-radius: ${tokens.radius}; text-decoration: none; display: inline-block; }
</style>`;
  }
  return `<section class="${type}">
  <h2>Section title</h2>
  <p>Section content.</p>
</section>
<style>
.${type} { padding: ${tokens.spacing}; background: ${tokens.bg}; color: ${tokens.text}; font-family: ${tokens.font}, sans-serif; }
</style>`;
}

function sampleReact(type: string, tokens: Tokens): string {
  const compName = type[0].toUpperCase() + type.slice(1);
  return `function ${compName}() {
  return (
    <section
      style={{
        padding: "${tokens.spacing}",
        background: "${tokens.bg}",
        color: "${tokens.text}",
        fontFamily: "${tokens.font}, sans-serif",
      }}
    >
      <h2>Section title</h2>
      <p>Section content.</p>
      <button
        style={{ background: "${tokens.accent}", color: "#fff", borderRadius: "${tokens.radius}", padding: "12px 24px", border: "none" }}
      >
        Primary action
      </button>
    </section>
  );
}`;
}

function sampleVue(type: string, tokens: Tokens): string {
  return `<template>
  <section class="${type}">
    <h2>Section title</h2>
    <p>Section content.</p>
    <button class="cta">Primary action</button>
  </section>
</template>

<style scoped>
.${type} { padding: ${tokens.spacing}; background: ${tokens.bg}; color: ${tokens.text}; font-family: ${tokens.font}, sans-serif; }
.cta { background: ${tokens.accent}; color: #fff; border-radius: ${tokens.radius}; padding: 12px 24px; border: none; }
</style>`;
}

function sampleTailwind(type: string, tokens: Tokens): string {
  return `<!-- Tailwind config note: register these as theme tokens rather than hardcoding
     colors.accent = "${tokens.accent}", radius.DEFAULT = "${tokens.radius}" -->
<section class="p-6 md:p-12" style="background:${tokens.bg}; color:${tokens.text}">
  <h2 class="text-3xl font-bold mb-4">Section title</h2>
  <p class="mb-6 opacity-80">Section content.</p>
  <button class="px-6 py-3 text-white rounded-lg" style="background:${tokens.accent}; border-radius:${tokens.radius}">
    Primary action
  </button>
</section>`;
}

export function buildComponentGuides(
  components: ComponentMatch[],
  colors: ColorsResult,
  cssTokens: CssTokensResult,
  typography: TypographyResult,
  _buttons: ButtonResult[]
): ComponentGuide[] {
  const tokens = pickTokens(colors, cssTokens, typography);
  return components.map((c) => ({
    type: c.type,
    semanticDescription: semanticDescription(c.type),
    hierarchy: HIERARCHY[c.type] ?? DEFAULT_HIERARCHY,
    layoutLogic: layoutLogic(c.type, tokens),
    designTokensUsed: [`background: ${tokens.bg}`, `accent: ${tokens.accent}`, `text: ${tokens.text}`, `radius: ${tokens.radius}`, `spacing: ${tokens.spacing}`, `font: ${tokens.font}`],
    implementationGuide: "- " + implementationGuide(c.type, tokens),
    samples: {
      html: sampleHtml(c.type, tokens),
      react: sampleReact(c.type, tokens),
      vue: sampleVue(c.type, tokens),
      tailwind: sampleTailwind(c.type, tokens),
    },
  }));
}

export function renderComponentGuidesMd(siteUrl: string, guides: ComponentGuide[]): string {
  if (!guides.length) return `# Component Implementation Guides — ${siteUrl}\n\nNo components detected.\n`;
  return `# Component Implementation Guides — ${siteUrl}

These are framework-agnostic rebuild guides for each detected component *type*, parameterized with the
real design tokens extracted from this site (color roles, spacing, radius, font family). Code samples
are original implementations that capture the same design principles — they do not copy this site's
markup, copy, or assets.

${guides
  .map(
    (g) => `## ${g.type[0].toUpperCase()}${g.type.slice(1)}

**What it is:** ${g.semanticDescription}

**Hierarchy:**
\`\`\`
${g.hierarchy.join("\n")}
\`\`\`

**Layout logic:** ${g.layoutLogic}

**Design tokens used:** ${g.designTokensUsed.join(" · ")}

**Implementation guide:**
${g.implementationGuide}

<details><summary>HTML/CSS</summary>

\`\`\`html
${g.samples.html}
\`\`\`
</details>

<details><summary>React</summary>

\`\`\`jsx
${g.samples.react}
\`\`\`
</details>

<details><summary>Vue</summary>

\`\`\`vue
${g.samples.vue}
\`\`\`
</details>

<details><summary>Tailwind</summary>

\`\`\`html
${g.samples.tailwind}
\`\`\`
</details>
`
  )
  .join("\n")}`;
}
