export type Viewport = "desktop" | "tablet" | "mobile";

export const VIEWPORTS: Record<Viewport, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};

export interface AnalyzerConfig {
  url: string;
  maxPages: number;
  maxDepth: number;
  outputDir: string;
  timeoutMs: number;
  retries: number;
  headless: boolean;
  recordVideo: boolean;
  visionEnabled: boolean;
}

/**
 * Every field below is tagged with how it was derived:
 *  - "extracted": read verbatim from a browser API (computed style, CSSOM rule, DOM attribute)
 *  - "observed": measured indirectly by the toolkit itself (e.g. sampling style over a scroll/time series)
 *  - "inferred": a heuristic judgment call with no direct API backing (e.g. "this feels premium")
 */
export type EvidenceLevel = "extracted" | "observed" | "inferred";

export interface CrawledPage {
  url: string;
  path: string;
  title: string;
  depth: number;
  slug: string;
}

// A value that could not be measured directly from the DOM/CSSOM and was
// derived heuristically. Always label these as "inferred" in reports.
export interface Confidence<T> {
  value: T;
  source: "extracted" | "inferred";
  note?: string;
}

export interface FontUsage {
  family: string;
  occurrences: number;
  sizes: string[];
  weights: string[];
  isGoogleFont: boolean;
  isVariableFont: boolean;
}

export interface TypographyResult {
  fontFamilies: FontUsage[];
  headingHierarchy: Array<{
    tag: string;
    fontSize: string;
    fontWeight: string;
    lineHeight: string;
    letterSpacing: string;
    textTransform: string;
    fontFamily: string;
    sampleText: string;
  }>;
  paragraph: {
    fontSize: string;
    lineHeight: string;
    letterSpacing: string;
    marginBottom: string;
    fontFamily: string;
  } | null;
  googleFontsDetected: string[];
  customFontFacesDetected: string[];
  variableFontsDetected: boolean;
}

export interface ColorEntry {
  hex: string;
  raw: string;
  occurrences: number;
  usedAs: string[];
}

export interface ColorsResult {
  ranked: ColorEntry[];
  roles: {
    primary: string | null;
    secondary: string | null;
    accent: string | null;
    background: string | null;
    surface: string | null;
    border: string | null;
    text: string | null;
  };
  rolesConfidence: "extracted" | "inferred";
  gradients: string[];
  opacityValuesObserved: number[];
}

export interface LayoutResult {
  gridContainers: number;
  flexContainers: number;
  containerMaxWidths: string[];
  breakpointsObserved: number[];
  stickyElements: number;
  fixedElements: number;
  zIndexLayers: number[];
  spacingRhythm: string[];
  alignmentPatterns: Record<string, number>;
}

export interface ComponentMatch {
  type: string;
  count: number;
  selectors: string[];
  confidence: "extracted" | "inferred";
}

export interface ButtonResult {
  text: string;
  selector: string;
  padding: string;
  margin: string;
  borderRadius: string;
  boxShadow: string;
  background: string;
  border: string;
  color: string;
  fontSize: string;
  fontWeight: string;
  cursor: string;
  transition: string;
  hover: Record<string, string> | null;
  focus: Record<string, string> | null;
  active: Record<string, string> | null;
}

export interface FormFieldResult {
  type: string;
  name: string;
  label: string | null;
  placeholder: string | null;
  required: boolean;
  hasVisibleValidation: boolean;
}

export interface AssetsResult {
  images: Array<{ src: string; alt: string; width: number; height: number; lazy: boolean }>;
  svgInlineCount: number;
  videos: Array<{ src: string; poster: string | null }>;
  backgroundImages: number;
  iconFonts: string[];
}

export interface CssTokensResult {
  customProperties: Record<string, string>;
  spacingScale: string[];
  radiusScale: string[];
  shadowScale: string[];
}

export interface LibrariesResult {
  frameworks: string[];
  cssFrameworks: string[];
  animationLibraries: string[];
  other: string[];
}

export interface AnimationsResult {
  cssKeyframeNames: string[];
  transitionsObserved: Array<{ selector: string; property: string; duration: string; easing: string; delay: string }>;
  transformsObserved: number;
  scrollTriggeredHints: string[];
  intersectionObserverDetected: boolean;
  confidence: "extracted" | "inferred";
}

export interface AccessibilityResult {
  headingOrderIssues: string[];
  imagesMissingAlt: number;
  inputsMissingLabel: number;
  landmarks: string[];
  focusOutlineSuppressed: boolean;
  lowContrastPairs: Array<{ fg: string; bg: string; ratio: number }>;
}

export interface ResponsiveResult {
  viewportsCaptured: Viewport[];
  hiddenBetweenViewports: Record<string, string[]>;
  layoutShiftNotes: string[];
}

// ---------------------------------------------------------------------------
// Design Intelligence additions
// ---------------------------------------------------------------------------

export interface MotionStep {
  order: number;
  target: string;
  description: string;
  properties: string[]; // e.g. ["opacity", "translateY", "scale"]
  fromValue: string | null;
  toValue: string | null;
  durationMs: number | null;
  delayMs: number | null;
  confidence: EvidenceLevel;
}

export interface MotionSection {
  name: string;
  steps: MotionStep[];
}

export interface MotionTimelineResult {
  sections: MotionSection[];
  staggerGroups: Array<{ parent: string; childCount: number; staggerDelayMs: number | null; confidence: EvidenceLevel }>;
  parallaxElements: Array<{ target: string; confidence: EvidenceLevel }>;
  stickyElements: Array<{ target: string; confidence: EvidenceLevel }>;
  introAnimationDetected: boolean;
  cursorAnimationDetected: boolean;
  loadingAnimationDetected: boolean;
  motionPhilosophy: {
    dominantProperties: string[];
    averageDurationMs: number | null;
    pace: "slow" | "moderate" | "fast" | "unknown";
    confidence: EvidenceLevel;
  };
}

export interface VisualHierarchyResult {
  primaryFocalPoint: { target: string; reason: string } | null;
  secondaryFocalPoint: { target: string; reason: string } | null;
  readingOrder: Array<{ target: string; label: string; yPosition: number }>;
  typographyHierarchyLevels: number;
  whitespaceRatio: number;
  balance: "symmetric" | "asymmetric" | "unknown";
  visualRhythm: string;
  confidence: EvidenceLevel;
}

export interface FigmaTokensResult {
  spacingScale: number[];
  radiusScale: number[];
  shadowScale: string[];
  elevationScale: number[];
  fontScale: number[];
  containerWidths: string[];
  breakpoints: number[];
  columns: number | null;
  confidence: EvidenceLevel;
}

export interface VisionAnalysisResult {
  available: boolean;
  reason?: string;
  model?: string;
  styleTags?: string[];
  premiumScore?: number;
  emotions?: string[];
  similarBrands?: string[];
  figmaTrends?: string[];
  rawSummary?: string;
}

export interface InteractionMapEntry {
  target: string;
  interactionType: "hover" | "click" | "menuOpen" | "accordionOpen" | "tabSwitch" | "carousel" | "scroll";
  initialState: Record<string, string>;
  finalState: Record<string, string>;
  animationDetected: boolean;
  durationMs: number | null;
  screenshotBefore: string | null;
  screenshotAfter: string | null;
}

export interface SectionExplanation {
  name: string;
  purpose: string;
  businessGoal: string;
  layout: string;
  typography: string;
  colorUsage: string;
  spacing: string;
  hierarchy: string;
  interaction: string;
  expectedUserBehaviour: string;
  estimatedConversionPurpose: string;
}

export interface ComponentGuide {
  type: string;
  semanticDescription: string;
  hierarchy: string[];
  layoutLogic: string;
  designTokensUsed: string[];
  implementationGuide: string;
  samples: {
    html: string;
    react: string;
    vue: string;
    tailwind: string;
  };
}

export interface AiDesignScores {
  modernity: number;
  premium: number;
  creativity: number;
  consistency: number;
  accessibility: number;
  overallDesign: number;
  overallUx: number;
  confidence: EvidenceLevel;
}

export interface PageAnalysis {
  page: CrawledPage;
  typography: TypographyResult;
  colors: ColorsResult;
  layout: LayoutResult;
  components: ComponentMatch[];
  buttons: ButtonResult[];
  forms: FormFieldResult[];
  assets: AssetsResult;
  cssTokens: CssTokensResult;
  libraries: LibrariesResult;
  animations: AnimationsResult;
  accessibility: AccessibilityResult;
  responsive: ResponsiveResult;
  screenshots: Record<string, string>;
  motionTimeline: MotionTimelineResult;
  visualHierarchy: VisualHierarchyResult;
  figmaTokens: FigmaTokensResult;
  visionAnalysis: VisionAnalysisResult;
  interactionMap: InteractionMapEntry[];
  sectionExplanations: SectionExplanation[];
  componentGuides: ComponentGuide[];
  designScores: AiDesignScores;
}
