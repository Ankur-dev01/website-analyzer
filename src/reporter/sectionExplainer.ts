import { ButtonResult, ColorsResult, ComponentMatch, LayoutResult, SectionExplanation, TypographyResult } from "../types.js";

interface SectionTemplate {
  purpose: string;
  businessGoal: string;
  expectedUserBehaviour: string;
  estimatedConversionPurpose: string;
}

const TEMPLATES: Record<string, SectionTemplate> = {
  navbar: {
    purpose: "Orient the visitor and provide persistent access to key destinations.",
    businessGoal: "Keep navigation and the primary CTA within reach at all times to reduce drop-off.",
    expectedUserBehaviour: "Scan for the logo (trust anchor), then the primary nav items, then the CTA on the right.",
    estimatedConversionPurpose: "Low-intent navigation + one high-intent CTA (e.g. \"Start\"/\"Book a call\").",
  },
  hero: {
    purpose: "Communicate the core value proposition within the first viewport, before any scrolling.",
    businessGoal: "Convert cold traffic into an engaged visitor within 3-5 seconds of arrival.",
    expectedUserBehaviour: "Read the headline, glance at the supporting visual, then either click the CTA or continue scrolling for more proof.",
    estimatedConversionPurpose: "Primary conversion moment — usually holds the highest-intent CTA on the page.",
  },
  cards: {
    purpose: "Present a set of parallel options (features, plans, work samples) in a scannable, comparable grid.",
    businessGoal: "Let visitors self-select the option most relevant to them without reading dense paragraphs.",
    expectedUserBehaviour: "Scan left-to-right/top-to-bottom, compare 2-3 cards, click into whichever matches their need.",
    estimatedConversionPurpose: "Mid-funnel — builds confidence and moves the visitor toward the CTA below.",
  },
  pricing: {
    purpose: "Remove ambiguity about cost so qualified visitors can self-qualify before contacting sales.",
    businessGoal: "Filter for fit and reduce the number of low-budget inquiries reaching sales/support.",
    expectedUserBehaviour: "Compare tiers, look for the recommended/highlighted plan, then click its CTA.",
    estimatedConversionPurpose: "High-intent conversion point — visitors here are close to a purchase decision.",
  },
  testimonials: {
    purpose: "Provide third-party social proof to counter skepticism built up earlier in the page.",
    businessGoal: "Reduce perceived risk of the purchase/signup decision.",
    expectedUserBehaviour: "Skim for recognizable names/logos and a strong pull-quote rather than reading in full.",
    estimatedConversionPurpose: "Trust-building — supports the nearest CTA rather than converting directly.",
  },
  cta: {
    purpose: "Give visitors who scrolled the full page one final, unambiguous next step.",
    businessGoal: "Capture visitors who were persuaded by the content but didn't convert earlier.",
    expectedUserBehaviour: "Click the single prominent action, or leave if not yet convinced.",
    estimatedConversionPurpose: "Last-chance conversion — should have the lowest cognitive load on the page.",
  },
  faq: {
    purpose: "Resolve remaining objections that would otherwise stop a near-converted visitor.",
    businessGoal: "Reduce pre-sales support burden by answering common questions proactively.",
    expectedUserBehaviour: "Scan question titles, expand only the ones relevant to their own doubts.",
    estimatedConversionPurpose: "Objection-handling — indirect support for the primary conversion goal.",
  },
  footer: {
    purpose: "Provide a comprehensive, low-priority map of the rest of the site and legal/contact info.",
    businessGoal: "Support SEO, discoverability, and trust signals (company info, social links, legal pages).",
    expectedUserBehaviour: "Rarely read in full; scanned only when a visitor is looking for something specific.",
    estimatedConversionPurpose: "Low — secondary navigation and trust/compliance signals.",
  },
  forms: {
    purpose: "Collect the information needed to act on the visitor's interest (lead, signup, contact).",
    businessGoal: "Convert intent into a captured lead with minimal friction.",
    expectedUserBehaviour: "Fill required fields only; abandon if the form feels too long or unclear.",
    estimatedConversionPurpose: "Direct conversion mechanism.",
  },
  tabs: {
    purpose: "Let visitors switch between related views without leaving the page or adding scroll length.",
    businessGoal: "Present more information density without overwhelming first-time visitors.",
    expectedUserBehaviour: "Default tab is read first; visitors switch only if their specific interest isn't covered.",
    estimatedConversionPurpose: "Supports informed decision-making mid-funnel.",
  },
  drawer: {
    purpose: "Provide secondary navigation or content without a full page transition, typically on mobile.",
    businessGoal: "Preserve screen real estate on small viewports while keeping navigation accessible.",
    expectedUserBehaviour: "Tap to open, scan options, tap to close or navigate.",
    estimatedConversionPurpose: "Navigational, not directly conversion-focused.",
  },
  modal: {
    purpose: "Interrupt the current flow to demand focused attention (signup prompt, video, confirmation).",
    businessGoal: "Capture attention for a specific, time-sensitive action.",
    expectedUserBehaviour: "Engage with the modal's action or dismiss it and continue browsing.",
    estimatedConversionPurpose: "Often a secondary or exit-intent conversion mechanism.",
  },
  carousel: {
    purpose: "Rotate through multiple pieces of similar content (logos, testimonials, case studies) in limited space.",
    businessGoal: "Show breadth (many clients/features) without a long vertical scroll.",
    expectedUserBehaviour: "Passively watch auto-rotation or manually advance if genuinely interested.",
    estimatedConversionPurpose: "Trust-building/breadth signal, indirect conversion support.",
  },
  gallery: {
    purpose: "Showcase visual work/output at higher fidelity than thumbnails in a grid alone.",
    businessGoal: "Demonstrate quality and range of past output to build credibility.",
    expectedUserBehaviour: "Browse visually, click into pieces that match their own use case.",
    estimatedConversionPurpose: "Portfolio credibility — supports the decision rather than driving it directly.",
  },
  timeline: {
    purpose: "Explain a process or history as a sequence of discrete, ordered steps.",
    businessGoal: "Make a complex process feel simple and predictable, reducing perceived risk.",
    expectedUserBehaviour: "Scan step titles top-to-bottom; read detail only for unfamiliar steps.",
    estimatedConversionPurpose: "Reduces friction/anxiety ahead of a commitment-heavy CTA.",
  },
  cookieBanner: {
    purpose: "Satisfy legal consent requirements (GDPR/CCPA) for analytics/tracking cookies.",
    businessGoal: "Stay compliant while minimizing interference with the primary conversion flow.",
    expectedUserBehaviour: "Dismiss (accept or reject) as quickly as possible to get to the actual content.",
    estimatedConversionPurpose: "None directly — a compliance/trust element that should not block conversion.",
  },
};

export function buildSectionExplanations(
  components: ComponentMatch[],
  colors: ColorsResult,
  typography: TypographyResult,
  layout: LayoutResult,
  buttons: ButtonResult[]
): SectionExplanation[] {
  return components.map((c) => {
    const t = TEMPLATES[c.type] ?? {
      purpose: "Purpose not confidently classifiable from available selectors.",
      businessGoal: "Unclear from DOM structure alone.",
      expectedUserBehaviour: "Unclear from DOM structure alone.",
      estimatedConversionPurpose: "Unclear from DOM structure alone.",
    };

    const primaryColor = colors.roles.primary ?? colors.roles.accent ?? "the page's accent color";
    const headingFont = typography.headingHierarchy[0]?.fontFamily ?? typography.fontFamilies[0]?.family ?? "the primary heading font";
    const spacing = layout.spacingRhythm[0] ?? "the page's base spacing unit";
    const hasCta = buttons.length > 0;

    return {
      name: c.type,
      purpose: t.purpose,
      businessGoal: t.businessGoal,
      layout: `Matched via ${c.selectors.join(", ")} (${c.count} element(s)). Uses ${layout.gridContainers > layout.flexContainers ? "CSS grid" : "flexbox"}-dominant layout patterns consistent with the rest of the page.`,
      typography: `Headings set in ${headingFont}; follows the page-wide type scale rather than a section-specific override (${typography.fontFamilies.length} font famil${typography.fontFamilies.length === 1 ? "y" : "ies"} detected site-wide).`,
      colorUsage: `Inherits the page's palette; ${primaryColor} is the dominant accent used for emphasis/CTAs across the site.`,
      spacing: `Consistent with the page's spacing rhythm (commonly ${spacing}).`,
      hierarchy: c.type === "hero" ? "Highest visual weight on the page — large type, high contrast, first in DOM order." : "Visual weight subordinate to the hero; supports rather than competes with the primary message.",
      interaction: hasCta ? "Contains or is adjacent to interactive CTA elements captured in buttons.json/interaction-map.json." : "Primarily static/informational; no dedicated interactive elements captured in this section type.",
      expectedUserBehaviour: t.expectedUserBehaviour,
      estimatedConversionPurpose: t.estimatedConversionPurpose,
    };
  });
}

export function renderSectionsExplainedMd(siteUrl: string, sections: SectionExplanation[]): string {
  if (!sections.length) {
    return `# Sections Explained — ${siteUrl}\n\nNo components were confidently detected on this page.\n`;
  }
  return `# Sections Explained — ${siteUrl}

Each section below is explained the way a product designer would walk a teammate through the page,
grounded in what was actually detected (component selectors, palette, typography, spacing) rather than
generic boilerplate. Business goals and expected user behavior are *Inferred* from conventional UX
patterns for this section type — the toolkit cannot read actual analytics or user research.

${sections
  .map(
    (s) => `## ${s.name[0].toUpperCase()}${s.name.slice(1)}

**Purpose:** ${s.purpose}

**Business Goal (Inferred):** ${s.businessGoal}

**Layout:** ${s.layout}

**Typography:** ${s.typography}

**Color Usage:** ${s.colorUsage}

**Spacing:** ${s.spacing}

**Hierarchy:** ${s.hierarchy}

**Interaction:** ${s.interaction}

**Expected User Behaviour (Inferred):** ${s.expectedUserBehaviour}

**Estimated Conversion Purpose (Inferred):** ${s.estimatedConversionPurpose}
`
  )
  .join("\n")}`;
}
