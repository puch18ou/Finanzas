/**
 * Backup de ida y vuelta contra SQLite REAL.
 *
 * 1. Ida y vuelta: datos de ejemplo -> exportar -> importar en una BD vacia ->
 *    exportar otra vez -> los dos JSON deben ser IGUALES. Si una migracion
 *    nueva anade una columna que el backup no arrastra, o rompe el orden de
 *    insercion por FK, esto falla.
 * 2. Backup ANTIGUO: un fixture exportado con la v0.1.30 (datos inventados,
 *    ver tests/fixtures/README.md) se importa sin errores en la version actual
 *    y conserva todas las filas.
 */
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createRealDb, foreignKeyViolations, type RealDb } from "../helpers/real-db";
import { populateSample } from "../helpers/sample-data";
import type { BackupFile } from "@/lib/services/backup-service";

const abiertas: RealDb[] = [];
async function nuevaDb(): Promise<RealDb> {
  const t = await createRealDb();
  abiertas.push(t);
  return t;
}
afterEach(() => {
  while (abiertas.length) abiertas.pop()!.close();
});

/** data del backup normalizado: JSON plano y filas ordenadas por clave. */
function normalizar(b: BackupFile): Record<string, unknown[]> {
  const plano = JSON.parse(JSON.stringify(b.data)) as Record<string, unknown[]>;
  const out: Record<string, unknown[]> = {};
  for (const k of Object.keys(plano).sort()) {
    const filas = plano[k] ?? [];
    out[k] = [...filas].sort((a, b) => {
      const ka = String((a as Record<string, unknown>).id ?? (a as Record<string, unknown>).code);
      const kb = String((b as Record<string, unknown>).id ?? (b as Record<string, unknown>).code);
      return ka.localeCompare(kb);
    });
  }
  return out;
}

function contar(b: BackupFile): Record<string, number> {
  return Object.fromEntries(
    Object.entries(b.data).map(([k, v]) => [k, Array.isArray(v) ? v.length : 0]),
  );
}

describe("backup: ida y vuelta (SQLite real)", () => {
  it("exportar -> importar en vacia -> exportar da el mismo contenido", async () => {
    const origen = await nuevaDb();
    await populateSample(origen.db);
    const ida = await origen.repos.backup.exportAll();

    // Que de verdad cubra todas las tablas del backup.
    for (const [tabla, n] of Object.entries(contar(ida))) {
      expect(n, `la tabla ${tabla} deberia tener filas de ejemplo`).toBeGreaterThan(0);
    }

    const destino = await nuevaDb();
    await destino.repos.backup.importAll(JSON.parse(JSON.stringify(ida)));
    const vuelta = await destino.repos.backup.exportAll();

    expect(normalizar(vuelta)).toEqual(normalizar(ida));
    expect(await foreignKeyViolations(destino.raw)).toEqual([]);
  });

  it("restaurar ENCIMA de datos existentes los reemplaza por completo", async () => {
    const origen = await nuevaDb();
    await populateSample(origen.db);
    const ida = await origen.repos.backup.exportAll();

    const destino = await nuevaDb();
    await populateSample(destino.db);
    await destino.repos.movements.softDelete("mov-super");
    await destino.repos.backup.importAll(JSON.parse(JSON.stringify(ida)));

    expect(normalizar(await destino.repos.backup.exportAll())).toEqual(normalizar(ida));
  });
});

describe("backup: version antigua (fixture v0.1.30)", () => {
  const fixture = JSON.parse(
    readFileSync(path.resolve(__dirname, "../fixtures/backup-v0.1.30.json"), "utf8"),
  ) as BackupFile;

  it("se importa sin errores y conserva todas las filas", async () => {
    const t = await nuevaDb();
    await t.repos.backup.importAll(JSON.parse(JSON.stringify(fixture)));
    const actual = await t.repos.backup.exportAll();

    expect(contar(actual)).toEqual(contar(fixture));
    expect(await foreignKeyViolations(t.raw)).toEqual([]);
  });

  it("los valores antiguos llegan intactos y las columnas nuevas quedan vacias", async () => {
    const t = await nuevaDb();
    await t.repos.backup.importAll(JSON.parse(JSON.stringify(fixture)));
    const actual = normalizar(await t.repos.backup.exportAll());
    const viejo = normalizar(fixture);

    for (const tabla of Object.keys(viejo)) {
      viejo[tabla]!.forEach((filaVieja, i) => {
        const filaNueva = actual[tabla]![i] as Record<string, unknown>;
        for (const [col, valor] of Object.entries(filaVieja as Record<string, unknown>)) {
          expect(filaNueva[col], `${tabla}.${col}`).toEqual(valor);
        }
      });
    }

    // importe_cuenta (migracion 0035) no existia en la v0.1.30.
    const ctb = actual.investmentContributions as Array<Record<string, unknown>>;
    expect(ctb.every((c) => c.importeCuenta === null)).toBe(true);
  });
});
