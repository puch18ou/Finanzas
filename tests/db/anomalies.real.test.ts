/**
 * Detector de anomalias (AnomalyService) contra SQLite REAL.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRealDb, type RealDb } from "../helpers/real-db";
import { populateSample } from "../helpers/sample-data";
import { investmentContributions, recurringRules } from "@/lib/db/schema";

let t: RealDb;
const T0 = new Date(Date.UTC(2026, 7, 1, 12));
const ts = { createdAt: T0, updatedAt: T0 };

beforeEach(async () => {
  t = await createRealDb();
  await populateSample(t.db);
});
afterEach(() => t.close());

function reglaAportacion(id: string, investmentId: string) {
  return {
    id,
    nombre: "Aportacion mensual",
    tipoMovimiento: "transferencia" as const,
    importe: 100,
    moneda: "EUR",
    cuentaOrigenId: "acc-banco",
    diaDelMes: 1,
    fechaInicio: new Date(Date.UTC(2026, 5, 1, 12)),
    frecuencia: "mensual" as const,
    activa: true,
    origenAutomatico: "investment" as const,
    origenAutomaticoId: investmentId,
    ...ts,
  };
}

describe("AnomalyService (SQLite real)", () => {
  it("unos datos sanos no dan avisos", async () => {
    expect(await t.repos.anomalies.detect()).toEqual([]);
  });

  it("dos reglas activas para la misma inversion: avisa de la causa y de los duplicados que genera", async () => {
    await t.db.insert(recurringRules).values([
      reglaAportacion("rule-a", "inv-remunerada"),
      reglaAportacion("rule-b", "inv-remunerada"),
    ] as never);

    // Lo que pasaba en la cuenta remunerada: cada regla genera su aportacion.
    await t.repos.investmentContributionService.generatePeriodicContributions(
      new Date(Date.UTC(2026, 7, 15, 12)),
    );

    const avisos = await t.repos.anomalies.detect();
    const kinds = avisos.map((a) => a.kind).sort();
    expect(kinds).toEqual(["aportacionDuplicada", "reglasPeriodicasRepetidas"]);

    const dup = avisos.find((a) => a.kind === "aportacionDuplicada")!;
    expect(dup.detalles.length).toBeGreaterThan(0);
    expect(dup.detalles[0]).toContain("Remunerada Ejemplo");
    const reglas = avisos.find((a) => a.kind === "reglasPeriodicasRepetidas")!;
    expect(reglas.detalles[0]).toContain("2 planes iguales");
  });

  it("varios planes DISTINTOS para la misma inversion son legitimos: sin aviso", async () => {
    await t.db.insert(recurringRules).values([
      reglaAportacion("rule-mensual", "inv-remunerada"),
      {
        ...reglaAportacion("rule-anual", "inv-remunerada"),
        frecuencia: "anual",
        importe: 1000,
        mesDelAnio: 12,
      },
    ] as never);
    await t.repos.investmentContributionService.generatePeriodicContributions(
      new Date(Date.UTC(2026, 7, 15, 12)),
    );
    expect(await t.repos.anomalies.detect()).toEqual([]);
  });

  it("la firma (clave) cambia si aparece un caso nuevo", async () => {
    const fila = (id: string, dia: number) => ({
      id,
      investmentId: "inv-fondo",
      fecha: new Date(Date.UTC(2026, 6, dia, 12)),
      participaciones: 2,
      precioUnitario: 50,
      ...ts,
    });
    await t.db.insert(investmentContributions).values([fila("a1", 1), fila("a2", 1)] as never);
    const [antes] = await t.repos.anomalies.detect();
    await t.db.insert(investmentContributions).values([fila("b1", 2), fila("b2", 2)] as never);
    const [despues] = await t.repos.anomalies.detect();
    expect(antes!.kind).toBe(despues!.kind);
    expect(antes!.clave).not.toBe(despues!.clave);
  });

  it("una sola regla periodica no genera duplicados ni avisos", async () => {
    await t.db.insert(recurringRules).values(reglaAportacion("rule-a", "inv-remunerada") as never);
    await t.repos.investmentContributionService.generatePeriodicContributions(
      new Date(Date.UTC(2026, 7, 15, 12)),
    );
    expect(await t.repos.anomalies.detect()).toEqual([]);
  });

  it("aportaciones manuales repetidas el mismo dia y por el mismo importe", async () => {
    const fila = {
      investmentId: "inv-fondo",
      fecha: new Date(Date.UTC(2026, 6, 1, 12)),
      participaciones: 2,
      precioUnitario: 50,
      ...ts,
    };
    await t.db.insert(investmentContributions).values([
      { id: "x1", ...fila },
      { id: "x2", ...fila },
    ] as never);
    const avisos = await t.repos.anomalies.detect();
    expect(avisos.map((a) => a.kind)).toEqual(["aportacionDuplicada"]);
    expect(avisos[0]!.detalles[0]).toContain("2026-07-01");
  });

  it("movimiento vivo con la cuenta en la papelera", async () => {
    await t.repos.accounts.softDelete("acc-efectivo");
    await t.repos.movements.create({
      tipo: "gasto",
      fecha: new Date(Date.UTC(2026, 7, 2, 12)),
      concepto: "Cafe",
      importe: 2,
      moneda: "EUR",
      cuentaOrigenId: "acc-efectivo",
      mes: 8,
      anio: 2026,
    } as never);
    const avisos = await t.repos.anomalies.detect();
    expect(avisos.map((a) => a.kind)).toEqual(["movimientoCuentaBorrada"]);
    expect(avisos[0]!.detalles[0]).toContain("Efectivo");
  });

  it("claves ajenas rotas (datos colados con las FK desactivadas)", async () => {
    await t.client.execute("PRAGMA foreign_keys = OFF");
    await t.client.execute(
      "UPDATE movements SET categoria_id = 'no-existe' WHERE id = 'mov-super'",
    );
    await t.client.execute("PRAGMA foreign_keys = ON");
    const avisos = await t.repos.anomalies.detect();
    expect(avisos.map((a) => a.kind)).toEqual(["claveAjenaRota"]);
    expect(avisos[0]!.detalles[0]).toContain("movements -> categories");
  });
});
