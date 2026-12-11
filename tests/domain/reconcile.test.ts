import { describe, expect, it } from "vitest";
import { buildReconcileAdjustment, reconcileDiff } from "@/lib/domain/reconcile";

const fecha = new Date(Date.UTC(2026, 11, 1, 12));
const cuenta = { id: "acc-1", moneda: "EUR" };

describe("reconcileDiff", () => {
  it("redondea a centimos y no devuelve -0", () => {
    expect(reconcileDiff(100.004, 100)).toBe(0);
    expect(Object.is(reconcileDiff(100, 100), 0)).toBe(true);
    expect(reconcileDiff(100, 99.99)).toBe(-0.01);
    expect(reconcileDiff(10.1, 10.3)).toBe(0.2);
  });
  it("valores no numericos no generan diferencia", () => {
    expect(reconcileDiff(100, Number.NaN)).toBe(0);
  });
});

describe("buildReconcileAdjustment", () => {
  it("sin diferencia no crea ajuste", () => {
    expect(buildReconcileAdjustment({ cuenta, saldoActual: 50, saldoReal: 50, fecha })).toBeNull();
  });
  it("si el banco tiene mas, el ajuste ENTRA en la cuenta", () => {
    const m = buildReconcileAdjustment({ cuenta, saldoActual: 1000, saldoReal: 1012.5, fecha })!;
    expect(m).toMatchObject({ tipo: "ajuste", importe: 12.5, moneda: "EUR", cuentaDestinoId: "acc-1", cuentaOrigenId: null, mes: 12, anio: 2026 });
  });
  it("si el banco tiene menos, el ajuste SALE de la cuenta", () => {
    const m = buildReconcileAdjustment({ cuenta, saldoActual: 1000, saldoReal: 990, fecha, concepto: "Cierre de mes" })!;
    expect(m).toMatchObject({ importe: 10, cuentaOrigenId: "acc-1", cuentaDestinoId: null, concepto: "Cierre de mes" });
  });
});
