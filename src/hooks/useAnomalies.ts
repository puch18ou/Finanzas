"use client";

/**
 * src/hooks/useAnomalies.ts — Avisos del detector de anomalias (AnomalyService),
 * separando los que el usuario ha descartado (ver utils/anomaly-dismiss).
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRepos } from "@/contexts/DatabaseProvider";
import {
  clearDismissed,
  dismissAnomaly,
  splitDismissed,
} from "@/lib/utils/anomaly-dismiss";

export const ANOMALIES_KEY = ["anomalies"] as const;

export function useAnomalies() {
  const repos = useRepos();
  const query = useQuery({
    queryKey: ANOMALIES_KEY,
    queryFn: () => repos.anomalies.detect(),
    // Son consultas baratas, pero no hace falta repetirlas a cada render.
    staleTime: 60_000,
  });
  // Contador para recalcular tras descartar/restaurar (localStorage no avisa).
  const [version, setVersion] = useState(0);

  const { activos, descartados } = useMemo(
    () => splitDismissed(query.data ?? []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query.data, version],
  );

  return {
    cargado: query.data !== undefined,
    activos,
    descartados,
    descartar: (clave: string) => {
      dismissAnomaly(clave);
      setVersion((v) => v + 1);
    },
    restaurar: () => {
      clearDismissed();
      setVersion((v) => v + 1);
    },
  };
}
