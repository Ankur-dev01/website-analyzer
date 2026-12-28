"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Star, Trash2, Copy, MoreHorizontal, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import type { ProjectMeta } from "@/lib/projects";

export function ProjectTopbar({ slug, project }: { slug: string; project: ProjectMeta }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [favorite, setFavorite] = React.useState(project.favorite);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const toggleFavorite = async () => {
    setFavorite((f) => !f);
    await fetch(`/api/projects/${slug}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ favorite: !favorite }) });
    queryClient.invalidateQueries({ queryKey: ["projects"] });
  };

  const duplicate = async () => {
    const res = await fetch(`/api/projects/${slug}/duplicate`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    const json = await res.json();
    if (res.ok) {
      toast.success(`Duplicated as "${json.project.name}"`);
      router.push(`/projects/${json.project.slug}/overview`);
    } else {
      toast.error(json.error || "Failed to duplicate project");
    }
  };

  const doDelete = async () => {
    await fetch(`/api/projects/${slug}`, { method: "DELETE" });
    toast.success("Project deleted");
    router.push("/");
  };

  return (
    <header className="flex h-14 items-center justify-between border-b border-border px-6">
      <a href={project.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        {project.url} <ExternalLink className="h-3 w-3" />
      </a>
      <div className="flex items-center gap-1.5">
        <Button variant="ghost" size="icon" onClick={toggleFavorite}>
          <Star className={favorite ? "h-4 w-4 fill-amber-400 text-amber-400" : "h-4 w-4"} />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={duplicate}>
              <Copy className="h-3.5 w-3.5" /> Duplicate project
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setConfirmDelete(true)} className="text-destructive focus:bg-destructive/10">
              <Trash2 className="h-3.5 w-3.5" /> Delete project
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete "{project.name}"?</DialogTitle>
            <DialogDescription>This permanently deletes all reports, screenshots, and videos for this project. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="destructive" onClick={doDelete}>Delete</Button>
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
