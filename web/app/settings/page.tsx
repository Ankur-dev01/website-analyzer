"use client";

import * as React from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [anthropicKey, setAnthropicKey] = React.useState("");
  const [openaiKey, setOpenaiKey] = React.useState("");
  const [geminiKey, setGeminiKey] = React.useState("");
  const [maxPages, setMaxPages] = React.useState(15);
  const [maxDepth, setMaxDepth] = React.useState(2);
  const [saved, setSaved] = React.useState(false);

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await fetch("/api/settings")).json(),
  });

  React.useEffect(() => {
    if (settings?.crawler) {
      setMaxPages(settings.crawler.maxPages);
      setMaxDepth(settings.crawler.maxDepth);
    }
  }, [settings]);

  const save = async () => {
    await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        theme,
        apiKeys: { anthropic: anthropicKey, openai: openaiKey, gemini: geminiKey },
        crawler: { maxPages, maxDepth },
      }),
    });
    setAnthropicKey("");
    setOpenaiKey("");
    setGeminiKey("");
    setSaved(true);
    toast.success("Settings saved");
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <Link href="/" className="mb-6 flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </Link>
      <h1 className="mb-6 text-xl font-semibold tracking-tight">Settings</h1>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Theme</CardTitle>
            <CardDescription>Choose how AI Design Intelligence Studio looks.</CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>API Keys</CardTitle>
            <CardDescription>
              Stored locally in <code className="rounded bg-secondary px-1 py-0.5">projects/.settings.json</code>, used only by this app's
              server to call each provider. Only Anthropic (Claude) is currently wired up for AI Chat and Vision analysis — OpenAI/Gemini
              keys are saved for future use but not yet called by any feature.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <KeyField label="Anthropic" configured={settings?.apiKeysConfigured?.anthropic} value={anthropicKey} onChange={setAnthropicKey} />
            <KeyField label="OpenAI" configured={settings?.apiKeysConfigured?.openai} value={openaiKey} onChange={setOpenaiKey} />
            <KeyField label="Gemini" configured={settings?.apiKeysConfigured?.gemini} value={geminiKey} onChange={setGeminiKey} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Analysis Defaults</CardTitle>
            <CardDescription>Applied to new analyses started from the home page.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Max pages to crawl</label>
              <Input type="number" min={1} max={50} value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Crawl depth</label>
              <Input type="number" min={0} max={5} value={maxDepth} onChange={(e) => setMaxDepth(Number(e.target.value))} />
            </div>
          </CardContent>
        </Card>

        <Button onClick={save} className="gap-2">
          {saved && <Check className="h-4 w-4" />}
          Save Settings
        </Button>
      </div>
    </div>
  );
}

function KeyField({ label, configured, value, onChange }: { label: string; configured?: boolean; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <label className="text-xs font-medium text-muted-foreground">{label}</label>
        {configured && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-500">Configured</span>}
      </div>
      <Input type="password" placeholder={configured ? "•••••••••••••••• (leave blank to keep)" : "sk-..."} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
