import { NextRequest, NextResponse } from "next/server";
import { readSettings, writeSettings, type AppSettings } from "@/lib/settings";

export async function GET() {
  const settings = await readSettings();
  // Never echo full API keys back to the client — only whether each is set.
  return NextResponse.json({
    theme: settings.theme,
    crawler: settings.crawler,
    apiKeysConfigured: {
      anthropic: !!settings.apiKeys.anthropic || !!process.env.ANTHROPIC_API_KEY,
      openai: !!settings.apiKeys.openai,
      gemini: !!settings.apiKeys.gemini,
    },
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const current = await readSettings();
  const updated: AppSettings = {
    theme: body.theme ?? current.theme,
    crawler: { ...current.crawler, ...(body.crawler ?? {}) },
    apiKeys: {
      anthropic: body.apiKeys?.anthropic !== undefined ? body.apiKeys.anthropic : current.apiKeys.anthropic,
      openai: body.apiKeys?.openai !== undefined ? body.apiKeys.openai : current.apiKeys.openai,
      gemini: body.apiKeys?.gemini !== undefined ? body.apiKeys.gemini : current.apiKeys.gemini,
    },
  };
  await writeSettings(updated);
  return NextResponse.json({ ok: true });
}
