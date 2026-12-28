"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Star, Archive, Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ProjectMeta } from "@/lib/projects";

export function ProjectCard({ project, index = 0 }: { project: ProjectMeta; index?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: index * 0.04 }}>
      <Link
        href={`/projects/${project.slug}/overview`}
        className="group block overflow-hidden rounded-xl border border-border bg-card transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/5"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/projects/${project.slug}/file/screenshots/home-desktop-viewport.png`}
            alt={`${project.name} screenshot`}
            className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
            onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
          />
          {project.favorite && (
            <div className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 backdrop-blur-sm">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            </div>
          )}
        </div>
        <div className="p-4">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h3 className="truncate text-sm font-semibold">{project.name}</h3>
            {project.archived && <Archive className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
          </div>
          <div className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
            <Globe className="h-3 w-3" />
            <span className="truncate">{project.url.replace(/^https?:\/\//, "")}</span>
          </div>
          {project.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {project.tags.slice(0, 3).map((t) => (
                <Badge key={t} variant="secondary" className={cn("text-[10px]")}>
                  {t}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </Link>
    </motion.div>
  );
}
