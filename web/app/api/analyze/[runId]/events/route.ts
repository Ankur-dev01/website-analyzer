import { NextRequest } from "next/server";
import { getRun, getRunEmitter } from "@/lib/analyzeRuns";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  const run = getRun(runId);
  const emitter = getRunEmitter(runId);
  if (!run || !emitter) {
    return new Response("Run not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      // Replay everything captured so far so a client connecting mid-run
      // (or reconnecting) sees the full log, not just new lines.
      send("status", { status: run.status, currentStep: run.currentStep, slug: run.slug });
      for (const line of run.logs) send("log", { line });
      if (run.status === "done" || run.status === "error") {
        send("done", { status: run.status, error: run.error, slug: run.slug });
        controller.close();
        return;
      }

      const onLog = (line: string) => send("log", { line });
      const onStatus = (status: string) => send("status", { status, currentStep: run.currentStep, slug: run.slug });
      const onDone = () => {
        send("done", { status: run.status, error: run.error, slug: run.slug });
        cleanup();
        controller.close();
      };

      const cleanup = () => {
        emitter.off("log", onLog);
        emitter.off("status", onStatus);
        emitter.off("done", onDone);
      };

      emitter.on("log", onLog);
      emitter.on("status", onStatus);
      emitter.on("done", onDone);

      _req.signal.addEventListener("abort", () => {
        cleanup();
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
