/**
 * UsageService contra SQLite REAL: que categorias, cuentas y monedas se
 * detectan "en uso" (para no dejar borrarlas). Pasa por el proxy-driver de
 * produccion, que es donde fallaba selectDistinct.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRealDb, type RealDb } from "../helpers/real-db";
import { categories, currencies } from "@/lib/db/schema";

let t: RealDb;

beforeEach(async () => {
  t = await createRealDb();
  const now = new Date();
  await t.db.insert(currencies).values([
    { code: "EUR", nombre: "Euro", simbolo: "€", tipoCambioVista: 1, createdAt: now, updatedAt: now },
    { code: "USD", nombre: "Dolar", simbolo: "$", tipoCambioVista: 0.9, createdAt: now, updatedAt: now },
  ]);
  await t.db.insert(categories).values([
    { id: "cat-usada", nombre: "Super", tipo: "Variable", presupuestoMoneda: "EUR", createdAt: now, updatedAt: now },
    { id: "cat-libre", nombre: "Ocio", tipo: "Variable", presupuestoMoneda: "EUR", createdAt: now, updatedAt: now },
  ]);
});

afterEach(() => t.close());

describe("UsageService (SQLite real)", () => {
  it("detecta la categoria, la cuenta y la moneda usadas por un movimiento vivo", async () => {
    const cuenta = await t.repos.accounts.create({
      entidad: "Banco",
      tipo: "Corriente",
      alias: "Nomina",
      moneda: "EUR",
      saldoInicial: 0,
    } as never);
    const libre = await t.repos.accounts.create({
      entidad: "Banco",
      tipo: "Corriente",
      alias: "Vacia",
      moneda: "EUR",
      saldoInicial: 0,
    } as never);
    await t.repos.movements.create({
      tipo: "gasto",
      fecha: new Date(Date.UTC(2026, 11, 1, 12)),
      concepto: "Compra",
      importe: 10,
      moneda: "EUR",
      cuentaOrigenId: cuenta.id,
      categoriaId: "cat-usada",
      mes: 12,
      anio: 2026,
    } as never);

    const cats = await t.repos.usage.categoriesInUse();
    expect(cats.has("cat-usada")).toBe(true);
    expect(cats.has("cat-libre")).toBe(false);

    const cuentas = await t.repos.usage.accountsInUse();
    expect(cuentas.has(cuenta.id)).toBe(true);
    expect(cuentas.has(libre.id)).toBe(false);

    const monedas = await t.repos.usage.currenciesInUse();
    expect(monedas.has("EUR")).toBe(true);
    expect(monedas.has("USD")).toBe(false);
  });

  it("un movimiento en la papelera ya no bloquea su categoria", async () => {
    const cuenta = await t.repos.accounts.create({
      entidad: "Banco",
      tipo: "Corriente",
      alias: "Nomina",
      moneda: "EUR",
      saldoInicial: 0,
    } as never);
    const mov = await t.repos.movements.create({
      tipo: "gasto",
      fecha: new Date(Date.UTC(2026, 11, 1, 12)),
      concepto: "Compra",
      importe: 10,
      moneda: "EUR",
      cuentaOrigenId: cuenta.id,
      categoriaId: "cat-usada",
      mes: 12,
      anio: 2026,
    } as never);
    await t.repos.movements.softDelete(mov.id);

    const cats = await t.repos.usage.categoriesInUse();
    expect(cats.has("cat-usada")).toBe(false);
  });
});
