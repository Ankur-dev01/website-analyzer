"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function AnalyzeForm({ compact = false }: { compact?: boolean }) {
  const [url, setUrl] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const router = useRouter();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    try {
      const normalized = /^https?:\/\//.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: normalized }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to start analysis");
      router.push(`/analyze/${json.runId}`);
    } catch (err) {
      toast.error((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <motion.form
      onSubmit={submit}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={compact ? "flex w-full max-w-md gap-2" : "flex w-full max-w-xl flex-col gap-3 sm:flex-row"}
    >
      <Input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://example.com"
        className={compact ? "h-10" : "h-12 flex-1 text-base"}
        disabled={loading}
      />
      <Button type="submit" size={compact ? "default" : "lg"} disabled={loading} className="shrink-0 gap-2">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {loading ? "Starting…" : "Analyze Website"}
      </Button>
    </motion.form>
  );
}
