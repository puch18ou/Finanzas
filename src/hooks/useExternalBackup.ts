"use client";

/**
 * src/hooks/useExternalBackup.ts
 *
 * Copia de seguridad en carpeta EXTERNA (OneDrive / Google Drive Desktop):
 * carpeta configurada en este PC, ultima copia, elegir carpeta y copiar ahora.
 * Ver external-backup-service.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRepos } from "@/contexts/DatabaseProvider";
import { useAuth } from "@/contexts/AuthProvider";
import {
  ensureExternalBackupToday,
  externalBackupSupported,
  getExternalBackupDir,
  latestExternalBackup,
  setExternalBackupDir,
  writeExternalBackup,
  type ExternalBackupInfo,
} from "@/lib/services/external-backup-service";
import { clearHealthError, recordHealthError } from "@/lib/utils/health-log";

export const EXTERNAL_BACKUP_KEY = ["externalBackup"] as const;

type Estado = {
  dir: string | null;
  latest: ExternalBackupInfo | null;
  /** Error al leer la carpeta (p. ej. desconectada). */
  error: string | null;
};

function mensaje(e: unknown): string {
  return e instanceof Error ? e.message : String(e ?? "error");
}

export function useExternalBackup() {
  const repos = useRepos();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const qc = useQueryClient();
  const supported = externalBackupSupported();

  const estado = useQuery<Estado>({
    queryKey: [...EXTERNAL_BACKUP_KEY, userId],
    enabled: !!userId && supported,
    queryFn: async () => {
      const dir = userId ? getExternalBackupDir(userId) : null;
      if (!userId || !dir) return { dir: null, latest: null, error: null };
      try {
        return { dir, latest: await latestExternalBackup(userId), error: null };
      } catch (e) {
        return { dir, latest: null, error: mensaje(e) };
      }
    },
  });

  const refrescar = () => qc.invalidateQueries({ queryKey: EXTERNAL_BACKUP_KEY });

  const backupNow = useMutation({
    mutationFn: () => {
      if (!userId) throw new Error("No hay sesion iniciada.");
      return writeExternalBackup(repos.backup, userId);
    },
    onSuccess: (ruta) => {
      clearHealthError("externalBackup");
      refrescar();
      toast.success("Copia guardada en la carpeta externa", { description: ruta });
    },
    onError: (e) => {
      recordHealthError("externalBackup", e);
      refrescar();
      toast.error(`No se pudo guardar la copia externa: ${mensaje(e)}`);
    },
  });

  // Al elegir carpeta: copia SOLO si aun no tiene la de hoy. Si la carpeta ya
  // trae copias (otro equipo, o la misma carpeta de antes), no se pisa la de
  // hoy con la de este equipo sin que el usuario lo pida ("Copiar ahora").
  const copyIfMissing = useMutation({
    mutationFn: () => {
      if (!userId) throw new Error("No hay sesion iniciada.");
      return ensureExternalBackupToday(repos.backup, userId);
    },
    onSuccess: (escrita) => {
      clearHealthError("externalBackup");
      refrescar();
      toast.success(
        escrita
          ? "Carpeta guardada y copia de hoy creada"
          : "Carpeta guardada (ya tenia la copia de hoy)",
      );
    },
    onError: (e) => {
      refrescar();
      toast.error(`Carpeta guardada, pero no se pudo copiar: ${mensaje(e)}`);
    },
  });

  /** Abre el selector de carpeta; si se elige una, la guarda y copia si falta. */
  const chooseDir = useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error("No hay sesion iniciada.");
      const { open } = await import("@tauri-apps/plugin-dialog");
      const elegida = await open({
        directory: true,
        multiple: false,
        title: "Carpeta para la copia de seguridad externa",
        defaultPath: estado.data?.dir ?? undefined,
      });
      if (typeof elegida !== "string") return null;
      setExternalBackupDir(userId, elegida);
      return elegida;
    },
    onSuccess: (dir) => {
      if (!dir) return;
      refrescar();
      copyIfMissing.mutate();
    },
    onError: (e) => toast.error(`No se pudo elegir la carpeta: ${mensaje(e)}`),
  });

  const clearDir = () => {
    if (!userId) return;
    setExternalBackupDir(userId, null);
    clearHealthError("externalBackup");
    refrescar();
    toast.success("Copia externa desactivada en este equipo");
  };

  return {
    supported,
    dir: estado.data?.dir ?? null,
    latest: estado.data?.latest ?? null,
    error: estado.data?.error ?? null,
    isLoading: estado.isLoading,
    chooseDir: () => chooseDir.mutate(),
    isChoosing: chooseDir.isPending,
    backupNow: () => backupNow.mutate(),
    isBackingUp: backupNow.isPending,
    clearDir,
  };
}
