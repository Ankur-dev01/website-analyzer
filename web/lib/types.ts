// Loose mirror of the analyzer engine's output shape (src/types.ts in the repo
// root). Kept permissive (fields typed as `any` where deeply nested) since the
// web app is a read-only consumer of already-validated analyzer output —
// full structural typing lives in the engine itself.

export interface ProjectPageData {
  page: { url: string; title: string; slug: string; depth: number };
  typography: any;
  colors: any;
  layout: any;
  components: Array<{ type: string; count: number; selectors: string[]; confidence: string }>;
  buttons: any[];
  forms: any[];
  assets: any;
  cssTokens: any;
  libraries: { frameworks: string[]; cssFrameworks: string[]; animationLibraries: string[]; other: string[] };
  animations: any;
  accessibility: any;
  responsive: any;
  screenshots: Record<string, string>;
  motionTimeline: any;
  visualHierarchy: any;
  figmaTokens: any;
  visionAnalysis: any;
  interactionMap: any[];
  sectionExplanations: any[];
  componentGuides: any[];
  designScores: {
    modernity: number;
    premium: number;
    creativity: number;
    consistency: number;
    accessibility: number;
    overallDesign: number;
    overallUx: number;
    confidence: string;
  };
}

export interface ProjectDataResponse {
  project: { slug: string; name: string; url: string; tags: string[]; favorite: boolean; archived: boolean; pageCount: number; createdAt: string; updatedAt: string };
  siteUrl: string;
  pages: ProjectPageData[];
  home: ProjectPageData;
}
