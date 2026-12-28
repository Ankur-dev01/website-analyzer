"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import { Copy, Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

function extractHeadings(markdown: string): Array<{ text: string; depth: number; slug: string }> {
  const lines = markdown.split("\n");
  const headings: Array<{ text: string; depth: number; slug: string }> = [];
  for (const line of lines) {
    const m = line.match(/^(#{1,3})\s+(.*)$/);
    if (m) {
      const text = m[2].replace(/[*_`]/g, "").trim();
      const slug = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      headings.push({ text, depth: m[1].length, slug });
    }
  }
  return headings;
}

export function MarkdownViewer({ markdown, filename }: { markdown: string; filename: string }) {
  const [query, setQuery] = React.useState("");
  const headings = React.useMemo(() => extractHeadings(markdown), [markdown]);

  const copyAll = async () => {
    await navigator.clipboard.writeText(markdown);
    toast.success("Copied markdown to clipboard");
  };

  const download = () => {
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scrollTo = (slug: string) => {
    document.getElementById(slug)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_1fr]">
      <div className="hidden lg:block">
        <div className="sticky top-6 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search headings…" className="h-8 pl-8 text-xs" />
          </div>
          <nav className="space-y-0.5 text-xs">
            {headings
              .filter((h) => h.text.toLowerCase().includes(query.toLowerCase()))
              .map((h) => (
                <button
                  key={h.slug}
                  onClick={() => scrollTo(h.slug)}
                  className="block w-full truncate rounded px-2 py-1 text-left text-muted-foreground hover:bg-secondary hover:text-foreground"
                  style={{ paddingLeft: `${(h.depth - 1) * 10 + 8}px` }}
                >
                  {h.text}
                </button>
              ))}
          </nav>
        </div>
      </div>

      <div className="min-w-0">
        <div className="mb-4 flex justify-end gap-2">
          <Button size="sm" variant="outline" className="gap-1.5" onClick={copyAll}>
            <Copy className="h-3.5 w-3.5" /> Copy
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={download}>
            <Download className="h-3.5 w-3.5" /> Export .md
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => window.print()}>
            Export PDF
          </Button>
        </div>
        <article className="prose prose-sm max-w-none dark:prose-invert prose-headings:scroll-mt-6 prose-pre:bg-secondary prose-pre:text-foreground">
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug, rehypeHighlight]}>
            {markdown}
          </ReactMarkdown>
        </article>
      </div>
    </div>
  );
}
