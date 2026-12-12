/**
 * src/lib/domain/reconcile.ts — Ajustes de conciliacion (puro, sin BD).
 *
 * Conciliar = igualar el saldo CALCULADO de una cuenta con el saldo REAL del
 * banco creando un movimiento de tipo "ajuste" por la diferencia (sin tocar el
 * saldo inicial ni los movimientos historicos). Lo usan la conciliacion de una
 * cuenta (Cuentas) y el cierre de mes (todas a la vez).
 */
import type { CreateMovementData } from "@/lib/repositories/movement-repository";

/** Diferencia real - calculado redondeada a centimos (0 = conciliada). */
export function reconcileDiff(saldoActual: number, saldoReal: number): number {
  if (!Number.isFinite(saldoActual) || !Number.isFinite(saldoReal)) return 0;
  const d = Math.round((saldoReal - saldoActual) * 100) / 100;
  return d === 0 ? 0 : d; // evita -0
}

/**
 * Movimiento de ajuste que lleva el saldo de `cuenta` de `saldoActual` a
 * `saldoReal`, o null si no hay diferencia. Positivo entra en la cuenta
 * (destino); negativo sale (origen).
 */
export function buildReconcileAdjustment(args: {
  cuenta: { id: string; moneda: string };
  saldoActual: number;
  saldoReal: number;
  /** Fecha del ajuste, ya normalizada a mediodia UTC. */
  fecha: Date;
  concepto?: string;
}): CreateMovementData | null {
  const { cuenta, saldoActual, saldoReal, fecha } = args;
  const diff = reconcileDiff(saldoActual, saldoReal);
  if (diff === 0) return null;
  return {
    tipo: "ajuste",
    fecha,
    concepto: args.concepto ?? "Conciliacion de saldo",
    importe: Math.abs(diff),
    moneda: cuenta.moneda,
    cuentaOrigenId: diff < 0 ? cuenta.id : null,
    cuentaDestinoId: diff > 0 ? cuenta.id : null,
    categoriaId: null,
    categoriaTexto: "Ajuste",
    mes: fecha.getUTCMonth() + 1,
    anio: fecha.getUTCFullYear(),
    notas: `Ajuste por conciliacion (saldo real ${saldoReal} ${cuenta.moneda})`,
    esAutomatico: false,
    origenAutomatico: null,
    origenAutomaticoId: null,
  };
}

/**
 * Importe escrito por el usuario -> numero, aceptando el formato espanol de
 * los bancos. "" = sin rellenar (null). Texto no valido = NaN.
 *
 *   "1234"      1234        "1234,56"   1234.56
 *   "1.234"     1234        "1.234,56"  1234.56
 *   "1.234.567" 1234567     "-1.234,5"  -1234.5
 *   "12.5"      12.5        "0.75"      0.75
 *
 * Regla para el punto sin coma: si separa grupos EXACTOS de 3 cifras
 * ("1.234", "12.345.678") es separador de miles; si no ("12.5"), es decimal.
 * Con coma, la coma es el decimal y los puntos son miles.
 */
export function parseImporteES(texto: string): number | null {
  const t = texto.trim().replace(/[\s€$]/g, "");
  if (t === "") return null;
  if (!/^[+-]?[\d.,]+$/.test(t)) return Number.NaN;
  const signo = t.startsWith("-") ? -1 : 1;
  const cuerpo = t.replace(/^[+-]/, "");

  let normal: string;
  if (cuerpo.includes(",")) {
    // Coma = decimal (una sola); puntos = miles, en grupos de 3.
    const [ent, dec, ...resto] = cuerpo.split(",");
    if (resto.length > 0 || ent === undefined || dec === undefined) return Number.NaN;
    if (ent.includes(".") && !/^\d{1,3}(\.\d{3})+$/.test(ent)) return Number.NaN;
    if (!/^\d*$/.test(dec)) return Number.NaN;
    normal = `${ent.replace(/\./g, "")}.${dec}`;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cuerpo)) {
    normal = cuerpo.replace(/\./g, ""); // "1.234" -> miles
  } else if (/^\d*\.?\d*$/.test(cuerpo)) {
    normal = cuerpo; // "12.5" -> decimal
  } else {
    return Number.NaN;
  }
  if (normal === "" || normal === ".") return Number.NaN;
  const n = Number(normal) * signo;
  return Number.isFinite(n) ? n : Number.NaN;
}
