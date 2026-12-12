/**
 * src/lib/utils/anomaly-dismiss.ts — Avisos de anomalias DESCARTADOS.
 *
 * El usuario puede descartar un aviso que sabe que es correcto (p. ej. dos
 * aportaciones iguales el mismo dia hechas a proposito). Se guarda su firma
 * (Anomaly.clave) en localStorage, por equipo. Si aparece un caso nuevo, la
 * firma cambia y el aviso vuelve a salir.
 */
import type { Anomaly } from "@/lib/services/anomaly-service";

const KEY = "finanzas.anomalias.descartadas";

export function readDismissed(): Set<string> {
  try {
    const raw = window.localStorage.getItem(KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

function write(set: Set<string>): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify([...set]));
  } catch {
    // sin localStorage: no se recuerda
  }
}

export function dismissAnomaly(clave: string): void {
  const s = readDismissed();
  s.add(clave);
  write(s);
}

export function clearDismissed(): void {
  write(new Set());
}

/** Separa los avisos activos de los descartados. */
export function splitDismissed(avisos: Anomaly[]): { activos: Anomaly[]; descartados: Anomaly[] } {
  const d = readDismissed();
  return {
    activos: avisos.filter((a) => !d.has(a.clave)),
    descartados: avisos.filter((a) => d.has(a.clave)),
  };
}
