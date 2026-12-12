/**
 * ============================================================================
 *  src/lib/services/anomaly-service.ts — Detector de anomalias en los datos
 * ============================================================================
 *
 *  Comprobaciones baratas (unas pocas consultas SQL) que avisan de datos
 *  incoherentes antes de que el usuario note que "algo no cuadra":
 *
 *   1. Aportaciones duplicadas: misma inversion, mismo dia y mismo importe.
 *      Es el sintoma del bug abierto de la cuenta remunerada: las aportaciones
 *      periodicas se deduplican por REGLA, asi que dos reglas activas para la
 *      misma inversion generan dos aportaciones iguales cada periodo.
 *   2. Mas de una regla periodica ACTIVA para la misma inversion (la causa).
 *   3. Movimientos vivos que apuntan a una cuenta borrada (en la papelera).
 *   4. Claves ajenas rotas (PRAGMA foreign_key_check), como las de v0.1.26/27.
 *
 *  Solo lee: no corrige nada. Los avisos salen en la tarjeta de Salud.
 * ============================================================================
 */

import { and, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { DrizzleDb } from "@/lib/db/proxy-driver";
import {
  accounts,
  investmentContributions,
  investments,
  movements,
  recurringRules,
} from "@/lib/db/schema";

export type AnomalyKind =
  | "aportacionDuplicada"
  | "reglasPeriodicasRepetidas"
  | "movimientoCuentaBorrada"
  | "claveAjenaRota";

export type Anomaly = {
  kind: AnomalyKind;
  /**
   * Firma del aviso (tipo + casos). Sirve para DESCARTARLO: si el usuario lo
   * descarta y luego aparece un caso nuevo, la firma cambia y vuelve a salir.
   */
  clave: string;
  /** Resumen corto para la lista de avisos. */
  titulo: string;
  /** Detalle legible (que inversion, que dia...). Una linea por caso. */
  detalles: string[];
};

/** Las consultas SQL en crudo devuelven filas como arrays (proxy-driver). */
function celdas(row: unknown): unknown[] {
  return Array.isArray(row) ? row : Object.values(row as object);
}

export class AnomalyService {
  constructor(private readonly db: DrizzleDb) {}

  async detect(): Promise<Anomaly[]> {
    const out: Anomaly[] = [];
    const nombres = await this.investmentNames();
    const nombre = (id: string | null) => (id && nombres.get(id)) || "inversion borrada";

    // 1. Aportaciones duplicadas (no retiradas, no borradas).
    const dia = sql<string>`date(${investmentContributions.fecha} / 1000, 'unixepoch')`;
    const importe = sql<number>`round(${investmentContributions.participaciones} * ${investmentContributions.precioUnitario}, 2)`;
    const dups = await this.db
      .select({
        investmentId: investmentContributions.investmentId,
        dia,
        importe,
        n: sql<number>`count(*)`,
      })
      .from(investmentContributions)
      .where(
        and(
          isNull(investmentContributions.deletedAt),
          eq(investmentContributions.esRetirada, false),
        ),
      )
      .groupBy(investmentContributions.investmentId, dia, importe)
      .having(sql`count(*) > 1`);
    if (dups.length > 0) {
      out.push({
        clave: "",
        kind: "aportacionDuplicada",
        titulo: `Aportaciones posiblemente duplicadas (${dups.length})`,
        detalles: dups.map(
          (d) => `${nombre(d.investmentId)}: ${Number(d.n)} aportaciones de ${Number(d.importe)} el ${d.dia}`,
        ),
      });
    }

    // 2. Planes periodicos IDENTICOS para la misma inversion. Tener VARIOS
    //    planes es legitimo (la app lo permite: p. ej. uno mensual y otro
    //    anual); lo sospechoso es que dos sean iguales en todo (importe,
    //    frecuencia, dia y cuenta): cada uno genera su aportacion y se duplican.
    const reglas = await this.db
      .select({
        investmentId: recurringRules.origenAutomaticoId,
        importe: recurringRules.importe,
        frecuencia: recurringRules.frecuencia,
        n: sql<number>`count(*)`,
      })
      .from(recurringRules)
      .where(
        and(
          eq(recurringRules.origenAutomatico, "investment"),
          eq(recurringRules.activa, true),
          isNull(recurringRules.deletedAt),
        ),
      )
      .groupBy(
        recurringRules.origenAutomaticoId,
        recurringRules.importe,
        recurringRules.moneda,
        recurringRules.frecuencia,
        recurringRules.diaDelMes,
        recurringRules.diaSemana,
        recurringRules.cuentaOrigenId,
      )
      .having(sql`count(*) > 1`);
    if (reglas.length > 0) {
      out.push({
        clave: "",
        kind: "reglasPeriodicasRepetidas",
        titulo: `Aportaciones periodicas repetidas (${reglas.length})`,
        detalles: reglas.map(
          (r) =>
            `${nombre(r.investmentId)}: ${Number(r.n)} planes iguales (${r.importe}, ${r.frecuencia}); cada uno genera su aportacion`,
        ),
      });
    }

    // 3. Movimientos vivos con una cuenta en la papelera.
    const borradas = await this.db
      .select({ id: accounts.id, alias: accounts.alias })
      .from(accounts)
      .where(isNotNull(accounts.deletedAt));
    if (borradas.length > 0) {
      const ids = borradas.map((a) => a.id);
      const alias = new Map(borradas.map((a) => [a.id, a.alias]));
      const movs = await this.db
        .select({
          origen: movements.cuentaOrigenId,
          destino: movements.cuentaDestinoId,
        })
        .from(movements)
        .where(
          and(
            isNull(movements.deletedAt),
            or(inArray(movements.cuentaOrigenId, ids), inArray(movements.cuentaDestinoId, ids)),
          ),
        );
      if (movs.length > 0) {
        const porCuenta = new Map<string, number>();
        for (const m of movs) {
          for (const id of [m.origen, m.destino]) {
            if (id && alias.has(id)) porCuenta.set(id, (porCuenta.get(id) ?? 0) + 1);
          }
        }
        out.push({
          clave: "",
          kind: "movimientoCuentaBorrada",
          titulo: `Movimientos que usan una cuenta borrada (${movs.length})`,
          detalles: [...porCuenta].map(
            ([id, n]) => `${alias.get(id)}: ${n} movimiento(s). Restaura la cuenta desde la papelera o cambia esos movimientos.`,
          ),
        });
      }
    }

    // 4. Claves ajenas rotas. pragma_foreign_key_check como tabla: el
    //    proxy-driver trata "PRAGMA ..." como escritura y no devolveria filas.
    const fk = await this.db.all(
      sql`SELECT "table" AS tabla, "parent" AS padre, count(*) AS n FROM pragma_foreign_key_check GROUP BY "table", "parent"`,
    );
    if (fk.length > 0) {
      const filas = fk.map((r) => {
        const [tabla, padre, n] = celdas(r);
        return { tabla: String(tabla), padre: String(padre), n: Number(n) };
      });
      out.push({
        clave: "",
        kind: "claveAjenaRota",
        titulo: `Referencias rotas entre tablas (${filas.reduce((s, f) => s + f.n, 0)})`,
        detalles: filas.map((f) => `${f.tabla} -> ${f.padre}: ${f.n} fila(s) apuntan a algo que no existe`),
      });
    }

    return out.map((a) => ({ ...a, clave: `${a.kind}|${[...a.detalles].sort().join("|")}` }));
  }

  private async investmentNames(): Promise<Map<string, string>> {
    const rows = await this.db
      .select({ id: investments.id, nombre: investments.nombre })
      .from(investments);
    return new Map(rows.map((r) => [r.id, r.nombre]));
  }
}
