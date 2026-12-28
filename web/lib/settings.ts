import { promises as fs } from "node:fs";
import path from "node:path";
import { SETTINGS_FILE } from "./paths";

export interface AppSettings {
  theme: "dark" | "light" | "system";
  apiKeys: { anthropic: string; openai: string; gemini: string };
  crawler: { maxPages: number; maxDepth: number; recordVideo: boolean };
}

const DEFAULTS: AppSettings = {
  theme: "dark",
  apiKeys: { anthropic: "", openai: "", gemini: "" },
  crawler: { maxPages: 15, maxDepth: 2, recordVideo: true },
};

export async function readSettings(): Promise<AppSettings> {
  try {
    const raw = await fs.readFile(SETTINGS_FILE, "utf-8");
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

export async function writeSettings(settings: AppSettings): Promise<void> {
  await fs.mkdir(path.dirname(SETTINGS_FILE), { recursive: true });
  await fs.writeFile(SETTINGS_FILE, JSON.stringify(settings, null, 2), "utf-8");
}

export async function getAnthropicKey(): Promise<string | null> {
  const settings = await readSettings();
  return settings.apiKeys.anthropic || process.env.ANTHROPIC_API_KEY || null;
}
