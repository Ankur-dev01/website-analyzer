"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, GitCompare } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, CartesianGrid, Tooltip, Legend } from "recharts";
import type { ProjectDataResponse } from "@/lib/types";
import type { ProjectMeta } from "@/lib/projects";

function useProject(slug: string | null) {
  return useQuery<ProjectDataResponse>({
    queryKey: ["project-data", slug],
    queryFn: async () => (await fetch(`/api/projects/${slug}/data`)).json(),
    enabled: !!slug,
  });
}

export default function ComparePage() {
  const { data: projectsData } = useQuery<{ projects: ProjectMeta[] }>({
    queryKey: ["projects"],
    queryFn: async () => (await fetch("/api/projects")).json(),
  });
  const projects = projectsData?.projects ?? [];

  const [slugA, setSlugA] = React.useState<string | null>(null);
  const [slugB, setSlugB] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!slugA && projects[0]) setSlugA(projects[0].slug);
    if (!slugB && projects[1]) setSlugB(projects[1].slug);
  }, [projects, slugA, slugB]);

  const { data: a } = useProject(slugA);
  const { data: b } = useProject(slugB);

  const scoreData = a && b
    ? (["modernity", "premium", "creativity", "consistency", "accessibility", "overallDesign", "overallUx"] as const).map((k) => ({
        metric: k,
        [a.project.name]: a.home.designScores[k],
        [b.project.name]: b.home.designScores[k],
      }))
    : [];

  const componentsA = new Set((a?.home.components ?? []).map((c: any) => c.type));
  const componentsB = new Set((b?.home.components ?? []).map((c: any) => c.type));
  const shared = [...componentsA].filter((c) => componentsB.has(c));
  const onlyA = [...componentsA].filter((c) => !componentsB.has(c));
  const onlyB = [...componentsB].filter((c) => !componentsA.has(c));

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <Link href="/" className="mb-6 flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </Link>
      <div className="mb-6 flex items-center gap-2">
        <GitCompare className="h-5 w-5" />
        <h1 className="text-xl font-semibold tracking-tight">Compare Two Websites</h1>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ProjectPicker label="Website A" projects={projects} value={slugA} onChange={setSlugA} />
        <ProjectPicker label="Website B" projects={projects} value={slugB} onChange={setSlugB} />
      </div>

      {a && b && (
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Design Scores</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={scoreData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="metric" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey={a.project.name} fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey={b.project.name} fill="hsl(280 70% 60%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CompareCard title="Typography" a={a} b={b} render={(d) => d.home.typography.fontFamilies.slice(0, 3).map((f: any) => f.family.split(",")[0]).join(", ") || "n/a"} />
            <CompareCard title="Motion Pace" a={a} b={b} render={(d) => d.home.motionTimeline?.motionPhilosophy?.pace ?? "n/a"} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PaletteCard title={a.project.name} data={a} />
            <PaletteCard title={b.project.name} data={b} />
          </div>

          <Card>
            <CardHeader><CardTitle>Component Design DNA</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <div className="mb-2 text-xs font-semibold text-muted-foreground">Shared</div>
                <div className="flex flex-wrap gap-1.5">{shared.map((c) => <Badge key={c} variant="secondary">{c}</Badge>)}</div>
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold text-muted-foreground">Only {a.project.name}</div>
                <div className="flex flex-wrap gap-1.5">{onlyA.map((c) => <Badge key={c}>{c}</Badge>)}</div>
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold text-muted-foreground">Only {b.project.name}</div>
                <div className="flex flex-wrap gap-1.5">{onlyB.map((c) => <Badge key={c}>{c}</Badge>)}</div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {(!a || !b) && projects.length < 2 && (
        <p className="text-sm text-muted-foreground">You need at least two analyzed projects to compare.</p>
      )}
    </div>
  );
}

function ProjectPicker({ label, projects, value, onChange }: { label: string; projects: ProjectMeta[]; value: string | null; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</label>
      <Select value={value ?? undefined} onValueChange={onChange}>
        <SelectTrigger><SelectValue placeholder="Choose a project" /></SelectTrigger>
        <SelectContent>
          {projects.map((p) => <SelectItem key={p.slug} value={p.slug}>{p.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function CompareCard({ title, a, b, render }: { title: string; a: ProjectDataResponse; b: ProjectDataResponse; render: (d: ProjectDataResponse) => string }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div><span className="text-muted-foreground">{a.project.name}: </span>{render(a)}</div>
        <div><span className="text-muted-foreground">{b.project.name}: </span>{render(b)}</div>
      </CardContent>
    </Card>
  );
}

function PaletteCard({ title, data }: { title: string; data: ProjectDataResponse }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title} Palette</CardTitle></CardHeader>
      <CardContent className="flex flex-wrap gap-1.5">
        {data.home.colors.ranked.slice(0, 10).map((c: any) => (
          <div key={c.hex} className="h-8 w-8 rounded-md border border-border" style={{ background: c.hex }} title={c.hex} />
        ))}
      </CardContent>
    </Card>
  );
}
