"use client";

/**
 * src/components/ajustes/AnomalyRunner.tsx
 *
 * Al abrir la app (una vez por sesion, en el PC) pasa el detector de
 * anomalias. Si encuentra algo, avisa con un toast que lleva a Ajustes, donde
 * la tarjeta de Salud muestra el detalle. No pinta nada.
 */
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRepos, useDbControl } from "@/contexts/DatabaseProvider";
import { isMobileApp } from "@/lib/utils/platform";
import { ANOMALIES_KEY } from "@/hooks/useAnomalies";
import { splitDismissed } from "@/lib/utils/anomaly-dismiss";

export function AnomalyRunner() {
  const repos = useRepos();
  const { demoActive } = useDbControl();
  const router = useRouter();
  const qc = useQueryClient();
  const lanzado = useRef(false);

  useEffect(() => {
    if (lanzado.current || demoActive || isMobileApp()) return;
    // Un poco despues del arranque: que terminen antes las generaciones
    // automaticas (recurrentes, aportaciones) y la primera sync. La marca se
    // pone al disparar (no antes), para que un re-render que cancele este
    // temporizador no impida programar el siguiente.
    const timer = setTimeout(async () => {
      if (lanzado.current) return;
      lanzado.current = true;
      try {
        const todos = await repos.anomalies.detect();
        qc.setQueryData(ANOMALIES_KEY, todos);
        // Los descartados por el usuario no vuelven a avisar al arrancar.
        const avisos = splitDismissed(todos).activos;
        if (avisos.length === 0) return;
        toast.warning(
          avisos.length === 1
            ? "Se ha detectado un posible problema en los datos"
            : `Se han detectado ${avisos.length} posibles problemas en los datos`,
          {
            description: avisos[0]!.titulo,
            duration: 15_000,
            action: { label: "Ver", onClick: () => router.push("/ajustes") },
          },
        );
      } catch (e) {
        console.error("[anomalias] no se pudo pasar el detector", e);
      }
    }, 8_000);
    return () => clearTimeout(timer);
  }, [repos, demoActive, router, qc]);

  return null;
}
