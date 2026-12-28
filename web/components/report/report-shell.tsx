"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { useProjectData } from "@/lib/hooks";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProjectDataResponse } from "@/lib/types";

export function ReportPage({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: (data: ProjectDataResponse, slug: string) => React.ReactNode;
}) {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading, error } = useProjectData(slug);

  return (
    <div className="pb-16">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mb-8">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </motion.div>

      {isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}

      {!isLoading && error && (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-16 text-center">
          <AlertTriangle className="h-5 w-5 text-muted-foreground" />
          <p className="text-sm font-medium">Couldn't load this report</p>
          <p className="text-xs text-muted-foreground">{(error as Error).message}</p>
        </div>
      )}

      {!isLoading && data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 0.1 }}>
          {children(data, slug)}
        </motion.div>
      )}
    </div>
  );
}
