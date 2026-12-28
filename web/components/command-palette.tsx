"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { useQuery } from "@tanstack/react-query";
import { LayoutGrid, Palette, Type, Sparkles, GitCompare, Settings, Home, Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProjectSummary {
  slug: string;
  name: string;
  url: string;
}

export function CommandPalette() {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();

  const { data: projects } = useQuery<ProjectSummary[]>({
    queryKey: ["command-palette-projects"],
    queryFn: async () => {
      const res = await fetch("/api/projects");
      if (!res.ok) return [];
      const json = await res.json();
      return json.projects ?? [];
    },
    enabled: open,
  });

  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const go = (path: string) => {
    setOpen(false);
    router.push(path);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 pt-[15vh] backdrop-blur-sm animate-fade-in" onClick={() => setOpen(false)}>
      <div className="w-full max-w-xl animate-slide-up" onClick={(e) => e.stopPropagation()}>
        <Command className="overflow-hidden rounded-xl border border-border bg-popover shadow-2xl" shouldFilter>
          <div className="flex items-center gap-2 border-b border-border px-4">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Command.Input autoFocus placeholder="Search projects, pages, actions…" className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </div>
          <Command.List className="max-h-80 overflow-y-auto p-2">
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">No results found.</Command.Empty>

            <Command.Group heading="Navigate" className={groupClass}>
              <Item icon={<Home className="h-4 w-4" />} onSelect={() => go("/")}>Home</Item>
              <Item icon={<GitCompare className="h-4 w-4" />} onSelect={() => go("/compare")}>Compare Two Websites</Item>
              <Item icon={<Settings className="h-4 w-4" />} onSelect={() => go("/settings")}>Settings</Item>
            </Command.Group>

            {projects && projects.length > 0 && (
              <Command.Group heading="Projects" className={groupClass}>
                {projects.map((p) => (
                  <Item key={p.slug} icon={<LayoutGrid className="h-4 w-4" />} onSelect={() => go(`/projects/${p.slug}/overview`)}>
                    {p.name}
                    <span className="ml-auto text-xs text-muted-foreground">{p.url}</span>
                  </Item>
                ))}
              </Command.Group>
            )}

            {projects && projects.length > 0 && (
              <Command.Group heading="Jump to report" className={groupClass}>
                {[
                  { label: "Typography", icon: <Type className="h-4 w-4" />, path: "typography" },
                  { label: "Colors", icon: <Palette className="h-4 w-4" />, path: "colors" },
                  { label: "AI Design Summary", icon: <Sparkles className="h-4 w-4" />, path: "summary" },
                ].map((item) => (
                  <Item key={item.path} icon={item.icon} onSelect={() => go(`/projects/${projects[0].slug}/${item.path}`)}>
                    {item.label} <span className="ml-auto text-xs text-muted-foreground">in {projects[0].name}</span>
                  </Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}

const groupClass = "px-2 py-1.5 text-xs font-medium text-muted-foreground [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1";

function Item({ children, icon, onSelect }: { children: React.ReactNode; icon: React.ReactNode; onSelect: () => void }) {
  return (
    <Command.Item
      onSelect={onSelect}
      className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm data-[selected=true]:bg-secondary")}
    >
      {icon}
      {children}
    </Command.Item>
  );
}
