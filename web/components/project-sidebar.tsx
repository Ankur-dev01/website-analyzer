"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Camera, Type, Palette, Ruler, LayoutGrid, Component, MousePointerClick, FormInput,
  Image as ImageIcon, Wand2, Eye, Smartphone, Accessibility, Package, SlidersHorizontal, Sparkles,
  Terminal, Download, Settings, MessagesSquare, ArrowLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { group: "Report", items: [
    { href: "overview", label: "Overview", icon: LayoutDashboard },
    { href: "screenshots", label: "Screenshots", icon: Camera },
    { href: "typography", label: "Typography", icon: Type },
    { href: "colors", label: "Colors", icon: Palette },
    { href: "spacing", label: "Spacing", icon: Ruler },
    { href: "layout", label: "Layout", icon: LayoutGrid },
  ]},
  { group: "Structure", items: [
    { href: "components", label: "Components", icon: Component },
    { href: "buttons", label: "Buttons", icon: MousePointerClick },
    { href: "forms", label: "Forms", icon: FormInput },
    { href: "assets", label: "Assets", icon: ImageIcon },
  ]},
  { group: "Motion & UX", items: [
    { href: "motion", label: "Motion Timeline", icon: Wand2 },
    { href: "hierarchy", label: "Visual Hierarchy", icon: Eye },
    { href: "responsive", label: "Responsive", icon: Smartphone },
    { href: "accessibility", label: "Accessibility", icon: Accessibility },
  ]},
  { group: "System", items: [
    { href: "libraries", label: "Libraries", icon: Package },
    { href: "tokens", label: "Design Tokens", icon: SlidersHorizontal },
  ]},
  { group: "AI", items: [
    { href: "summary", label: "AI Design Summary", icon: Sparkles },
    { href: "prompt", label: "Prompt Generator", icon: Terminal },
    { href: "chat", label: "AI Chat", icon: MessagesSquare },
  ]},
  { group: "Manage", items: [
    { href: "downloads", label: "Downloads", icon: Download },
  ]},
];

export function ProjectSidebar({ slug, projectName }: { slug: string; projectName: string }) {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-border bg-card/40">
      <div className="flex items-center gap-2 px-4 py-4">
        <Link href="/" className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{projectName}</div>
          <div className="text-[11px] text-muted-foreground">Design Intelligence</div>
        </div>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
        {NAV.map((group) => (
          <div key={group.group}>
            <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{group.group}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const href = `/projects/${slug}/${item.href}`;
                const active = pathname === href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={href}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors",
                      active ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-border p-3">
        <Link href="/settings" className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">
          <Settings className="h-3.5 w-3.5" /> Settings
        </Link>
      </div>
    </aside>
  );
}
