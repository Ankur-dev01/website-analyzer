import { promises as fs } from "node:fs";
import path from "node:path";
import { PROJECTS_DIR } from "./paths";

export interface ProjectMeta {
  slug: string;
  name: string;
  url: string;
  createdAt: string;
  updatedAt: string;
  favorite: boolean;
  archived: boolean;
  tags: string[];
  pageCount: number;
}

export function slugifyName(input: string): string {
  const s = input
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return s || "site";
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

export async function ensureProjectsDir(): Promise<void> {
  await fs.mkdir(PROJECTS_DIR, { recursive: true });
}

export async function listProjects(): Promise<ProjectMeta[]> {
  await ensureProjectsDir();
  const entries = await fs.readdir(PROJECTS_DIR, { withFileTypes: true });
  const projects: ProjectMeta[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const metaPath = path.join(PROJECTS_DIR, entry.name, "project.json");
    if (!(await pathExists(metaPath))) continue;
    try {
      const raw = await fs.readFile(metaPath, "utf-8");
      projects.push(JSON.parse(raw));
    } catch {
      // skip corrupted project metadata
    }
  }
  return projects.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function getProjectMeta(slug: string): Promise<ProjectMeta | null> {
  const metaPath = path.join(PROJECTS_DIR, slug, "project.json");
  if (!(await pathExists(metaPath))) return null;
  return JSON.parse(await fs.readFile(metaPath, "utf-8"));
}

export async function writeProjectMeta(meta: ProjectMeta): Promise<void> {
  const dir = path.join(PROJECTS_DIR, meta.slug);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "project.json"), JSON.stringify(meta, null, 2), "utf-8");
}

export async function updateProjectMeta(slug: string, patch: Partial<ProjectMeta>): Promise<ProjectMeta | null> {
  const current = await getProjectMeta(slug);
  if (!current) return null;
  const updated = { ...current, ...patch, updatedAt: new Date().toISOString() };
  await writeProjectMeta(updated);
  return updated;
}

export async function deleteProject(slug: string): Promise<void> {
  await fs.rm(path.join(PROJECTS_DIR, slug), { recursive: true, force: true });
}

export async function duplicateProject(slug: string, newName?: string): Promise<ProjectMeta | null> {
  const original = await getProjectMeta(slug);
  if (!original) return null;
  let newSlug = slugifyName(newName || `${original.name}-copy`);
  let n = 2;
  while (await pathExists(path.join(PROJECTS_DIR, newSlug))) {
    newSlug = `${slugifyName(newName || `${original.name}-copy`)}-${n}`;
    n++;
  }
  await fs.cp(path.join(PROJECTS_DIR, slug), path.join(PROJECTS_DIR, newSlug), { recursive: true });
  const now = new Date().toISOString();
  const copy: ProjectMeta = { ...original, slug: newSlug, name: newName || `${original.name} Copy`, createdAt: now, updatedAt: now, favorite: false };
  await writeProjectMeta(copy);
  return copy;
}

function projectOutputDir(slug: string): string {
  return path.join(PROJECTS_DIR, slug, "output");
}

export async function readProjectJson<T = unknown>(slug: string, filename: string): Promise<T | null> {
  const p = path.join(projectOutputDir(slug), filename);
  if (!(await pathExists(p))) return null;
  try {
    return JSON.parse(await fs.readFile(p, "utf-8"));
  } catch {
    return null;
  }
}

export async function readProjectText(slug: string, filename: string): Promise<string | null> {
  const p = path.join(projectOutputDir(slug), filename);
  if (!(await pathExists(p))) return null;
  return fs.readFile(p, "utf-8");
}

export interface OutputFileEntry {
  relPath: string;
  size: number;
  ext: string;
}

export async function listOutputFiles(slug: string): Promise<OutputFileEntry[]> {
  const root = projectOutputDir(slug);
  if (!(await pathExists(root))) return [];
  const results: OutputFileEntry[] = [];

  async function walk(dir: string) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else {
        const stat = await fs.stat(full);
        results.push({ relPath: path.relative(root, full).split(path.sep).join("/"), size: stat.size, ext: path.extname(entry.name).slice(1) });
      }
    }
  }

  await walk(root);
  return results.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

export function resolveOutputFile(slug: string, relPath: string): string {
  const root = projectOutputDir(slug);
  const resolved = path.join(root, relPath);
  // Prevent path traversal outside the project's output directory.
  if (!resolved.startsWith(root)) throw new Error("Invalid path");
  return resolved;
}

export { projectOutputDir };
