import { describe, expect, it } from "vitest";
import {
  buildAmortizationTable,
  simulatePrepayments,
} from "@/lib/domain/mortgage";

const P = 200_000;
const TIN = 0.03;
const ANIOS = 25;

describe("simulatePrepayments", () => {
  it("sin amortizaciones coincide con la tabla normal", () => {
    const base = buildAmortizationTable(P, TIN, ANIOS);
    const sim = simulatePrepayments(P, TIN, ANIOS, [], "plazo", 0.01);
    expect(sim.meses).toBe(300);
    expect(sim.comisiones).toBe(0);
    const interesesBase = base.reduce((s, r) => s + r.intereses, 0);
    expect(sim.interesesTotales).toBeCloseTo(interesesBase, 6);
    expect(sim.rows[299]!.capitalFinal).toBeCloseTo(0, 6);
  });

  it("modo plazo: misma cuota, acaba antes y ahorra intereses", () => {
    const base = simulatePrepayments(P, TIN, ANIOS, [], "plazo", 0);
    const sim = simulatePrepayments(P, TIN, ANIOS, [{ mes: 24, importe: 20_000 }], "plazo", 0);
    expect(sim.cuotaFinal).toBeCloseTo(sim.cuotaInicial, 8);
    expect(sim.meses).toBeLessThan(300);
    expect(sim.interesesTotales).toBeLessThan(base.interesesTotales);
    expect(sim.amortizadoExtra).toBe(20_000);
    expect(sim.rows.at(-1)!.capitalFinal).toBe(0);
  });

  it("modo cuota: mismo plazo y cuota mas baja", () => {
    const sim = simulatePrepayments(P, TIN, ANIOS, [{ mes: 24, importe: 20_000 }], "cuota", 0);
    expect(sim.meses).toBe(300);
    expect(sim.cuotaFinal).toBeLessThan(sim.cuotaInicial);
    expect(sim.rows.at(-1)!.capitalFinal).toBeCloseTo(0, 6);
  });

  it("reducir plazo ahorra mas intereses que reducir cuota", () => {
    const pre = [{ mes: 36, importe: 30_000 }];
    const plazo = simulatePrepayments(P, TIN, ANIOS, pre, "plazo", 0);
    const cuota = simulatePrepayments(P, TIN, ANIOS, pre, "cuota", 0);
    expect(plazo.interesesTotales).toBeLessThan(cuota.interesesTotales);
  });

  it("cobra la comision sobre lo amortizado", () => {
    const sim = simulatePrepayments(P, TIN, ANIOS, [{ mes: 12, importe: 10_000 }, { mes: 60, importe: 5_000 }], "plazo", 0.01);
    expect(sim.comisiones).toBeCloseTo(150, 8);
    expect(sim.rows[11]!.comision).toBeCloseTo(100, 8);
  });

  it("una amortizacion mayor que la deuda la liquida (y cobra solo sobre lo pendiente)", () => {
    const sim = simulatePrepayments(10_000, TIN, 5, [{ mes: 6, importe: 1_000_000 }], "plazo", 0.01);
    expect(sim.meses).toBe(6);
    expect(sim.rows.at(-1)!.capitalFinal).toBe(0);
    expect(sim.amortizadoExtra).toBeLessThan(10_000);
    expect(sim.comisiones).toBeCloseTo(sim.amortizadoExtra * 0.01, 8);
  });

  it("ignora meses fuera de plazo e importes no positivos", () => {
    const sim = simulatePrepayments(P, TIN, ANIOS, [{ mes: 0, importe: 5000 }, { mes: 999, importe: 5000 }, { mes: 10, importe: -1 }], "plazo", 0.01);
    expect(sim.amortizadoExtra).toBe(0);
    expect(sim.meses).toBe(300);
  });

  it("TIN 0 funciona", () => {
    const sim = simulatePrepayments(12_000, 0, 1, [{ mes: 6, importe: 3000 }], "cuota", 0);
    expect(sim.interesesTotales).toBe(0);
    expect(sim.meses).toBe(12);
    expect(sim.rows.at(-1)!.capitalFinal).toBeCloseTo(0, 8);
  });
});
