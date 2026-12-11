/**
 * Borrados con claves ajenas (FK) contra SQLite REAL.
 *
 * Reproduce los fallos de v0.1.26 (vaciar papelera) y v0.1.27 (sync de
 * borrados): SQLite rechaza el DELETE de una fila a la que otra fila VIVA
 * todavia apunta. El motor en memoria de los e2e no lo detecta; aqui si.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createRealDb, foreignKeyViolations, type RealDb } from "../helpers/real-db";
import { DbSyncStore } from "@/lib/sync/db-sync-store";
import {
  accounts,
  categories,
  currencies,
  investments,
  movements,
} from "@/lib/db/schema";

let t: RealDb;

/** Mensaje del error con todas sus causas encadenadas (drizzle las anida). */
function textoError(e: unknown): string {
  let out = "";
  let cur: unknown = e;
  while (cur instanceof Error) {
    out += cur.message + "\n";
    cur = (cur as Error & { cause?: unknown }).cause;
  }
  return out;
}

async function seedBase(db: RealDb["db"]) {
  const now = new Date();
  await db.insert(currencies).values({
    code: "EUR",
    nombre: "Euro",
    simbolo: "€",
    tipoCambioVista: 1,
    createdAt: now,
    updatedAt: now,
  });
}

async function crearCuenta(alias = "Banco") {
  return t.repos.accounts.create({
    entidad: "Banco X",
    tipo: "Corriente",
    alias,
    moneda: "EUR",
    saldoInicial: 0,
  } as never);
}

async function crearGasto(cuentaId: string, categoriaId: string | null = null) {
  const fecha = new Date(Date.UTC(2026, 11, 1, 12));
  return t.repos.movements.create({
    tipo: "gasto",
    fecha,
    concepto: "Mercadona",
    importe: 23.4,
    moneda: "EUR",
    cuentaOrigenId: cuentaId,
    categoriaId,
    mes: 12,
    anio: 2026,
  } as never);
}

beforeEach(async () => {
  t = await createRealDb();
  await seedBase(t.db);
});

afterEach(() => t.close());

describe("SQLite real: montaje", () => {
  it("aplica todas las migraciones y tiene las FK activadas", async () => {
    const fk = await t.raw.select<Array<{ foreign_keys: number }>>("PRAGMA foreign_keys");
    expect(fk[0]?.foreign_keys).toBe(1);
    const migs = await t.raw.select<Array<{ n: number }>>("SELECT count(*) AS n FROM _migrations");
    expect(migs[0]!.n).toBeGreaterThanOrEqual(36);
  });

  it("un DELETE a pelo de una cuenta con movimientos falla (FK)", async () => {
    const cuenta = await crearCuenta();
    await crearGasto(cuenta.id);
    const err = await t.db
      .delete(accounts)
      .where(eq(accounts.id, cuenta.id))
      .then(() => null, (e: unknown) => e);
    expect(textoError(err)).toMatch(/FOREIGN KEY/i);
  });
});

describe("sync: aplicar borrados remotos (bug v0.1.27)", () => {
  it("borrar una cuenta referenciada por un movimiento vivo no lanza y descuelga la referencia", async () => {
    const cuenta = await crearCuenta();
    const mov = await crearGasto(cuenta.id);
    const store = new DbSyncStore(t.db, "pc");

    await expect(store.deleteRows("accounts", [cuenta.id])).resolves.toBeUndefined();

    const [m] = await t.db.select().from(movements).where(eq(movements.id, mov.id));
    expect(m).toBeDefined();
    expect(m!.cuentaOrigenId).toBeNull();
    expect(await t.db.select().from(accounts)).toHaveLength(0);
    expect(await foreignKeyViolations(t.raw)).toEqual([]);
  });

  it("borrar una cuenta referenciada por una inversion viva tampoco lanza", async () => {
    const cuenta = await crearCuenta();
    const now = new Date();
    await t.db.insert(investments).values({
      id: "inv-1",
      nombre: "Fondo",
      tipo: "Fondo indexado",
      moneda: "EUR",
      cuentaId: cuenta.id,
      participaciones: 1,
      precioCompra: 100,
      precioActual: 100,
      createdAt: now,
      updatedAt: now,
    } as never);

    await new DbSyncStore(t.db, "pc").deleteRows("accounts", [cuenta.id]);

    const [inv] = await t.db.select().from(investments);
    expect(inv!.cuentaId).toBeNull();
    expect(await foreignKeyViolations(t.raw)).toEqual([]);
  });

  it("borrar una categoria usada por un movimiento vivo no lanza", async () => {
    const now = new Date();
    await t.db.insert(categories).values({
      id: "cat-1",
      nombre: "Supermercado",
      tipo: "Variable",
      presupuestoMoneda: "EUR",
      createdAt: now,
      updatedAt: now,
    });
    const cuenta = await crearCuenta();
    const mov = await crearGasto(cuenta.id, "cat-1");

    await new DbSyncStore(t.db, "pc").deleteRows("categories", ["cat-1"]);

    const [m] = await t.db.select().from(movements).where(eq(movements.id, mov.id));
    expect(m!.categoriaId).toBeNull();
    expect(await foreignKeyViolations(t.raw)).toEqual([]);
  });
});

describe("papelera: vaciar (bug v0.1.26)", () => {
  it("vacia cuenta y movimiento borrados sin error de FK y deja lapidas", async () => {
    const cuenta = await crearCuenta();
    const mov = await crearGasto(cuenta.id);
    await t.repos.movements.softDelete(mov.id);
    await t.repos.accounts.softDelete(cuenta.id);

    await expect(t.repos.trash.emptyAll()).resolves.toBeUndefined();

    expect(await t.db.select().from(accounts)).toHaveLength(0);
    expect(await t.db.select().from(movements)).toHaveLength(0);
    const lapidas = await t.raw.select<Array<{ n: number }>>("SELECT count(*) AS n FROM tombstones");
    expect(lapidas[0]!.n).toBe(2);
    expect(await foreignKeyViolations(t.raw)).toEqual([]);
  });

  it("vacia una cuenta borrada aunque una inversion viva la siga apuntando", async () => {
    const cuenta = await crearCuenta();
    const now = new Date();
    await t.db.insert(investments).values({
      id: "inv-1",
      nombre: "Fondo",
      tipo: "Fondo indexado",
      moneda: "EUR",
      cuentaId: cuenta.id,
      participaciones: 1,
      precioCompra: 100,
      precioActual: 100,
      createdAt: now,
      updatedAt: now,
    } as never);
    await t.repos.accounts.softDelete(cuenta.id);

    await expect(t.repos.trash.emptyAll()).resolves.toBeUndefined();

    const [inv] = await t.db.select().from(investments);
    expect(inv!.cuentaId).toBeNull();
    expect(await foreignKeyViolations(t.raw)).toEqual([]);
  });
});
