"use client";

/**
 * src/components/backup/AutoBackupRunner.tsx
 *
 * Al abrir la app (una vez por sesion) crea la copia de seguridad del dia si
 * aun no existe. Best-effort y silencioso. Rotacion y compresion las maneja
 * local-backup-service. Si hay carpeta externa configurada (PC), deja ahi
 * tambien la copia del dia. No pinta nada. Se monta dentro de DatabaseReady.
 */

import { useEffect, useRef } from "react";
import { useRepos, useDbControl } from "@/contexts/DatabaseProvider";
import { useAuth } from "@/contexts/AuthProvider";
import {
  EmptyBackupError,
  createDailyBackup,
  todayBackupExists,
  isTauriRuntime,
} from "@/lib/services/local-backup-service";
import { ensureExternalBackupToday } from "@/lib/services/external-backup-service";
import { recordHealthError, clearHealthError } from "@/lib/utils/health-log";
import { useQueryClient } from "@tanstack/react-query";

export function AutoBackupRunner() {
  const repos = useRepos();
  const { user } = useAuth();
  // Durante el DEMO la BD activa es la de ejemplo: no queremos que la copia
  // diaria guarde datos de ejemplo en lugar de los reales.
  const { demoActive } = useDbControl();
  const lanzado = useRef(false);
  const qc = useQueryClient();

  useEffect(() => {
    if (lanzado.current) return;
    if (demoActive) return;
    if (!isTauriRuntime()) return;
    if (!user) return;
    lanzado.current = true;

    const userId = user.id;
    (async () => {
      try {
        // Una copia por dia y POR USUARIO: si ya existe la de hoy, no re-exportamos.
        if (!(await todayBackupExists(userId))) {
          await createDailyBackup(repos.backup, userId);
        }
      } catch (e) {
        // Base vacia: no se guarda a proposito (no desplaza copias buenas).
        if (!(e instanceof EmptyBackupError)) {
          console.error("[backup] no se pudo crear la copia diaria", e);
        }
      }
      // Copia en la carpeta EXTERNA (OneDrive/Drive), si esta configurada en
      // este PC. Si falla (carpeta desconectada...), se ve en Salud.
      try {
        if (await ensureExternalBackupToday(repos.backup, userId)) {
          qc.invalidateQueries({ queryKey: ["externalBackup"] });
        }
        clearHealthError("externalBackup");
      } catch (e) {
        if (e instanceof EmptyBackupError) return;
        console.error("[backup] no se pudo crear la copia externa", e);
        recordHealthError("externalBackup", e);
      }
    })();
  }, [repos, user, demoActive, qc]);

  return null;
}
