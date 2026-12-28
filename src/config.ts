import { AnalyzerConfig } from "./types.js";

export function parseConfig(argv: string[]): AnalyzerConfig {
  const url = argv.find((a) => !a.startsWith("--"));
  if (!url) {
    throw new Error("Usage: npm start <url> [--max-pages=15] [--max-depth=2] [--out=output] [--no-video] [--headed]");
  }

  const getFlag = (name: string): string | undefined => {
    const prefix = `--${name}=`;
    const found = argv.find((a) => a.startsWith(prefix));
    return found ? found.slice(prefix.length) : undefined;
  };

  return {
    url,
    maxPages: Number(getFlag("max-pages") ?? 15),
    maxDepth: Number(getFlag("max-depth") ?? 2),
    outputDir: getFlag("out") ?? "output",
    timeoutMs: Number(getFlag("timeout") ?? 45000),
    retries: Number(getFlag("retries") ?? 3),
    headless: !argv.includes("--headed"),
    recordVideo: !argv.includes("--no-video"),
    visionEnabled: !argv.includes("--no-vision") && !!process.env.ANTHROPIC_API_KEY,
  };
}
