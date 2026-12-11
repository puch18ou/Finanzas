"use client";

/**
 * src/hooks/useAnomalies.ts — Avisos del detector de anomalias (AnomalyService).
 */
import { useQuery } from "@tanstack/react-query";
import { useRepos } from "@/contexts/DatabaseProvider";

export const ANOMALIES_KEY = ["anomalies"] as const;

export function useAnomalies() {
  const repos = useRepos();
  return useQuery({
    queryKey: ANOMALIES_KEY,
    queryFn: () => repos.anomalies.detect(),
    // Son consultas baratas, pero no hace falta repetirlas a cada render.
    staleTime: 60_000,
  });
}
