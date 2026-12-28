import { NextRequest, NextResponse } from "next/server";
import { startAnalysis } from "@/lib/analyzeRuns";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { url, maxPages, maxDepth, recordVideo } = body ?? {};

  if (!url || typeof url !== "string") {
    return NextResponse.json({ error: "A website URL is required." }, { status: 400 });
  }
  try {
    new URL(url);
  } catch {
    return NextResponse.json({ error: "That doesn't look like a valid URL." }, { status: 400 });
  }

  try {
    const run = await startAnalysis(url, { maxPages, maxDepth, recordVideo });
    return NextResponse.json({ runId: run.id, slug: run.slug });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
