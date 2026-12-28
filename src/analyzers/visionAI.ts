import { promises as fs } from "node:fs";
import { VisionAnalysisResult } from "../types.js";
import { logger } from "../utils/misc.js";

const VISION_MODEL = "claude-sonnet-5";

const PROMPT = `You are a senior creative director and Figma design expert reviewing a website screenshot.
Answer ONLY with a single JSON object (no markdown fences, no prose) matching this exact shape:
{
  "styleTags": string[],          // e.g. ["minimal", "startup", "Apple-like"] — pick from Minimal/Luxury/Startup/Enterprise/Editorial/Brutalist/Apple-like/Stripe-like/Linear-like or your own precise tags
  "premiumScore": number,          // 0-100, how premium/expensive the design feels
  "emotions": string[],            // emotions the design evokes
  "similarBrands": string[],       // companies/products with a similar design language
  "figmaTrends": string[],         // current Figma/design-community trends visible (e.g. "bento grids", "glassmorphism", "large serif display type")
  "rawSummary": string             // 2-4 sentence narrative summary of the visual style
}`;

/**
 * Sends the homepage desktop screenshot to a vision-capable Claude model for
 * qualitative style analysis. Skips gracefully (does not fail the pipeline)
 * if ANTHROPIC_API_KEY is not configured or the request fails.
 */
export async function analyzeVisionAI(screenshotPath: string, enabled: boolean): Promise<VisionAnalysisResult> {
  if (!enabled) {
    return { available: false, reason: "ANTHROPIC_API_KEY not configured (or --no-vision passed) — vision analysis skipped." };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { available: false, reason: "ANTHROPIC_API_KEY not configured — vision analysis skipped." };
  }

  try {
    const imageBuffer = await fs.readFile(screenshotPath);
    // The API rejects overly large base64 payloads; screenshots here are full-page
    // PNGs which can exceed that easily, so this call is best-effort and caught below.
    const base64 = imageBuffer.toString("base64");

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: VISION_MODEL,
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: "image/png", data: base64 } },
              { type: "text", text: PROMPT },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      logger.warn(`Vision AI request failed (${res.status}): ${body.slice(0, 200)}`);
      return { available: false, reason: `Vision API request failed with status ${res.status}.` };
    }

    const data = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
    const text = data.content?.find((c) => c.type === "text")?.text ?? "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { available: false, reason: "Vision API returned a response that could not be parsed as JSON." };
    }
    const parsed = JSON.parse(jsonMatch[0]);

    return {
      available: true,
      model: VISION_MODEL,
      styleTags: parsed.styleTags ?? [],
      premiumScore: parsed.premiumScore ?? null,
      emotions: parsed.emotions ?? [],
      similarBrands: parsed.similarBrands ?? [],
      figmaTrends: parsed.figmaTrends ?? [],
      rawSummary: parsed.rawSummary ?? "",
    };
  } catch (err) {
    logger.warn(`Vision AI analysis skipped due to error: ${(err as Error).message}`);
    return { available: false, reason: `Vision analysis errored: ${(err as Error).message}` };
  }
}
