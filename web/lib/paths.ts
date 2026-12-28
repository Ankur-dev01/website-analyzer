import path from "node:path";

// The web app runs with its cwd at web/, and the analyzer engine + shared
// projects/ storage live one level up in the repo root.
export const REPO_ROOT = path.resolve(process.cwd(), "..");
export const PROJECTS_DIR = path.join(REPO_ROOT, "projects");
export const ANALYZER_CLI = path.join(REPO_ROOT, "dist", "cli.js");
export const ANALYZER_RUNS_DIR = path.join(REPO_ROOT, "projects", ".runs");
export const SETTINGS_FILE = path.join(REPO_ROOT, "projects", ".settings.json");
