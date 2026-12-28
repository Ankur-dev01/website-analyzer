import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { promises as fs } from "node:fs";
import path from "node:path";
import { ANALYZER_CLI, PROJECTS_DIR, REPO_ROOT } from "./paths";
import { getProjectMeta, slugifyName, writeProjectMeta } from "./projects";

export interface AnalyzeRun {
  id: string;
  url: string;
  slug: string;
  status: "queued" | "running" | "done" | "error";
  logs: string[];
  currentStep: string;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
}

// In-memory run registry. This is a single-process local tool (not a
// horizontally-scaled deployment), so an in-memory map + EventEmitter is
// sufficient — documented as a v1 limitation in the README.
const runs = new Map<string, AnalyzeRun>();
const emitters = new Map<string, EventEmitter>();

export function getRun(id: string): AnalyzeRun | undefined {
  return runs.get(id);
}

export function getRunEmitter(id: string): EventEmitter | undefined {
  return emitters.get(id);
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  let n = 2;
  while (await getProjectMeta(slug)) {
    slug = `${base}-${n}`;
    n++;
  }
  return slug;
}

function parseStep(line: string): string | null {
  const m = line.match(/=== (.+?) ===/);
  return m ? m[1] : null;
}

export async function startAnalysis(url: string, opts: { maxPages?: number; maxDepth?: number; recordVideo?: boolean }): Promise<AnalyzeRun> {
  if (!(await fileExists(ANALYZER_CLI))) {
    throw new Error(`Analyzer engine is not built. Run "npm run build" in ${REPO_ROOT} first (this compiles dist/cli.js).`);
  }

  const host = new URL(url).hostname;
  const slug = await uniqueSlug(slugifyName(host));
  const id = `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const outDir = path.join(PROJECTS_DIR, slug, "output");
  await fs.mkdir(outDir, { recursive: true });

  const run: AnalyzeRun = {
    id,
    url,
    slug,
    status: "queued",
    logs: [],
    currentStep: "Queued",
    startedAt: new Date().toISOString(),
    finishedAt: null,
    error: null,
  };
  runs.set(id, run);
  const emitter = new EventEmitter();
  emitter.setMaxListeners(50);
  emitters.set(id, emitter);

  const args = [
    ANALYZER_CLI,
    url,
    `--out=${outDir}`,
    `--max-pages=${opts.maxPages ?? 15}`,
    `--max-depth=${opts.maxDepth ?? 2}`,
  ];
  if (opts.recordVideo === false) args.push("--no-video");

  const child = spawn(process.execPath, args, { cwd: REPO_ROOT, env: process.env });
  run.status = "running";
  emitter.emit("status", run.status);

  const onData = (data: Buffer) => {
    const text = data.toString();
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      run.logs.push(line);
      const step = parseStep(line);
      if (step) run.currentStep = step;
      emitter.emit("log", line);
    }
  };
  child.stdout.on("data", onData);
  child.stderr.on("data", onData);

  child.on("close", async (code) => {
    run.finishedAt = new Date().toISOString();
    if (code === 0) {
      run.status = "done";
      run.currentStep = "Done";
      try {
        await writeProjectRecord(slug, url);
      } catch (err) {
        run.error = `Analysis finished but project registration failed: ${(err as Error).message}`;
      }
    } else {
      run.status = "error";
      run.error = `Analyzer exited with code ${code}`;
    }
    emitter.emit("status", run.status);
    emitter.emit("done");
  });

  return run;
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function writeProjectRecord(slug: string, url: string): Promise<void> {
  const outDir = path.join(PROJECTS_DIR, slug, "output");
  let pageCount = 1;
  try {
    const meta = JSON.parse(await fs.readFile(path.join(outDir, "metadata.json"), "utf-8"));
    pageCount = meta.pagesAnalyzed?.length ?? 1;
  } catch {
    // metadata.json missing is unexpected but non-fatal for project registration
  }
  const now = new Date().toISOString();
  await writeProjectMeta({
    slug,
    name: new URL(url).hostname.replace(/^www\./, ""),
    url,
    createdAt: now,
    updatedAt: now,
    favorite: false,
    archived: false,
    tags: [],
    pageCount,
  });
}
