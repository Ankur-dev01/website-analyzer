"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, CircleDashed, Loader2, XCircle, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const PHASES = [
  "Launching browser",
  "Crawling",
  "Analyzing",
  "Writing root-level artifacts",
  "Writing structured JSON reports",
  "Writing markdown design-intelligence reports",
  "Building HTML dashboard",
  "Done",
];

function phaseIndex(step: string): number {
  const idx = PHASES.findIndex((p) => step.toLowerCase().startsWith(p.toLowerCase()));
  return idx === -1 ? 0 : idx;
}

export default function AnalyzeRunPage() {
  const { runId } = useParams<{ runId: string }>();
  const router = useRouter();
  const [logs, setLogs] = React.useState<string[]>([]);
  const [status, setStatus] = React.useState<"queued" | "running" | "done" | "error">("queued");
  const [currentStep, setCurrentStep] = React.useState("Queued");
  const [error, setError] = React.useState<string | null>(null);
  const [slug, setSlug] = React.useState<string | null>(null);
  const logRef = React.useRef<HTMLDivElement>(null);
  const startedAt = React.useRef(Date.now());

  React.useEffect(() => {
    const es = new EventSource(`/api/analyze/${runId}/events`);
    es.addEventListener("status", (e) => {
      const data = JSON.parse(e.data);
      setStatus(data.status);
      setCurrentStep(data.currentStep);
      if (data.slug) setSlug(data.slug);
    });
    es.addEventListener("log", (e) => {
      const data = JSON.parse(e.data);
      setLogs((prev) => [...prev.slice(-300), data.line]);
    });
    es.addEventListener("done", (e) => {
      const data = JSON.parse(e.data);
      setStatus(data.status);
      if (data.error) setError(data.error);
      if (data.slug) setSlug(data.slug);
      es.close();
    });
    es.onerror = () => {
      es.close();
    };
    return () => es.close();
  }, [runId]);

  React.useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [logs]);

  React.useEffect(() => {
    if (status === "done" && slug) {
      const t = setTimeout(() => router.push(`/projects/${slug}/overview`), 1200);
      return () => clearTimeout(t);
    }
  }, [status, slug, router]);

  const idx = phaseIndex(currentStep);
  const elapsedSec = Math.round((Date.now() - startedAt.current) / 1000);
  const estimateTotalSec = 90;
  const remaining = Math.max(0, estimateTotalSec - elapsedSec);

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Analyzing your website</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {status === "error" ? "Something went wrong." : status === "done" ? "Done — redirecting to your project…" : `${currentStep}…`}
          </p>
        </div>

        <div className="mb-8 space-y-2">
          {PHASES.map((phase, i) => {
            const done = status === "done" || i < idx;
            const active = i === idx && status !== "done" && status !== "error";
            return (
              <div key={phase} className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors", active && "bg-secondary")}>
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                ) : active ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
                ) : (
                  <CircleDashed className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <span className={cn(done ? "text-foreground" : active ? "font-medium text-foreground" : "text-muted-foreground")}>{phase}</span>
              </div>
            );
          })}
          {status === "error" && (
            <div className="flex items-center gap-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <XCircle className="h-4 w-4 shrink-0" />
              {error || "Analysis failed."}
            </div>
          )}
        </div>

        <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <motion.div
            className="h-full bg-primary"
            initial={{ width: "0%" }}
            animate={{ width: `${status === "done" ? 100 : Math.min(95, (idx / (PHASES.length - 1)) * 100)}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>

        {status === "running" && (
          <p className="mb-6 text-center text-xs text-muted-foreground">Estimated time remaining: ~{remaining}s</p>
        )}

        <div className="rounded-xl border border-border bg-card">
          <div className="flex items-center gap-2 border-b border-border px-4 py-2 text-xs font-medium text-muted-foreground">
            <Terminal className="h-3.5 w-3.5" /> Live logs
          </div>
          <div ref={logRef} className="h-56 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed text-muted-foreground">
            <AnimatePresence initial={false}>
              {logs.map((line, i) => (
                <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="whitespace-pre-wrap">
                  {line}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {status === "error" && (
          <div className="mt-6 flex justify-center">
            <Button variant="outline" onClick={() => router.push("/")}>
              Back to home
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
