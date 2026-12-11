/**
 * ============================================================================
 *  src/lib/services/external-backup-service.ts — Copia en carpeta externa
 * ============================================================================
 *
 *  Ademas de las copias locales (carpeta de datos de la app), el PC puede dejar
 *  la copia del dia en una carpeta que elige el usuario: tipicamente una
 *  carpeta de OneDrive o Google Drive Desktop, que el sistema ya sube a la nube.
 *  Asi, si el disco muere, hay una copia FUERA del equipo.
 *
 *  - La ruta es PROPIA DE CADA EQUIPO: se guarda en localStorage (no en la BD,
 *    que se sincroniza con el movil, donde esa ruta no existe).
 *  - Aislado por usuario: <carpeta>/<idUsuario>/finanzas-AAAA-MM-DD.json.gz.
 *  - La escritura la hace un comando Rust (external_backup.rs): la carpeta
 *    puede estar fuera del scope de tauri-plugin-fs (p. ej. G:\ de Drive).
 *  - Solo escritorio.
 * ============================================================================
 */

import { invoke } from "@tauri-apps/api/core";
import type { BackupService } from "./backup-service";
import {
  KEEP_BACKUPS,
  buildBackupBytes,
  isTauriRuntime,
  todayBackupName,
} from "./local-backup-service";
import { isMobileApp } from "@/lib/utils/platform";

const KEY_PREFIX = "finanzas.backup.externalDir.";

export type ExternalBackupInfo = {
  /** Nombre de la copia mas reciente. */
  name: string;
  /** Cuando se escribio (fecha de modificacion del fichero). */
  modified: Date;
  /** Cuantas copias hay en la carpeta. */
  count: number;
};

/** La copia externa solo tiene sentido en el PC (app de escritorio). */
export function externalBackupSupported(): boolean {
  return isTauriRuntime() && !isMobileApp();
}

function safeUser(userId: string): string {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "_");
}

/** Carpeta externa configurada para este usuario en este equipo, o null. */
export function getExternalBackupDir(userId: string): string | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(KEY_PREFIX + safeUser(userId));
  return v && v.trim() ? v : null;
}

export function setExternalBackupDir(userId: string, dir: string | null): void {
  const key = KEY_PREFIX + safeUser(userId);
  if (dir && dir.trim()) window.localStorage.setItem(key, dir.trim());
  else window.localStorage.removeItem(key);
}

/** Copia mas reciente en la carpeta externa (null si no hay ninguna). */
export async function latestExternalBackup(
  userId: string,
): Promise<ExternalBackupInfo | null> {
  const dir = getExternalBackupDir(userId);
  if (!dir || !externalBackupSupported()) return null;
  const r = await invoke<{ name: string; modified_ms: number; count: number } | null>(
    "external_backup_latest",
    { dir, sub: safeUser(userId) },
  );
  if (!r) return null;
  return { name: r.name, modified: new Date(r.modified_ms), count: r.count };
}

/** Escribe YA la copia de hoy en la carpeta externa. Devuelve la ruta. */
export async function writeExternalBackup(
  backup: BackupService,
  userId: string,
  bytes?: Uint8Array,
): Promise<string> {
  const dir = getExternalBackupDir(userId);
  if (!dir) throw new Error("No hay carpeta externa configurada.");
  if (!externalBackupSupported()) {
    throw new Error("La copia externa solo esta disponible en el PC.");
  }
  const data = bytes ?? (await buildBackupBytes(backup));
  return invoke<string>("external_backup_write", {
    dir,
    sub: safeUser(userId),
    name: todayBackupName(),
    // Vec<u8> en Rust: se manda como array de numeros.
    data: Array.from(data),
    keep: KEEP_BACKUPS,
  });
}

/**
 * Si hay carpeta externa y aun no tiene la copia de HOY, la escribe. Para el
 * arranque de la app (AutoBackupRunner). Devuelve true si escribio.
 */
export async function ensureExternalBackupToday(
  backup: BackupService,
  userId: string,
): Promise<boolean> {
  if (!externalBackupSupported() || !getExternalBackupDir(userId)) return false;
  const latest = await latestExternalBackup(userId);
  if (latest?.name === todayBackupName()) return false;
  await writeExternalBackup(backup, userId);
  return true;
}
