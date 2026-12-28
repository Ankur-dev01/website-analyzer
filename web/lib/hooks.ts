"use client";

import { useQuery } from "@tanstack/react-query";
import type { ProjectDataResponse } from "./types";

export function useProjectData(slug: string) {
  return useQuery<ProjectDataResponse>({
    queryKey: ["project-data", slug],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${slug}/data`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load project data");
      }
      return res.json();
    },
  });
}

export function fileUrl(slug: string, relPath: string): string {
  return `/api/projects/${slug}/file/${relPath}`;
}

export function useProjectText(slug: string, filename: string) {
  return useQuery<string>({
    queryKey: ["project-text", slug, filename],
    queryFn: async () => {
      const res = await fetch(fileUrl(slug, filename));
      if (!res.ok) throw new Error(`${filename} not found`);
      return res.text();
    },
  });
}

/** The analyzer engine stores absolute filesystem paths in its JSON output (screenshots, videos);
 * this converts one of those back to a path relative to the project's output/ dir for the file API. */
export function toOutputRelPath(absPath: string): string {
  const normalized = absPath.replace(/\\/g, "/");
  const idx = normalized.lastIndexOf("/output/");
  return idx >= 0 ? normalized.slice(idx + "/output/".length) : normalized;
}
