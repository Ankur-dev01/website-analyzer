"use client";

import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from "recharts";

export function ScoreRadar({ scores }: { scores: Record<string, number | string> }) {
  const data = Object.entries(scores)
    .filter(([k, v]) => k !== "confidence" && typeof v === "number")
    .map(([key, value]) => ({ metric: labelize(key), value: value as number }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <RadarChart data={data} outerRadius="75%">
        <PolarGrid stroke="hsl(var(--border))" />
        <PolarAngleAxis dataKey="metric" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
        <Radar dataKey="value" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.25} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

function labelize(key: string): string {
  const map: Record<string, string> = { overallDesign: "Overall Design", overallUx: "Overall UX" };
  return map[key] ?? key[0].toUpperCase() + key.slice(1);
}
