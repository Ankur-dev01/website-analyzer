"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Sparkles, LayoutGrid, ImageIcon, FileText, Search, GitCompare, Settings, Command } from "lucide-react";
import Link from "next/link";
import { AnalyzeForm } from "@/components/analyze-form";
import { ProjectCard } from "@/components/project-card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProjectMeta } from "@/lib/projects";

export default function HomePage() {
  const [query, setQuery] = React.useState("");

  const { data, isLoading } = useQuery<{ projects: ProjectMeta[] }>({
    queryKey: ["projects"],
    queryFn: async () => (await fetch("/api/projects")).json(),
  });

  const projects = data?.projects ?? [];
  const filtered = query.trim()
    ? projects.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()) || p.url.toLowerCase().includes(query.toLowerCase()) || p.tags.some((t) => t.includes(query.toLowerCase())))
    : projects;

  const totalPages = projects.reduce((sum, p) => sum + p.pageCount, 0);
  const totalFavorites = projects.filter((p) => p.favorite).length;

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-primary" />
          AI Design Intelligence Studio
        </div>
        <div className="flex items-center gap-3">
          <Link href="/compare">
            <Button variant="ghost" size="sm" className="gap-2">
              <GitCompare className="h-3.5 w-3.5" /> Compare
            </Button>
          </Link>
          <Link href="/settings">
            <Button variant="ghost" size="sm" className="gap-2">
              <Settings className="h-3.5 w-3.5" /> Settings
            </Button>
          </Link>
          <Button variant="outline" size="sm" className="gap-2 text-xs text-muted-foreground" onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}>
            <Command className="h-3 w-3" /> K
          </Button>
        </div>
      </header>

      <section className="mx-auto flex max-w-3xl flex-col items-center px-6 pb-16 pt-16 text-center">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-xs text-muted-foreground">
            <Sparkles className="h-3 w-3 text-primary" /> Understand any website's design system in minutes
          </div>
          <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Turn any website into a<br />complete design intelligence report
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-balance text-muted-foreground">
            Typography, color, motion, hierarchy, components, and an AI-written design summary — fully explorable, nothing left as raw JSON.
          </p>
        </motion.div>

        <div className="mt-8 flex justify-center">
          <AnalyzeForm />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard icon={<LayoutGrid className="h-4 w-4" />} label="Projects" value={projects.length} />
          <StatCard icon={<ImageIcon className="h-4 w-4" />} label="Pages analyzed" value={totalPages} />
          <StatCard icon={<Sparkles className="h-4 w-4" />} label="Favorites" value={totalFavorites} />
          <StatCard icon={<FileText className="h-4 w-4" />} label="Reports generated" value={projects.length * 9} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">Recent Analyses</h2>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input placeholder="Search projects…" className="pl-8" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[16/10] w-full rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState hasQuery={!!query.trim()} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p, i) => (
              <ProjectCard key={p.slug} project={p} index={i} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function EmptyState({ hasQuery }: { hasQuery: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
        <Sparkles className="h-5 w-5 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium">{hasQuery ? "No projects match your search" : "No analyses yet"}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hasQuery ? "Try a different search term." : "Analyze a website above to create your first project."}</p>
    </div>
  );
}
