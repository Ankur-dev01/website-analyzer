"use client";

import * as React from "react";
import { Copy, Check } from "lucide-react";
import { toast } from "sonner";

function hexToRgb(hex: string): string {
  const clean = hex.replace("#", "");
  if (clean.length < 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

export function ColorSwatch({ hex, occurrences, usedAs, role }: { hex: string; occurrences?: number; usedAs?: string[]; role?: string }) {
  const [copiedHex, setCopiedHex] = React.useState(false);

  const copy = async (value: string, isHex: boolean) => {
    await navigator.clipboard.writeText(value);
    toast.success(`Copied ${value}`);
    if (isHex) {
      setCopiedHex(true);
      setTimeout(() => setCopiedHex(false), 1200);
    }
  };

  return (
    <div className="group overflow-hidden rounded-xl border border-border">
      <button onClick={() => copy(hex, true)} className="relative block h-20 w-full transition-transform group-hover:scale-[1.02]" style={{ background: hex }}>
        <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
          {copiedHex ? <Check className="h-4 w-4 text-white drop-shadow" /> : <Copy className="h-4 w-4 text-white drop-shadow" />}
        </span>
      </button>
      <div className="space-y-1 p-2.5">
        <div className="flex items-center justify-between">
          <button onClick={() => copy(hex, false)} className="font-mono text-xs hover:underline">{hex}</button>
          {role && <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] capitalize text-muted-foreground">{role}</span>}
        </div>
        <button onClick={() => copy(hexToRgb(hex), false)} className="block font-mono text-[10px] text-muted-foreground hover:underline">
          {hexToRgb(hex)}
        </button>
        {occurrences !== undefined && <div className="text-[10px] text-muted-foreground">{occurrences} occurrence{occurrences === 1 ? "" : "s"}{usedAs?.length ? ` · ${usedAs.join(", ")}` : ""}</div>}
      </div>
    </div>
  );
}
