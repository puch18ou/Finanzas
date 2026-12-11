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
